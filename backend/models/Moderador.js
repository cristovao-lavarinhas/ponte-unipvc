const mongoose = require("mongoose");

// Inscrição de um aluno como moderador de um curso.
//
// O limite por curso é garantido pela base de dados e não por uma contagem seguida de
// uma escrita (que deixaria passar dois pedidos ao mesmo tempo): cada moderador ocupa um
// "lugar" numerado de 0 a limite-1, e o índice único (curso, lugar) impede que dois
// fiquem com o mesmo. Assim nunca há mais moderadores do que lugares, sem transações.
const moderadorSchema = new mongoose.Schema(
  {
    utilizador: { type: mongoose.Schema.Types.ObjectId, ref: "Utilizador", required: true },
    curso: { type: mongoose.Schema.Types.ObjectId, ref: "Curso", required: true },
    lugar: { type: Number, required: true, min: 0 },
  },
  { timestamps: true, versionKey: false }
);

// Cada conta modera no máximo um curso.
moderadorSchema.index({ utilizador: 1 }, { unique: true });
moderadorSchema.index({ curso: 1, lugar: 1 }, { unique: true });

function chaveDuplicada(err) {
  return err?.code === 11000 ? Object.keys(err.keyPattern || err.keyValue || {}) : null;
}

// Ocupa o primeiro lugar livre do curso. Devolve { moderador } ou { erro: "cheio" | "inscrito" }.
moderadorSchema.statics.inscrever = async function (utilizadorId, cursoId, limite) {
  // Cada volta só se repete se outro pedido ficou com o lugar entretanto,
  // por isso 2 × limite voltas chegam com folga.
  for (let tentativa = 0; tentativa < limite * 2; tentativa++) {
    const ocupados = new Set(await this.distinct("lugar", { curso: cursoId }));
    let lugar = 0;
    while (lugar < limite && ocupados.has(lugar)) lugar++;
    if (lugar >= limite) return { erro: "cheio" };

    try {
      const moderador = await this.create({ utilizador: utilizadorId, curso: cursoId, lugar });
      return { moderador };
    } catch (err) {
      const chave = chaveDuplicada(err);
      if (!chave) throw err;
      if (chave.includes("utilizador")) return { erro: "inscrito" };
      // Lugar apanhado por outro pedido: tenta o seguinte.
    }
  }
  return { erro: "cheio" };
};

// O que esta conta pode moderar:
//   { global: true }  — promovida pelo script (papel "moderador"): todo o site;
//   { curso: id }     — aluno inscrito: só o curso onde se inscreveu;
//   null              — não é moderadora.
moderadorSchema.statics.ambito = async function (utilizador) {
  if (!utilizador) return null;
  if (utilizador.papel === "moderador") return { global: true };
  const inscricao = await this.findOne({ utilizador: utilizador._id }).select("curso").lean();
  return inscricao ? { curso: inscricao.curso } : null;
};

module.exports = mongoose.model("Moderador", moderadorSchema, "moderadores");
