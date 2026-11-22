const mongoose = require("mongoose");
const { ESTADOS_CONTEUDO } = require("../utils/constantes");

const respostaSchema = new mongoose.Schema(
  {
    pergunta: { type: mongoose.Schema.Types.ObjectId, ref: "Pergunta", required: true },
    autor: { type: mongoose.Schema.Types.ObjectId, ref: "Utilizador", required: true },
    texto: { type: String, required: true, trim: true, maxlength: 3000 },

    // Preenchido quando outro mentor acrescenta um complemento a uma resposta.
    complementoDe: { type: mongoose.Schema.Types.ObjectId, ref: "Resposta", default: null },

    votos: { type: Number, default: 0, min: 0 },
    estado: { type: String, enum: ESTADOS_CONTEUDO, default: "visivel" },
  },
  { timestamps: true }
);

respostaSchema.index({ pergunta: 1, estado: 1, votos: -1 });

module.exports = mongoose.model("Resposta", respostaSchema);
