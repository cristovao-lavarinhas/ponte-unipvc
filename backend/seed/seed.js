// Carrega os cursos de seed/cursos.json na base de dados.
// Pode correr-se várias vezes: atualiza os cursos existentes (pelo slug) e não apaga nada.
//
//   npm run seed
//
// A lista ainda está incompleta: só tem cursos confirmados. Completar a partir da
// lista oficial do concurso 2026/2027 no site do IPVC.
require("dotenv").config({ quiet: true });

const mongoose = require("mongoose");
const ligarBaseDados = require("../config/db");
const Curso = require("../models/Curso");
const gerarSlug = require("../utils/slug");
const cursos = require("./cursos.json");

async function main() {
  await ligarBaseDados();

  const operacoes = cursos.map((curso) => {
    const slug = gerarSlug(curso.nome);
    return {
      updateOne: {
        filter: { slug },
        update: { $set: { grau: "Licenciatura", ativo: true, ...curso, slug } },
        upsert: true,
      },
    };
  });

  const resultado = await Curso.bulkWrite(operacoes, { runValidators: true });
  const criados = resultado.upsertedCount;
  console.log(`Cursos: ${criados} criados, ${cursos.length - criados} já existiam (atualizados).`);
}

main()
  .catch((err) => {
    console.error("Erro no seed:", err.message);
    process.exitCode = 1;
  })
  .finally(() => mongoose.disconnect());
