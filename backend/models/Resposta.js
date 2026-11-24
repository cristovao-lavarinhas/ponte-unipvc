const mongoose = require("mongoose");
const { ESTADOS_CONTEUDO } = require("../utils/constantes");

const respostaSchema = new mongoose.Schema(
  {
    pergunta: { type: mongoose.Schema.Types.ObjectId, ref: "Pergunta", required: true },
    autor: { type: mongoose.Schema.Types.ObjectId, ref: "Utilizador", required: true },
    texto: {
      type: String,
      required: [true, "O texto da resposta é obrigatório"],
      trim: true,
      minlength: [2, "A resposta é demasiado curta"],
      maxlength: [3000, "A resposta não pode ter mais de 3000 caracteres"],
    },

    // Preenchido quando outro mentor acrescenta um complemento a uma resposta.
    complementoDe: { type: mongoose.Schema.Types.ObjectId, ref: "Resposta", default: null },

    votos: { type: Number, default: 0, min: 0 },
    estado: { type: String, enum: ESTADOS_CONTEUDO, default: "visivel" },
    ocultadaPor: { type: mongoose.Schema.Types.ObjectId, ref: "Utilizador" },
    ocultadaEm: { type: Date },
  },
  { timestamps: true }
);

respostaSchema.index({ pergunta: 1, estado: 1, votos: -1 });
// Lista de conteúdos ocultos (moderação).
respostaSchema.index({ estado: 1, ocultadaEm: -1 });

module.exports = mongoose.model("Resposta", respostaSchema);
