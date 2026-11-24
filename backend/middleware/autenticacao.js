const Utilizador = require("../models/Utilizador");
const { verificarJwt } = require("../utils/jwt");

// Exige "Authorization: Bearer <token>" válido e coloca o utilizador em req.utilizador.
async function autenticar(req, res, next) {
  const [tipo, token] = (req.headers.authorization || "").split(" ");
  if (tipo !== "Bearer" || !token) {
    return res.status(401).json({ erro: "É preciso iniciar sessão" });
  }

  let payload;
  try {
    payload = verificarJwt(token);
  } catch {
    return res.status(401).json({ erro: "Sessão inválida ou expirada" });
  }

  // Lê da base de dados para apanhar mudanças de papel ou contas apagadas.
  const utilizador = await Utilizador.findById(payload.sub);
  if (!utilizador) {
    return res.status(401).json({ erro: "Sessão inválida ou expirada" });
  }

  req.utilizador = utilizador;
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

// Usar depois de autenticar: só contas com email confirmado.
function exigirEmailVerificado(req, res, next) {
  if (!req.utilizador.emailVerificado) {
    return res.status(403).json({ erro: "Confirma primeiro o teu email" });
  }
  next();
}

module.exports = { autenticar, exigirPapel, exigirEmailVerificado };
