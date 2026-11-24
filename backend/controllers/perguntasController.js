const Curso = require("../models/Curso");
const Pergunta = require("../models/Pergunta");
const Resposta = require("../models/Resposta");
const { idsVotados, criarHandlersVoto } = require("./votosController");
const { CAMPOS_AUTOR, perguntaPublica, respostaPublica } = require("../utils/apresentacao");
const eventos = require("../tempo-real/eventos");

const ORDENACOES = {
  votos: { votos: -1, createdAt: -1 },
  recentes: { createdAt: -1 },
};
const LIMITE_POR_OMISSAO = 20;
const LIMITE_MAXIMO = 50;

function inteiroPositivo(valor, omissao) {
  if (valor === undefined) return omissao;
  const n = Number(valor);
  return Number.isInteger(n) && n >= 1 ? n : null;
}

async function cursoPorSlug(slug) {
  return Curso.findOne({ slug, ativo: true }).select("nome slug escola").lean();
}

// GET /api/cursos/:slug/perguntas?ordem=votos|recentes&semResposta=true&pagina=1&limite=20
async function listarPerguntasDoCurso(req, res) {
  const curso = await cursoPorSlug(req.params.slug);
  if (!curso) return res.status(404).json({ erro: `Curso não encontrado: ${req.params.slug}` });

  const ordem = req.query.ordem || "votos";
  if (!ORDENACOES[ordem]) {
    return res.status(400).json({ erro: "Ordem inválida. Valores possíveis: votos, recentes" });
  }

  const pagina = inteiroPositivo(req.query.pagina, 1);
  const limite = inteiroPositivo(req.query.limite, LIMITE_POR_OMISSAO);
  if (!pagina || !limite || limite > LIMITE_MAXIMO) {
    return res.status(400).json({
      erro: `Paginação inválida: pagina ≥ 1 e limite entre 1 e ${LIMITE_MAXIMO}`,
    });
  }

  const filtro = { curso: curso._id, estado: "visivel" };
  if (req.query.semResposta === "true") filtro.numRespostas = 0;

  const [perguntas, total] = await Promise.all([
    Pergunta.find(filtro)
      .sort(ORDENACOES[ordem])
      .skip((pagina - 1) * limite)
      .limit(limite)
      .select("-curso")
      .populate("autor", CAMPOS_AUTOR)
      .lean(),
    Pergunta.countDocuments(filtro),
  ]);

  const utilizador = req.utilizador;
  const votadas = await idsVotados(utilizador, perguntas.map((p) => p._id));

  res.json({
    curso,
    perguntas: perguntas.map((p) => perguntaPublica(p, { votadas, utilizador })),
    pagina,
    limite,
    total,
    totalPaginas: Math.ceil(total / limite),
  });
}

// POST /api/cursos/:slug/perguntas
async function criarPergunta(req, res) {
  const curso = await cursoPorSlug(req.params.slug);
  if (!curso) return res.status(404).json({ erro: `Curso não encontrado: ${req.params.slug}` });

  const { titulo, texto } = req.body || {};
  if (typeof titulo !== "string" || (texto !== undefined && typeof texto !== "string")) {
    return res.status(400).json({ erro: "O título (e o texto, se existir) têm de ser texto" });
  }

  const autor = req.utilizador;
  const pergunta = await Pergunta.create({
    curso: curso._id,
    autor: autor._id,
    titulo,
    texto,
    // Quem pergunta passa a seguir a pergunta, para ser avisado das respostas.
    seguidores: [autor._id],
  });

  await pergunta.populate("autor", CAMPOS_AUTOR);
  const dados = pergunta.toJSON();

  // Para os outros (página do curso e mentores) vai sem os campos pessoais votada/seguida.
  eventos.perguntaCriada({ pergunta: perguntaPublica(dados), curso, autorId: autor._id });

  const resultado = perguntaPublica(dados, { votadas: new Set(), utilizador: autor });
  res.status(201).json({ ...resultado, curso });
}

// GET /api/perguntas/:id
async function obterPergunta(req, res) {
  const pergunta = await Pergunta.findOne({ _id: req.params.id, estado: "visivel" })
    .populate("curso", "nome slug escola")
    .populate("autor", CAMPOS_AUTOR)
    .lean();
  if (!pergunta) return res.status(404).json({ erro: "Pergunta não encontrada" });

  const respostas = await Resposta.find({ pergunta: pergunta._id, estado: "visivel" })
    .sort({ votos: -1, createdAt: 1 })
    .select("-pergunta")
    .populate("autor", CAMPOS_AUTOR)
    .lean();

  const utilizador = req.utilizador;
  const votadas = await idsVotados(utilizador, [pergunta._id, ...respostas.map((r) => r._id)]);
  const opcoes = { votadas, utilizador };

  // Respostas principais com os respetivos complementos (do mais antigo para o mais recente).
  const principais = respostas
    .filter((r) => !r.complementoDe)
    .map((r) => ({ ...respostaPublica(r, opcoes), complementos: [] }));
  const porId = new Map(principais.map((r) => [String(r._id), r]));

  respostas
    .filter((r) => r.complementoDe)
    .sort((a, b) => a.createdAt - b.createdAt)
    .forEach((c) => porId.get(String(c.complementoDe))?.complementos.push(respostaPublica(c, opcoes)));

  res.json({ ...perguntaPublica(pergunta, opcoes), respostas: principais });
}

// POST /api/perguntas/:id/seguir
async function seguirPergunta(req, res) {
  const pergunta = await Pergunta.findOneAndUpdate(
    { _id: req.params.id, estado: "visivel" },
    { $addToSet: { seguidores: req.utilizador._id } }
  ).select("_id");
  if (!pergunta) return res.status(404).json({ erro: "Pergunta não encontrada" });
  res.json({ seguida: true });
}

// DELETE /api/perguntas/:id/seguir
async function deixarDeSeguirPergunta(req, res) {
  const pergunta = await Pergunta.findOneAndUpdate(
    { _id: req.params.id },
    { $pull: { seguidores: req.utilizador._id } }
  ).select("_id");
  if (!pergunta) return res.status(404).json({ erro: "Pergunta não encontrada" });
  res.json({ seguida: false });
}

const { votar: votarPergunta, retirarVoto: retirarVotoPergunta } = criarHandlersVoto(
  Pergunta,
  "Pergunta",
  "Pergunta"
);

module.exports = {
  listarPerguntasDoCurso,
  criarPergunta,
  obterPergunta,
  seguirPergunta,
  deixarDeSeguirPergunta,
  votarPergunta,
  retirarVotoPergunta,
};
