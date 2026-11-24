const Curso = require("../models/Curso");
const Utilizador = require("../models/Utilizador");
const { gerarJwt } = require("../utils/jwt");
const { enviarEmailVerificacao } = require("../utils/email");

const PAPEIS_REGISTO = ["candidato", "mentor"];
const PASSWORD_MIN = 8;
const PASSWORD_MAX = 72; // limite do bcrypt

// Em desenvolvimento devolve o link de verificação na resposta, para testar sem email.
function linkNaResposta(url) {
  return process.env.MOSTRAR_LINK_VERIFICACAO === "true" ? { linkVerificacao: url } : {};
}

function validarPassword(password) {
  if (typeof password !== "string" || password.length < PASSWORD_MIN) {
    return `A password tem de ter pelo menos ${PASSWORD_MIN} caracteres`;
  }
  if (password.length > PASSWORD_MAX) {
    return `A password não pode ter mais de ${PASSWORD_MAX} caracteres`;
  }
  return null;
}

async function utilizadorParaResposta(utilizador) {
  await utilizador.populate("curso", "nome slug escola");
  return utilizador.toJSON();
}

// POST /api/auth/registo
async function registar(req, res) {
  const { nome, email, password, papel = "candidato", curso, anoCurricular } = req.body || {};

  if (!PAPEIS_REGISTO.includes(papel)) {
    return res.status(400).json({ erro: `Papel inválido no registo: ${papel}` });
  }

  const erroPassword = validarPassword(password);
  if (erroPassword) return res.status(400).json({ erro: erroPassword });

  const dados = { nome, email, papel };

  if (papel === "mentor") {
    if (!curso) return res.status(400).json({ erro: "Os mentores têm de indicar o curso" });
    const cursoDoc = await Curso.findOne({ slug: String(curso), ativo: true }).select("_id");
    if (!cursoDoc) return res.status(400).json({ erro: `Curso não encontrado: ${curso}` });
    dados.curso = cursoDoc._id;
    dados.anoCurricular = anoCurricular;
  }

  const utilizador = new Utilizador(dados);
  await utilizador.definirPassword(password);

  let url;
  if (papel === "mentor") {
    url = await enviarEmailVerificacao(utilizador, utilizador.gerarTokenVerificacao());
  }

  await utilizador.save();

  res.status(201).json({
    utilizador: await utilizadorParaResposta(utilizador),
    token: gerarJwt(utilizador),
    ...(url ? linkNaResposta(url) : {}),
  });
}

// POST /api/auth/login
async function login(req, res) {
  const { email, password } = req.body || {};
  if (typeof email !== "string" || typeof password !== "string") {
    return res.status(400).json({ erro: "Indica o email e a password" });
  }

  const utilizador = await Utilizador.findOne({ email: email.trim().toLowerCase() }).select(
    "+passwordHash"
  );

  // Mesma mensagem nos dois casos, para não revelar que emails existem.
  if (!utilizador || !(await utilizador.verificarPassword(password))) {
    return res.status(401).json({ erro: "Email ou password incorretos" });
  }

  res.json({
    utilizador: await utilizadorParaResposta(utilizador),
    token: gerarJwt(utilizador),
  });
}

// GET /api/auth/verificar-email?token=...
async function verificarEmail(req, res) {
  const { token } = req.query;
  if (typeof token !== "string" || !token) {
    return res.status(400).json({ erro: "Token em falta" });
  }

  const utilizador = await Utilizador.findOne({
    tokenVerificacao: Utilizador.hashToken(token),
    tokenVerificacaoExpira: { $gt: new Date() },
  });

  if (!utilizador) {
    return res.status(400).json({ erro: "Link de verificação inválido ou expirado" });
  }

  utilizador.emailVerificado = true;
  utilizador.tokenVerificacao = undefined;
  utilizador.tokenVerificacaoExpira = undefined;
  await utilizador.save();

  res.json({ mensagem: "Email confirmado. Já podes responder a perguntas." });
}

// POST /api/auth/reenviar-verificacao (autenticado)
async function reenviarVerificacao(req, res) {
  const utilizador = req.utilizador;

  if (utilizador.emailVerificado) {
    return res.status(400).json({ erro: "O email já está confirmado" });
  }
  if (utilizador.papel !== "mentor") {
    return res.status(400).json({ erro: "Só os mentores precisam de confirmar o email" });
  }

  const url = await enviarEmailVerificacao(utilizador, utilizador.gerarTokenVerificacao());
  await utilizador.save();

  res.json({ mensagem: `Enviámos um novo link para ${utilizador.email}`, ...linkNaResposta(url) });
}

// GET /api/auth/eu (autenticado)
async function eu(req, res) {
  res.json(await utilizadorParaResposta(req.utilizador));
}

module.exports = { registar, login, verificarEmail, reenviarVerificacao, eu };
