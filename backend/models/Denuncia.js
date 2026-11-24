const mongoose = require("mongoose");
const { TIPOS_ALVO, MOTIVOS_DENUNCIA } = require("../utils/constantes");

const denunciaSchema = new mongoose.Schema(
  {
    autor: { type: mongoose.Schema.Types.ObjectId, ref: "Utilizador", required: true },
    tipoAlvo: { type: String, enum: TIPOS_ALVO, required: true },
    alvo: { type: mongoose.Schema.Types.ObjectId, refPath: "tipoAlvo", required: true },
    motivo: {
      type: String,
      required: [true, "Indica o motivo da denúncia"],
      enum: {
        values: MOTIVOS_DENUNCIA,
        message: `Motivo inválido. Valores possíveis: ${MOTIVOS_DENUNCIA.join(", ")}`,
      },
    },
    descricao: {
      type: String,
      trim: true,
      maxlength: [500, "A descrição não pode ter mais de 500 caracteres"],
    },

    // aceite: o conteúdo foi ocultado; rejeitada: o moderador manteve o conteúdo.
    estado: { type: String, enum: ["pendente", "aceite", "rejeitada"], default: "pendente" },
    moderador: { type: mongoose.Schema.Types.ObjectId, ref: "Utilizador" },
    resolvidaEm: { type: Date },
  },
  { timestamps: true }
);

// Fila de moderação: pendentes, mais antigas primeiro.
denunciaSchema.index({ estado: 1, createdAt: 1 });
denunciaSchema.index({ tipoAlvo: 1, alvo: 1, estado: 1 });

// Cada utilizador só tem uma denúncia pendente sobre o mesmo conteúdo.
denunciaSchema.index(
  { autor: 1, alvo: 1 },
  { unique: true, partialFilterExpression: { estado: "pendente" } }
);

module.exports = mongoose.model("Denuncia", denunciaSchema);
