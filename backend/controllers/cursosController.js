const Curso = require("../models/Curso");
const Pergunta = require("../models/Pergunta");
const Utilizador = require("../models/Utilizador");
const { SIGLAS_ESCOLAS } = require("../utils/constantes");

const CAMPOS_PUBLICOS = "nome slug escola grau descricao";

// GET /api/cursos?escola=ESTG
async function listarCursos(req, res) {
  const filtro = { ativo: true };

  if (req.query.escola) {
    const escola = String(req.query.escola).toUpperCase();
    if (!SIGLAS_ESCOLAS.includes(escola)) {
      return res.status(400).json({
        erro: `Escola inválida: ${req.query.escola}. Valores possíveis: ${SIGLAS_ESCOLAS.join(", ")}`,
      });
    }
    filtro.escola = escola;
  }

  const cursos = await Curso.find(filtro)
    .select(CAMPOS_PUBLICOS)
    .collation({ locale: "pt" })
    .sort({ nome: 1 })
    .lean();

  res.json(cursos);
}

// GET /api/cursos/:slug
async function obterCurso(req, res) {
  const curso = await Curso.findOne({ slug: req.params.slug, ativo: true })
    .select(CAMPOS_PUBLICOS)
    .lean();

  if (!curso) {
    return res.status(404).json({ erro: `Curso não encontrado: ${req.params.slug}` });
  }

  const [perguntas, mentores] = await Promise.all([
    Pergunta.countDocuments({ curso: curso._id, estado: "visivel" }),
    Utilizador.countDocuments({ curso: curso._id, papel: "mentor", emailVerificado: true }),
  ]);

  res.json({ ...curso, estatisticas: { perguntas, mentores } });
}

module.exports = { listarCursos, obterCurso };
