require("dotenv").config({ quiet: true });

const app = require("./app");
const ligarBaseDados = require("./config/db");

const PORT = process.env.PORT || 4000;

if (!process.env.JWT_SECRET) {
  console.error("JWT_SECRET não está definido no .env (ver instruções no .env.example).");
  process.exit(1);
}

ligarBaseDados()
  .then(() => {
    app.listen(PORT, () => {
      console.log(`API a correr em http://localhost:${PORT}`);
      console.log(`Documentação em http://localhost:${PORT}/api/docs`);
    });
  })
  .catch((err) => {
    console.error("Não foi possível ligar ao MongoDB:", err.message);
    process.exit(1);
  });
