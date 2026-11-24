const jwt = require("jsonwebtoken");

function segredo() {
  const s = process.env.JWT_SECRET;
  if (!s) throw new Error("JWT_SECRET não está definido no .env");
  return s;
}

function gerarJwt(utilizador) {
  return jwt.sign({ papel: utilizador.papel }, segredo(), {
    subject: String(utilizador._id),
    expiresIn: process.env.JWT_EXPIRA || "7d",
  });
}

function verificarJwt(token) {
  return jwt.verify(token, segredo());
}

module.exports = { gerarJwt, verificarJwt };
