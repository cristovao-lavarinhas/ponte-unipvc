const mongoose = require("mongoose");
const { ESTADOS_CONTEUDO } = require("../utils/constantes");

const perguntaSchema = new mongoose.Schema(
  {
    curso: { type: mongoose.Schema.Types.ObjectId, ref: "Curso", required: true },
    autor: { type: mongoose.Schema.Types.ObjectId, ref: "Utilizador", required: true },
    titulo: { type: String, required: true, trim: true, minlength: 10, maxlength: 150 },
    texto: { type: String, trim: true, maxlength: 2000 },

    // Contadores guardados no documento para ordenar sem agregações.
    votos: { type: Number, default: 0, min: 0 },
    numRespostas: { type: Number, default: 0, min: 0 },

    // Quem recebe notificação quando chega uma resposta.
    seguidores: [{ type: mongoose.Schema.Types.ObjectId, ref: "Utilizador" }],

    // "oculta" quando um moderador aceita uma denúncia.
    estado: { type: String, enum: ESTADOS_CONTEUDO, default: "visivel" },
  },
  { timestamps: true }
);

// Página do curso: perguntas visíveis, mais votadas primeiro.
perguntaSchema.index({ curso: 1, estado: 1, votos: -1, createdAt: -1 });

module.exports = mongoose.model("Pergunta", perguntaSchema);
