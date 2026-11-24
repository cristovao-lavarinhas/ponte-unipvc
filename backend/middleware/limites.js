const { rateLimit } = require("express-rate-limit");

const opcoesLimite = {
  standardHeaders: "draft-8",
  legacyHeaders: false,
  message: { erro: "Demasiados pedidos. Tenta novamente daqui a alguns minutos." },
};

// Limite por utilizador com sessão (usar depois de autenticar).
function limitePorUtilizador({ limit, windowMs, mensagem }) {
  return rateLimit({
    ...opcoesLimite,
    windowMs,
    limit,
    keyGenerator: (req) => String(req.utilizador._id),
    ...(mensagem ? { message: { erro: mensagem } } : {}),
  });
}

module.exports = { opcoesLimite, limitePorUtilizador };
