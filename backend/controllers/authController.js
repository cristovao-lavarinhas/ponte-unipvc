const Curso = require("../models/Curso");
const Utilizador = require("../models/Utilizador");
const CodigoMentor = require("../models/CodigoMentor");
const Moderador = require("../models/Moderador");
const { gerarJwt } = require("../utils/jwt");
const { enviarEmailVerificacao, enviarCodigoMentor } = require("../utils/email");
const { DOMINIO_INSTITUCIONAL } = require("../utils/constantes");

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
  const inscricao = await Moderador.findOne({ utilizador: utilizador._id })
    .select("curso")
    .populate("curso", "nome slug")
    .lean();
  // moderaCurso: curso onde o aluno se inscreveu como moderador (null se não se inscreveu).
  return { ...utilizador.toJSON(), moderaCurso: inscricao?.curso ?? null };
}

// POST /api/auth/registo
async function registar(req, res) {
  const { nome, email, password, papel = "candidato", curso, anoCurricular, tokenRegisto } = req.body || {};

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

  // Mentor que já confirmou o código de 6 dígitos: a conta nasce com o email confirmado.
  // Valida-se tudo antes de gastar o token, para não o perder num pedido com erros.
  if (papel === "mentor" && tokenRegisto) {
    await utilizador.validate();
    if (!(await CodigoMentor.consumir(utilizador.email, tokenRegisto))) {
      return res
        .status(400)
        .json({ erro: "A verificação do email expirou. Volta ao passo 2 e pede um novo código." });
    }
    utilizador.emailVerificado = true;
    await utilizador.save();
    return res.status(201).json({
      utilizador: await utilizadorParaResposta(utilizador),
      token: gerarJwt(utilizador),
    });
  }

  // As outras contas confirmam o email por link (para afastar contas falsas e bots).
  const token = utilizador.gerarTokenVerificacao();
  await utilizador.save();
  const { url, enviado } = await enviarEmailVerificacao(utilizador, token);

  res.status(201).json({
    utilizador: await utilizadorParaResposta(utilizador),
    token: gerarJwt(utilizador),
    emailEnviado: enviado,
    ...linkNaResposta(url),
  });
}

function lerEmail(valor) {
  return typeof valor === "string" ? valor.trim().toLowerCase() : "";
}

// POST /api/auth/mentor/codigo
async function pedirCodigoMentor(req, res) {
  const email = lerEmail(req.body?.email);
  if (!/^\S+@\S+\.\S+$/.test(email) || !DOMINIO_INSTITUCIONAL.test(email)) {
    return res.status(400).json({ erro: "Usa o teu email institucional @alunos.ipvc.pt" });
  }
  if (await Utilizador.exists({ email })) {
    return res.status(409).json({ erro: "Já existe uma conta com este email. Entra com a tua password." });
  }

  const { codigo, expira } = await CodigoMentor.gerar(email);
  const { enviado } = await enviarCodigoMentor(email, codigo);

  res.json({
    expira,
    emailEnviado: enviado,
    // Em desenvolvimento devolve o código, para testar sem email.
    ...(process.env.MOSTRAR_LINK_VERIFICACAO === "true" ? { codigo } : {}),
  });
}

// POST /api/auth/mentor/verificar-codigo
async function verificarCodigoMentor(req, res) {
  const email = lerEmail(req.body?.email);
  const codigo = String(req.body?.codigo ?? "").trim();
  if (!email || !/^\d{6}$/.test(codigo)) {
    return res.status(400).json({ erro: "Escreve os 6 dígitos do código" });
  }

  const resultado = await CodigoMentor.confirmar(email, codigo);
  if (resultado.erro) return res.status(400).json({ erro: resultado.erro });
  res.json({ tokenRegisto: resultado.tokenRegisto });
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

  res.json({
    mensagem:
      utilizador.papel === "mentor"
        ? "Email confirmado. Já podes responder às perguntas do teu curso."
        : "Email confirmado. Já podes fazer perguntas, votar e seguir perguntas.",
  });
}

// POST /api/auth/reenviar-verificacao (autenticado)
async function reenviarVerificacao(req, res) {
  const utilizador = req.utilizador;

  if (utilizador.emailVerificado) {
    return res.status(400).json({ erro: "O email já está confirmado" });
  }

  const token = utilizador.gerarTokenVerificacao();
  await utilizador.save();
  const { url, enviado } = await enviarEmailVerificacao(utilizador, token);

  res.json({
    mensagem: enviado
      ? `Enviámos um novo link para ${utilizador.email}`
      : process.env.SMTP_HOST
        ? "Não foi possível enviar o email. Tenta mais tarde."
        : "O envio de emails não está configurado neste servidor.",
    emailEnviado: enviado,
    ...linkNaResposta(url),
  });
}

// GET /api/auth/eu (autenticado)
async function eu(req, res) {
  res.json(await utilizadorParaResposta(req.utilizador));
}

module.exports = {
  registar,
  pedirCodigoMentor,
  verificarCodigoMentor,
  login,
  verificarEmail,
  reenviarVerificacao,
  eu,
};
