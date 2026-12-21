const mongoose = require("mongoose");
const { Server } = require("socket.io");
const Curso = require("../models/Curso");
const Pergunta = require("../models/Pergunta");
const Moderador = require("../models/Moderador");
const { utilizadorDoToken } = require("../middleware/autenticacao");
const { origensPermitidas } = require("../config/cors");
const { definirIo, salas } = require("./eventos");

// Envolve um handler de evento do cliente: aceita o callback de confirmação (ack)
// com ou sem argumento e nunca deixa escapar exceções.
function comConfirmacao(handler) {
  return async (arg, ack) => {
    if (typeof arg === "function") [arg, ack] = [undefined, arg];
    const responder = typeof ack === "function" ? ack : () => {};
    try {
      responder(await handler(arg));
    } catch (err) {
      console.error(err);
      responder({ ok: false, erro: "Erro interno do servidor" });
    }
  };
}

async function idCursoPorSlug(slug) {
  if (typeof slug !== "string") return null;
  const curso = await Curso.findOne({ slug, ativo: true }).select("_id").lean();
  return curso ? String(curso._id) : null;
}

function iniciarSocket(servidorHttp) {
  const io = new Server(servidorHttp, { cors: { origin: origensPermitidas() } });

  // Sessão opcional: o cliente envia o JWT em { auth: { token } }.
  // Sem token liga como anónimo; com token inválido a ligação é recusada.
  io.use(async (socket, next) => {
    const token = socket.handshake.auth?.token;
    if (!token) {
      socket.data.utilizador = null;
      return next();
    }
    try {
      const utilizador = await utilizadorDoToken(String(token));
      if (!utilizador) return next(new Error("Sessão inválida ou expirada"));
      socket.data.utilizador = {
        _id: String(utilizador._id),
        papel: utilizador.papel,
        curso: utilizador.curso ? String(utilizador.curso) : null,
        emailVerificado: utilizador.emailVerificado,
        moderacao: await Moderador.ambito(utilizador),
      };
      next();
    } catch (err) {
      next(err);
    }
  });

  io.on("connection", (socket) => {
    const u = socket.data.utilizador;

    // Salas automáticas, conforme a conta.
    if (u) {
      socket.join(salas.utilizador(u._id));
      if (u.papel === "mentor" && u.emailVerificado && u.curso) socket.join(salas.mentores(u.curso));
      if (u.moderacao?.global) socket.join(salas.moderacao);
      else if (u.moderacao?.curso) socket.join(salas.moderacaoCurso(String(u.moderacao.curso)));
    }

    // Página de um curso: recebe novas perguntas e alterações de votos e respostas.
    socket.on(
      "curso:entrar",
      comConfirmacao(async (slug) => {
        const cursoId = await idCursoPorSlug(slug);
        if (!cursoId) return { ok: false, erro: "Curso não encontrado" };
        socket.join(salas.curso(cursoId));
        return { ok: true };
      })
    );

    socket.on(
      "curso:sair",
      comConfirmacao(async (slug) => {
        const cursoId = await idCursoPorSlug(slug);
        if (cursoId) socket.leave(salas.curso(cursoId));
        return { ok: true };
      })
    );

    // Página de uma pergunta: recebe novas respostas e alterações de votos.
    socket.on(
      "pergunta:entrar",
      comConfirmacao(async (perguntaId) => {
        if (!mongoose.isValidObjectId(perguntaId)) return { ok: false, erro: "ID inválido" };
        const existe = await Pergunta.exists({ _id: perguntaId, estado: "visivel" });
        if (!existe) return { ok: false, erro: "Pergunta não encontrada" };
        socket.join(salas.pergunta(String(perguntaId)));
        return { ok: true };
      })
    );

    socket.on(
      "pergunta:sair",
      comConfirmacao(async (perguntaId) => {
        if (mongoose.isValidObjectId(perguntaId)) socket.leave(salas.pergunta(String(perguntaId)));
        return { ok: true };
      })
    );
  });

  definirIo(io);
  return io;
}

module.exports = { iniciarSocket };
