const mongoose = require("mongoose");

const TIPOS_NOTIFICACAO = ["nova-resposta", "complemento", "nova-pergunta"];
const VALIDADE_DIAS = 90;

// Aviso guardado para um utilizador (o sino no cabeçalho).
// Não há mensagens entre pessoas: só avisos sobre conteúdos públicos.
const notificacaoSchema = new mongoose.Schema(
  {
    destinatario: { type: mongoose.Schema.Types.ObjectId, ref: "Utilizador", required: true },
    tipo: { type: String, enum: TIPOS_NOTIFICACAO, required: true },
    pergunta: { type: mongoose.Schema.Types.ObjectId, ref: "Pergunta", required: true },
    resposta: { type: mongoose.Schema.Types.ObjectId, ref: "Resposta" },
    // Guardado no momento do aviso, para a lista não depender de outras consultas.
    autorNome: { type: String },
    lida: { type: Boolean, default: false },
  },
  { timestamps: { createdAt: true, updatedAt: false } }
);

notificacaoSchema.index({ destinatario: 1, createdAt: -1 });
notificacaoSchema.index({ destinatario: 1, lida: 1 });
// Os avisos antigos apagam-se sozinhos ao fim de 90 dias.
notificacaoSchema.index({ createdAt: 1 }, { expireAfterSeconds: VALIDADE_DIAS * 24 * 60 * 60 });

module.exports = mongoose.model("Notificacao", notificacaoSchema, "notificacoes");
module.exports.TIPOS_NOTIFICACAO = TIPOS_NOTIFICACAO;
