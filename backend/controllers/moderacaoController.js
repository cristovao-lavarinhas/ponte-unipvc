const Denuncia = require("../models/Denuncia");
const Pergunta = require("../models/Pergunta");
const Resposta = require("../models/Resposta");
const eventos = require("../tempo-real/eventos");
const { cursoDoConteudo, idsDoCurso } = require("../utils/cursoDoConteudo");

// Nos URLs usa-se o plural ("perguntas", "respostas").
const TIPOS = {
  perguntas: { Modelo: Pergunta, tipoAlvo: "Pergunta", nome: "Pergunta" },
  respostas: { Modelo: Resposta, tipoAlvo: "Resposta", nome: "Resposta" },
};

// O moderador vê o nome completo dos autores.
const CAMPOS_AUTOR_MODERACAO = "nome email papel";
const LIMITE_FILA = 20;
const LIMITE_OCULTOS = 50;

function paginaValida(valor) {
  if (valor === undefined) return 1;
  const n = Number(valor);
  return Number.isInteger(n) && n >= 1 ? n : null;
}

async function carregarConteudos(tipoAlvo, ids) {
  if (ids.length === 0) return new Map();
  const consulta =
    tipoAlvo === "Pergunta"
      ? Pergunta.find({ _id: { $in: ids } })
          .select("titulo texto curso autor votos numRespostas estado createdAt")
          .populate("curso", "nome slug")
      : Resposta.find({ _id: { $in: ids } })
          .select("texto pergunta autor complementoDe votos estado createdAt")
          .populate("pergunta", "titulo curso");
  const docs = await consulta.populate("autor", CAMPOS_AUTOR_MODERACAO).lean();
  return new Map(docs.map((d) => [String(d._id), d]));
}

// GET /api/moderacao/fila?pagina=1
// Conteúdos com denúncias pendentes, agrupados por conteúdo, os mais antigos primeiro.
async function fila(req, res) {
  const pagina = paginaValida(req.query.pagina);
  if (!pagina) return res.status(400).json({ erro: "Página inválida" });

  const pendentes = await Denuncia.find({ estado: "pendente" })
    .sort({ createdAt: 1 })
    .select("tipoAlvo alvo motivo descricao createdAt")
    .lean();

  const grupos = new Map();
  for (const d of pendentes) {
    const chave = `${d.tipoAlvo}:${d.alvo}`;
    if (!grupos.has(chave)) {
      grupos.set(chave, {
        tipoAlvo: d.tipoAlvo,
        alvo: d.alvo,
        numDenuncias: 0,
        motivos: {},
        primeiraDenunciaEm: d.createdAt,
        denuncias: [],
      });
    }
    const g = grupos.get(chave);
    g.numDenuncias++;
    g.motivos[d.motivo] = (g.motivos[d.motivo] || 0) + 1;
    g.denuncias.push({ _id: d._id, motivo: d.motivo, descricao: d.descricao, createdAt: d.createdAt });
  }

  let todos = [...grupos.values()];
  // Moderador de um curso: só as denúncias sobre conteúdos desse curso.
  if (req.moderacao.curso) {
    const doTipo = (t) => todos.filter((i) => i.tipoAlvo === t).map((i) => i.alvo);
    const [perguntasCurso, respostasCurso] = await Promise.all([
      idsDoCurso("Pergunta", doTipo("Pergunta"), req.moderacao.curso),
      idsDoCurso("Resposta", doTipo("Resposta"), req.moderacao.curso),
    ]);
    todos = todos.filter((i) =>
      (i.tipoAlvo === "Pergunta" ? perguntasCurso : respostasCurso).has(String(i.alvo))
    );
  }
  const itens = todos.slice((pagina - 1) * LIMITE_FILA, pagina * LIMITE_FILA);

  const [perguntas, respostas] = await Promise.all([
    carregarConteudos("Pergunta", itens.filter((i) => i.tipoAlvo === "Pergunta").map((i) => i.alvo)),
    carregarConteudos("Resposta", itens.filter((i) => i.tipoAlvo === "Resposta").map((i) => i.alvo)),
  ]);

  res.json({
    itens: itens.map((i) => ({
      ...i,
      conteudo: (i.tipoAlvo === "Pergunta" ? perguntas : respostas).get(String(i.alvo)) || null,
    })),
    pagina,
    limite: LIMITE_FILA,
    total: todos.length,
    totalPaginas: Math.ceil(todos.length / LIMITE_FILA),
  });
}

// Marca como resolvidas as denúncias pendentes de um conteúdo.
async function resolverDenuncias(tipoAlvo, alvo, estado, moderador) {
  const { modifiedCount } = await Denuncia.updateMany(
    { tipoAlvo, alvo, estado: "pendente" },
    { $set: { estado, moderador: moderador._id, resolvidaEm: new Date() } }
  );
  return modifiedCount;
}

// Mantém o contador de respostas da pergunta certo quando uma resposta principal
// é ocultada (-1) ou reposta (+1). Devolve a pergunta atualizada (ou null).
async function ajustarContador(resposta, delta) {
  if (resposta.complementoDe) return null;
  const filtro = { _id: resposta.pergunta };
  if (delta < 0) filtro.numRespostas = { $gt: 0 };
  return Pergunta.findOneAndUpdate(
    filtro,
    { $inc: { numRespostas: delta } },
    { returnDocument: "after", projection: { curso: 1, numRespostas: 1 } }
  ).lean();
}

// Tipo de conteúdo do URL e, para moderadores de curso, confirma que o conteúdo é desse curso.
// Devolve { cfg, curso } ou null (já respondeu com o erro).
async function prepararDecisao(req, res) {
  const cfg = TIPOS[req.params.tipo];
  if (!cfg) {
    res.status(404).json({ erro: `Tipo de conteúdo inválido: ${req.params.tipo}` });
    return null;
  }
  const curso = await cursoDoConteudo(cfg.tipoAlvo, req.params.id);
  if (!curso) {
    res.status(404).json({ erro: `${cfg.nome} não encontrada` });
    return null;
  }
  if (req.moderacao.curso && String(req.moderacao.curso) !== String(curso)) {
    res.status(403).json({ erro: "Só podes moderar conteúdos do curso onde és moderador" });
    return null;
  }
  return { cfg, curso };
}

// POST /api/moderacao/:tipo/:id/ocultar — aceita as denúncias e esconde o conteúdo.
async function ocultar(req, res) {
  const preparado = await prepararDecisao(req, res);
  if (!preparado) return;
  const { cfg, curso } = preparado;

  const doc = await cfg.Modelo.findOneAndUpdate(
    { _id: req.params.id, estado: "visivel" },
    { $set: { estado: "oculta", ocultadaPor: req.utilizador._id, ocultadaEm: new Date() } },
    { returnDocument: "after" }
  ).lean();

  if (!doc) {
    const existe = await cfg.Modelo.exists({ _id: req.params.id });
    return existe
      ? res.status(409).json({ erro: `${cfg.nome} já está oculta` })
      : res.status(404).json({ erro: `${cfg.nome} não encontrada` });
  }

  if (cfg.tipoAlvo === "Resposta") eventos.numRespostasAtualizado(await ajustarContador(doc, -1));
  const resolvidas = await resolverDenuncias(cfg.tipoAlvo, doc._id, "aceite", req.utilizador);

  eventos.conteudoOcultado(cfg.tipoAlvo, doc);
  eventos.moderacaoResolvida({
    tipoAlvo: cfg.tipoAlvo,
    alvo: doc._id,
    decisao: "ocultar",
    estado: doc.estado,
    denunciasResolvidas: resolvidas,
    curso,
  });

  res.json({ tipoAlvo: cfg.tipoAlvo, alvo: doc._id, estado: doc.estado, denunciasResolvidas: resolvidas });
}

// POST /api/moderacao/:tipo/:id/manter — rejeita as denúncias; o conteúdo fica visível.
async function manter(req, res) {
  const preparado = await prepararDecisao(req, res);
  if (!preparado) return;
  const { cfg, curso } = preparado;

  const doc = await cfg.Modelo.findById(req.params.id).select("estado").lean();
  if (!doc) return res.status(404).json({ erro: `${cfg.nome} não encontrada` });
  if (doc.estado !== "visivel") {
    return res.status(409).json({ erro: `${cfg.nome} está oculta; para a mostrar usa "repor"` });
  }

  const resolvidas = await resolverDenuncias(cfg.tipoAlvo, doc._id, "rejeitada", req.utilizador);
  if (resolvidas === 0) {
    return res.status(404).json({ erro: "Não há denúncias pendentes sobre este conteúdo" });
  }

  eventos.moderacaoResolvida({
    tipoAlvo: cfg.tipoAlvo,
    alvo: doc._id,
    decisao: "manter",
    estado: doc.estado,
    denunciasResolvidas: resolvidas,
    curso,
  });

  res.json({ tipoAlvo: cfg.tipoAlvo, alvo: doc._id, estado: doc.estado, denunciasResolvidas: resolvidas });
}

// POST /api/moderacao/:tipo/:id/repor — volta a mostrar um conteúdo ocultado.
async function repor(req, res) {
  const preparado = await prepararDecisao(req, res);
  if (!preparado) return;
  const { cfg, curso } = preparado;

  const doc = await cfg.Modelo.findOneAndUpdate(
    { _id: req.params.id, estado: "oculta" },
    { $set: { estado: "visivel" }, $unset: { ocultadaPor: 1, ocultadaEm: 1 } },
    { returnDocument: "after" }
  ).lean();

  if (!doc) {
    const existe = await cfg.Modelo.exists({ _id: req.params.id });
    return existe
      ? res.status(409).json({ erro: `${cfg.nome} já está visível` })
      : res.status(404).json({ erro: `${cfg.nome} não encontrada` });
  }

  if (cfg.tipoAlvo === "Resposta") eventos.numRespostasAtualizado(await ajustarContador(doc, +1));

  eventos.conteudoReposto(cfg.tipoAlvo, doc);
  eventos.moderacaoResolvida({
    tipoAlvo: cfg.tipoAlvo,
    alvo: doc._id,
    decisao: "repor",
    estado: doc.estado,
    denunciasResolvidas: 0,
    curso,
  });

  res.json({ tipoAlvo: cfg.tipoAlvo, alvo: doc._id, estado: doc.estado, denunciasResolvidas: 0 });
}

// GET /api/moderacao/ocultos — últimos conteúdos ocultados (para poder repor).
async function ocultos(req, res) {
  const filtroPerguntas = { estado: "oculta" };
  const filtroRespostas = { estado: "oculta" };
  // Moderador de um curso: só os conteúdos desse curso.
  if (req.moderacao.curso) {
    filtroPerguntas.curso = req.moderacao.curso;
    filtroRespostas.pergunta = { $in: await Pergunta.find({ curso: req.moderacao.curso }).distinct("_id") };
  }

  const [perguntas, respostas] = await Promise.all([
    Pergunta.find(filtroPerguntas)
      .sort({ ocultadaEm: -1 })
      .limit(LIMITE_OCULTOS)
      .select("titulo texto curso autor ocultadaPor ocultadaEm createdAt")
      .populate("curso", "nome slug")
      .populate("autor", CAMPOS_AUTOR_MODERACAO)
      .populate("ocultadaPor", "nome")
      .lean(),
    Resposta.find(filtroRespostas)
      .sort({ ocultadaEm: -1 })
      .limit(LIMITE_OCULTOS)
      .select("texto pergunta autor complementoDe ocultadaPor ocultadaEm createdAt")
      .populate("pergunta", "titulo")
      .populate("autor", CAMPOS_AUTOR_MODERACAO)
      .populate("ocultadaPor", "nome")
      .lean(),
  ]);

  res.json({ perguntas, respostas });
}

module.exports = { fila, ocultar, manter, repor, ocultos };
