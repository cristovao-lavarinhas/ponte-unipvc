const Curso = require("../models/Curso");
const Pergunta = require("../models/Pergunta");
const Utilizador = require("../models/Utilizador");
const { SIGLAS_ESCOLAS } = require("../utils/constantes");

const CAMPOS_PUBLICOS = "nome slug escola grau descricao urlOficial";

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

  // Número de perguntas visíveis e de mentores verificados de cada curso (para os cartões).
  const ids = cursos.map((c) => c._id);
  const [perguntas, mentores] = await Promise.all([
    Pergunta.aggregate([
      { $match: { curso: { $in: ids }, estado: "visivel" } },
      { $group: { _id: "$curso", total: { $sum: 1 } } },
    ]),
    Utilizador.aggregate([
      { $match: { curso: { $in: ids }, papel: "mentor", emailVerificado: true } },
      { $group: { _id: "$curso", total: { $sum: 1 } } },
    ]),
  ]);
  const contagem = (lista) => new Map(lista.map((x) => [String(x._id), x.total]));
  const numPerguntas = contagem(perguntas);
  const numMentores = contagem(mentores);

  res.json(
    cursos.map((c) => ({
      ...c,
      estatisticas: {
        perguntas: numPerguntas.get(String(c._id)) || 0,
        mentores: numMentores.get(String(c._id)) || 0,
      },
    }))
  );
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
    Utilizador.find({ curso: curso._id, papel: "mentor", emailVerificado: true })
      .select("nome anoCurricular")
      .sort({ createdAt: 1 })
      .lean(),
  ]);

  res.json({
    ...curso,
    estatisticas: { perguntas, mentores: mentores.length },
    mentores: mentores.map((m) => ({ _id: m._id, nome: m.nome, anoCurricular: m.anoCurricular })),
  });
}

module.exports = { listarCursos, obterCurso };
