const mongoose = require("mongoose");
const { ESTADOS_CONTEUDO, TEMAS } = require("../utils/constantes");

const perguntaSchema = new mongoose.Schema(
  {
    curso: { type: mongoose.Schema.Types.ObjectId, ref: "Curso", required: true },
    autor: { type: mongoose.Schema.Types.ObjectId, ref: "Utilizador", required: true },
    titulo: {
      type: String,
      required: [true, "O título é obrigatório"],
      trim: true,
      minlength: [10, "O título tem de ter pelo menos 10 caracteres"],
      maxlength: [150, "O título não pode ter mais de 150 caracteres"],
    },
    texto: {
      type: String,
      trim: true,
      maxlength: [2000, "O texto não pode ter mais de 2000 caracteres"],
    },
    tema: {
      type: String,
      enum: { values: TEMAS, message: "Tema inválido: {VALUE}" },
      default: "outro",
    },

    // Contadores guardados no documento para ordenar sem agregações.
    votos: { type: Number, default: 0, min: 0 },
    numRespostas: { type: Number, default: 0, min: 0 },

    // Quem recebe notificação quando chega uma resposta.
    seguidores: [{ type: mongoose.Schema.Types.ObjectId, ref: "Utilizador" }],

    // "oculta" quando um moderador aceita uma denúncia.
    estado: { type: String, enum: ESTADOS_CONTEUDO, default: "visivel" },
    ocultadaPor: { type: mongoose.Schema.Types.ObjectId, ref: "Utilizador" },
    ocultadaEm: { type: Date },
  },
  { timestamps: true }
);

// Página do curso: mais votadas e mais recentes.
perguntaSchema.index({ curso: 1, estado: 1, votos: -1, createdAt: -1 });
perguntaSchema.index({ curso: 1, estado: 1, createdAt: -1 });
// Filtro por tema na página do curso.
perguntaSchema.index({ curso: 1, estado: 1, tema: 1, createdAt: -1 });
// Lista de conteúdos ocultos (moderação).
perguntaSchema.index({ estado: 1, ocultadaEm: -1 });

module.exports = mongoose.model("Pergunta", perguntaSchema);
