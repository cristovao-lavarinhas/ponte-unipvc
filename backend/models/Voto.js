const mongoose = require("mongoose");
const { TIPOS_ALVO } = require("../utils/constantes");

// Um voto positivo de um utilizador numa pergunta ou resposta.
const votoSchema = new mongoose.Schema(
  {
    utilizador: { type: mongoose.Schema.Types.ObjectId, ref: "Utilizador", required: true },
    tipoAlvo: { type: String, enum: TIPOS_ALVO, required: true },
    alvo: { type: mongoose.Schema.Types.ObjectId, refPath: "tipoAlvo", required: true },
  },
  { timestamps: { createdAt: true, updatedAt: false } }
);

// Cada utilizador só vota uma vez no mesmo conteúdo.
votoSchema.index({ utilizador: 1, alvo: 1 }, { unique: true });

module.exports = mongoose.model("Voto", votoSchema);
