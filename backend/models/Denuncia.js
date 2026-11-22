const mongoose = require("mongoose");
const { TIPOS_ALVO } = require("../utils/constantes");

const denunciaSchema = new mongoose.Schema(
  {
    autor: { type: mongoose.Schema.Types.ObjectId, ref: "Utilizador", required: true },
    tipoAlvo: { type: String, enum: TIPOS_ALVO, required: true },
    alvo: { type: mongoose.Schema.Types.ObjectId, refPath: "tipoAlvo", required: true },
    motivo: {
      type: String,
      required: true,
      enum: ["spam", "ofensivo", "dados-pessoais", "informacao-falsa", "outro"],
    },
    descricao: { type: String, trim: true, maxlength: 500 },

    estado: { type: String, enum: ["pendente", "aceite", "rejeitada"], default: "pendente" },
    moderador: { type: mongoose.Schema.Types.ObjectId, ref: "Utilizador" },
    resolvidaEm: { type: Date },
  },
  { timestamps: true }
);

// Fila de moderação: pendentes, mais antigas primeiro.
denunciaSchema.index({ estado: 1, createdAt: 1 });

module.exports = mongoose.model("Denuncia", denunciaSchema);
