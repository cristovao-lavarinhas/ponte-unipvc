const Curso = require("../models/Curso");
const Moderador = require("../models/Moderador");
const { DOMINIO_INSTITUCIONAL, MAX_MODERADORES_POR_CURSO } = require("../utils/constantes");

async function cursoDoPedido(req, res) {
  const curso = await Curso.findOne({ slug: String(req.params.slug), ativo: true }).select("nome slug").lean();
  if (!curso) res.status(404).json({ erro: `Curso não encontrado: ${req.params.slug}` });
  return curso;
}

async function vagasDoCurso(cursoId) {
  const ocupadas = await Moderador.countDocuments({ curso: cursoId });
  const limite = MAX_MODERADORES_POR_CURSO;
  return { limite, ocupadas, vagas: Math.max(0, limite - ocupadas) };
}

// GET /api/cursos/:slug/moderadores — vagas de moderador (sem nomes, por privacidade).
async function vagas(req, res) {
  const curso = await cursoDoPedido(req, res);
  if (!curso) return;
  res.json({ curso, ...(await vagasDoCurso(curso._id)) });
}

// Porque é que esta conta não se pode inscrever (ou null se pode).
function motivoInelegivel(utilizador, curso) {
  if (utilizador.papel === "moderador") return { status: 409, erro: "Já és moderador." };
  if (!DOMINIO_INSTITUCIONAL.test(utilizador.email)) {
    return {
      status: 403,
      erro: "Só alunos com o email institucional (@alunos.ipvc.pt ou @ipvc.pt) se podem inscrever como moderadores.",
    };
  }
  if (!utilizador.emailVerificado) {
    return { status: 403, erro: "Confirma primeiro o teu email institucional." };
  }
  // Um mentor só modera o curso que frequenta.
  if (utilizador.papel === "mentor" && String(utilizador.curso) !== String(curso._id)) {
    return { status: 403, erro: "Como mentor, só te podes inscrever como moderador do teu curso." };
  }
  return null;
}

// POST /api/cursos/:slug/moderadores — inscreve o utilizador atual; aprovação automática.
async function inscrever(req, res) {
  const curso = await cursoDoPedido(req, res);
  if (!curso) return;

  const motivo = motivoInelegivel(req.utilizador, curso);
  if (motivo) return res.status(motivo.status).json({ erro: motivo.erro });

  const { erro } = await Moderador.inscrever(req.utilizador._id, curso._id, MAX_MODERADORES_POR_CURSO);
  if (erro === "inscrito") {
    return res.status(409).json({ erro: "Já és moderador de um curso. Sai primeiro para mudares de curso." });
  }
  if (erro === "cheio") {
    return res.status(409).json({
      erro: `O curso ${curso.nome} já tem ${MAX_MODERADORES_POR_CURSO} moderadores, o máximo permitido.`,
    });
  }

  res.status(201).json({ curso, ...(await vagasDoCurso(curso._id)) });
}

// DELETE /api/cursos/:slug/moderadores/eu — deixa de moderar e liberta o lugar.
async function sair(req, res) {
  const curso = await cursoDoPedido(req, res);
  if (!curso) return;

  const removido = await Moderador.findOneAndDelete({ utilizador: req.utilizador._id, curso: curso._id });
  if (!removido) return res.status(404).json({ erro: "Não és moderador deste curso." });
  res.json({ curso, ...(await vagasDoCurso(curso._id)) });
}

module.exports = { vagas, inscrever, sair };
