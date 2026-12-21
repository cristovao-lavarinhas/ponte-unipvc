// Eventos em tempo real emitidos pela API. Os controladores chamam estas funções
// depois de gravar na base de dados; se o Socket.IO não estiver ativo (scripts), não fazem nada.
// Lista completa dos eventos em docs/tempo-real.md.

let io = null;

function definirIo(instancia) {
  io = instancia;
}

const salas = {
  curso: (cursoId) => `curso:${cursoId}`,
  pergunta: (perguntaId) => `pergunta:${perguntaId}`,
  utilizador: (utilizadorId) => `utilizador:${utilizadorId}`,
  mentores: (cursoId) => `mentores:${cursoId}`,
  // Moderadores globais recebem tudo; os inscritos num curso só o desse curso.
  moderacao: "moderacao",
  moderacaoCurso: (cursoId) => `moderacao:${cursoId}`,
};

function emitir(destinos, evento, dados, { exceto } = {}) {
  if (!io || destinos.length === 0) return;
  let alvo = io.to(destinos);
  if (exceto) alvo = alvo.except(exceto);
  alvo.emit(evento, dados);
}

const id = (valor) => String(valor?._id ?? valor);

// Aviso guardado (ver utils/notificacoes.js) enviado a um utilizador, se estiver ligado.
function notificar(utilizadorId, notificacao) {
  emitir([salas.utilizador(id(utilizadorId))], "notificacao", notificacao);
}

// Nova pergunta: aparece na página do curso. Os avisos aos mentores são criados à parte.
function perguntaCriada({ pergunta, curso }) {
  emitir([salas.curso(id(curso))], "pergunta:nova", pergunta);
}

// Nova resposta ou complemento: aparece na página da pergunta e atualiza o contador
// na página do curso. Os avisos a quem segue a pergunta são criados à parte.
function respostaCriada({ resposta, pergunta, numRespostas }) {
  emitir([salas.pergunta(id(pergunta))], "resposta:nova", resposta);

  if (!resposta.complementoDe && numRespostas !== undefined) {
    emitir([salas.curso(id(pergunta.curso)), salas.pergunta(id(pergunta))], "pergunta:atualizada", {
      _id: pergunta._id,
      numRespostas,
    });
  }
}

// Voto dado ou retirado.
function votosAtualizados(tipoAlvo, doc) {
  if (tipoAlvo === "Pergunta") {
    emitir([salas.curso(id(doc.curso)), salas.pergunta(id(doc))], "pergunta:atualizada", {
      _id: doc._id,
      votos: doc.votos,
    });
  } else {
    emitir([salas.pergunta(id(doc.pergunta))], "resposta:atualizada", {
      _id: doc._id,
      votos: doc.votos,
    });
  }
}

// Contador de respostas alterado pela moderação (resposta principal ocultada ou reposta).
function numRespostasAtualizado(pergunta) {
  if (!pergunta) return;
  emitir([salas.curso(id(pergunta.curso)), salas.pergunta(id(pergunta))], "pergunta:atualizada", {
    _id: pergunta._id,
    numRespostas: pergunta.numRespostas,
  });
}

// Conteúdo ocultado por um moderador: desaparece para quem o está a ver.
function conteudoOcultado(tipoAlvo, doc) {
  if (tipoAlvo === "Pergunta") {
    emitir([salas.curso(id(doc.curso)), salas.pergunta(id(doc))], "pergunta:removida", {
      _id: doc._id,
    });
  } else {
    emitir([salas.pergunta(id(doc.pergunta))], "resposta:removida", { _id: doc._id });
  }
}

// Conteúdo reposto por um moderador: o cliente volta a pedir os dados à API.
function conteudoReposto(tipoAlvo, doc) {
  const destinos =
    tipoAlvo === "Pergunta" ? [salas.curso(id(doc.curso))] : [salas.pergunta(id(doc.pergunta))];
  emitir(destinos, "conteudo:reposto", {
    tipoAlvo,
    _id: doc._id,
    ...(tipoAlvo === "Resposta" ? { pergunta: doc.pergunta } : {}),
  });
}

// Fila de moderação ao vivo.
const salasModeracao = (curso) =>
  curso ? [salas.moderacao, salas.moderacaoCurso(id(curso))] : [salas.moderacao];

function denunciaCriada({ tipoAlvo, alvo, motivo, curso }) {
  emitir(salasModeracao(curso), "moderacao:nova-denuncia", { tipoAlvo, alvo, motivo, criadaEm: new Date() });
}

function moderacaoResolvida({ tipoAlvo, alvo, decisao, estado, denunciasResolvidas, curso }) {
  emitir(salasModeracao(curso), "moderacao:resolvida", {
    tipoAlvo,
    alvo,
    decisao,
    estado,
    denunciasResolvidas,
  });
}

module.exports = {
  definirIo,
  salas,
  notificar,
  perguntaCriada,
  respostaCriada,
  votosAtualizados,
  numRespostasAtualizado,
  conteudoOcultado,
  conteudoReposto,
  denunciaCriada,
  moderacaoResolvida,
};
