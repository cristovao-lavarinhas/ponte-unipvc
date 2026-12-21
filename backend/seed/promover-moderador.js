// Dá o papel de moderador global (sem curso e fora do limite por curso) a uma conta que já existe.
// Os alunos com email @alunos.ipvc.pt confirmado também se podem inscrever sozinhos como
// moderadores de um curso (e só moderam esse curso), na página /moderador (POST /api/cursos/:slug/moderadores).
//
//   npm run promover-moderador -- email@exemplo.pt
require("dotenv").config({ quiet: true });

const mongoose = require("mongoose");
const ligarBaseDados = require("../config/db");
const Utilizador = require("../models/Utilizador");

async function main() {
  const email = (process.argv[2] || "").trim().toLowerCase();
  if (!email) {
    console.error("Uso: npm run promover-moderador -- email@exemplo.pt");
    process.exitCode = 1;
    return;
  }

  await ligarBaseDados();

  // updateOne em vez de save(): um mentor promovido mantém o curso, mas o
  // moderador não precisa de email @ipvc.pt nem de curso.
  const resultado = await Utilizador.updateOne(
    { email },
    { $set: { papel: "moderador", emailVerificado: true } }
  );

  if (resultado.matchedCount === 0) {
    console.error(`Não existe nenhuma conta com o email ${email}. Regista-a primeiro.`);
    process.exitCode = 1;
  } else {
    console.log(`${email} é agora moderador.`);
  }
}

main()
  .catch((err) => {
    console.error("Erro:", err.message);
    process.exitCode = 1;
  })
  .finally(() => mongoose.disconnect());
