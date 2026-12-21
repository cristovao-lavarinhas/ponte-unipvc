require("dotenv").config({ quiet: true });

const http = require("http");
const app = require("./app");
const ligarBaseDados = require("./config/db");
const { iniciarSocket } = require("./tempo-real/socket");

const PORT = process.env.PORT || 4000;

if (!process.env.JWT_SECRET) {
  console.error("JWT_SECRET não está definido no .env (ver instruções no .env.example).");
  process.exit(1);
}

// Num servidor público, sem CORS_ORIGIN qualquer site podia chamar a API a partir do browser.
if (process.env.RENDER && !(process.env.CORS_ORIGIN || "").trim()) {
  console.warn("Aviso: CORS_ORIGIN não está definido; a API aceita pedidos de qualquer origem.");
}

// A API REST e o Socket.IO partilham o mesmo servidor (e a mesma porta).
const servidor = http.createServer(app);
iniciarSocket(servidor);

ligarBaseDados()
  .then(() => {
    servidor.listen(PORT, () => {
      console.log(`API a correr em http://localhost:${PORT}`);
      console.log(`Documentação em http://localhost:${PORT}/api/docs`);
    });
  })
  .catch((err) => {
    console.error("Não foi possível ligar ao MongoDB:", err.message);
    process.exit(1);
  });
