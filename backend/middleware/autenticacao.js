const Utilizador = require("../models/Utilizador");
const Moderador = require("../models/Moderador");
const { verificarJwt } = require("../utils/jwt");

const SESSAO_INVALIDA = "Sessão inválida ou expirada";

// Devolve o utilizador de um JWT, ou null se o token for inválido ou a conta não existir.
// Usado pelas rotas HTTP e pelas ligações Socket.IO.
async function utilizadorDoToken(token) {
  let payload;
  try {
    payload = verificarJwt(token);
  } catch {
    return null;
  }
  // Lê da base de dados para apanhar mudanças de papel ou contas apagadas.
  return Utilizador.findById(payload.sub);
}

// Devolve { utilizador } se houver token válido, { erro } se o token for inválido,
// ou {} se o pedido não trouxer token.
async function lerSessao(req) {
  const cabecalho = req.headers.authorization;
  if (!cabecalho) return {};

  const [tipo, token] = cabecalho.split(" ");
  if (tipo !== "Bearer" || !token) return { erro: SESSAO_INVALIDA };

  const utilizador = await utilizadorDoToken(token);
  return utilizador ? { utilizador } : { erro: SESSAO_INVALIDA };
}

// Exige "Authorization: Bearer <token>" válido e coloca o utilizador em req.utilizador.
async function autenticar(req, res, next) {
  const { utilizador, erro } = await lerSessao(req);
  if (erro) return res.status(401).json({ erro });
  if (!utilizador) return res.status(401).json({ erro: "É preciso iniciar sessão" });

  req.utilizador = utilizador;
  next();
}

// Para rotas públicas que mostram mais informação a quem tem sessão
// (ex.: se já votou). Sem token segue como anónimo; com token inválido dá 401.
async function autenticacaoOpcional(req, res, next) {
  const { utilizador, erro } = await lerSessao(req);
  if (erro) return res.status(401).json({ erro });

  req.utilizador = utilizador || null;
  next();
}

// Usar depois de autenticar: exigirPapel("mentor", "moderador")
function exigirPapel(...papeis) {
  return (req, res, next) => {
    if (!papeis.includes(req.utilizador.papel)) {
      return res.status(403).json({ erro: "Não tens permissão para esta ação" });
    }
    next();
  };
}

// Usar depois de autenticar: moderadores promovidos pelo script ou inscritos num curso.
// Coloca em req.moderacao o âmbito ({ global: true } ou { curso }).
async function exigirModerador(req, res, next) {
  const ambito = await Moderador.ambito(req.utilizador);
  if (!ambito) return res.status(403).json({ erro: "Não tens permissão para esta ação" });
  req.moderacao = ambito;
  next();
}

// Usar depois de autenticar: só contas com email confirmado.
function exigirEmailVerificado(req, res, next) {
  if (!req.utilizador.emailVerificado) {
    return res.status(403).json({
      erro: "Confirma primeiro o teu email. Procura o link que te enviámos (vê também o spam).",
    });
  }
  next();
}

module.exports = {
  autenticar,
  autenticacaoOpcional,
  exigirPapel,
  exigirModerador,
  exigirEmailVerificado,
  utilizadorDoToken,
};
