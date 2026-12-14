const crypto = require("crypto");
const mongoose = require("mongoose");

// Código de 6 dígitos enviado ao email institucional antes de criar a conta de mentor.
// Guarda-se só o hash do código e do token de registo devolvido depois da verificação.
const VALIDADE_CODIGO_MS = 10 * 60 * 1000; // 10 minutos para escrever o código
const VALIDADE_REGISTO_MS = 30 * 60 * 1000; // 30 minutos para completar o perfil
const MAX_TENTATIVAS = 5;

const codigoMentorSchema = new mongoose.Schema(
  {
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    codigoHash: { type: String, required: true },
    tentativas: { type: Number, default: 0 },
    expira: { type: Date, required: true },
    // Preenchido quando o código é confirmado: autoriza um único registo com este email.
    tokenRegistoHash: String,
  },
  { timestamps: true }
);

// O MongoDB apaga os documentos expirados sozinho.
codigoMentorSchema.index({ expira: 1 }, { expireAfterSeconds: 0 });

function hash(valor) {
  return crypto.createHash("sha256").update(String(valor)).digest("hex");
}

// Cria (ou substitui) o código deste email e devolve-o em claro, para o email.
codigoMentorSchema.statics.gerar = async function (email) {
  const codigo = String(crypto.randomInt(0, 1_000_000)).padStart(6, "0");
  const expira = new Date(Date.now() + VALIDADE_CODIGO_MS);
  await this.findOneAndUpdate(
    { email },
    { codigoHash: hash(codigo), tentativas: 0, expira, $unset: { tokenRegistoHash: 1 } },
    { upsert: true }
  );
  return { codigo, expira };
};

// Confirma o código. Devolve { tokenRegisto } ou { erro }.
codigoMentorSchema.statics.confirmar = async function (email, codigo) {
  const doc = await this.findOne({ email, expira: { $gt: new Date() }, tokenRegistoHash: { $exists: false } });
  if (!doc) return { erro: "O código expirou. Pede um novo código." };
  if (doc.tentativas >= MAX_TENTATIVAS) {
    return { erro: "Demasiadas tentativas erradas. Pede um novo código." };
  }

  const esperado = Buffer.from(doc.codigoHash, "hex");
  const recebido = Buffer.from(hash(codigo), "hex");
  if (!crypto.timingSafeEqual(esperado, recebido)) {
    doc.tentativas += 1;
    await doc.save();
    const restantes = MAX_TENTATIVAS - doc.tentativas;
    return {
      erro:
        restantes > 0
          ? `Código incorreto. ${restantes === 1 ? "Resta 1 tentativa" : `Restam ${restantes} tentativas`}.`
          : "Demasiadas tentativas erradas. Pede um novo código.",
    };
  }

  const tokenRegisto = crypto.randomBytes(32).toString("hex");
  doc.tokenRegistoHash = hash(tokenRegisto);
  doc.expira = new Date(Date.now() + VALIDADE_REGISTO_MS);
  await doc.save();
  return { tokenRegisto };
};

// Gasta o token de registo (uma única vez). Devolve true se era válido.
codigoMentorSchema.statics.consumir = async function (email, tokenRegisto) {
  if (typeof tokenRegisto !== "string" || !tokenRegisto) return false;
  const doc = await this.findOneAndDelete({
    email,
    tokenRegistoHash: hash(tokenRegisto),
    expira: { $gt: new Date() },
  });
  return Boolean(doc);
};

module.exports = mongoose.model("CodigoMentor", codigoMentorSchema, "codigosmentor");
