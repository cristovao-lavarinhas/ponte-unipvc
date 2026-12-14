const crypto = require("crypto");
const bcrypt = require("bcryptjs");
const mongoose = require("mongoose");
const { PAPEIS, DOMINIO_INSTITUCIONAL } = require("../utils/constantes");

const RONDAS_BCRYPT = 10;
const VALIDADE_TOKEN_VERIFICACAO_MS = 24 * 60 * 60 * 1000; // 24 horas

const utilizadorSchema = new mongoose.Schema(
  {
    nome: {
      type: String,
      required: [true, "O nome é obrigatório"],
      trim: true,
      maxlength: [80, "O nome não pode ter mais de 80 caracteres"],
    },
    email: {
      type: String,
      required: [true, "O email é obrigatório"],
      unique: true,
      lowercase: true,
      trim: true,
      match: [/^\S+@\S+\.\S+$/, "Email inválido"],
    },
    passwordHash: { type: String, required: true, select: false },
    papel: {
      type: String,
      enum: { values: PAPEIS, message: "Papel inválido: {VALUE}" },
      default: "candidato",
    },

    // Só para mentores: curso que frequentam e ano curricular.
    curso: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Curso",
      required: [
        function () {
          return this.papel === "mentor";
        },
        "Os mentores têm de indicar o curso",
      ],
    },
    anoCurricular: {
      type: Number,
      min: [1, "O ano curricular tem de estar entre 1 e 5"],
      max: [5, "O ano curricular tem de estar entre 1 e 5"],
    },

    // Verificação do email (obrigatória para mentores poderem responder).
    // Guarda-se só o hash do token; o token em claro vai apenas no link enviado.
    emailVerificado: { type: Boolean, default: false },
    tokenVerificacao: { type: String, select: false },
    tokenVerificacaoExpira: { type: Date, select: false },

    // Cursos cujas novidades o utilizador quer receber.
    cursosSeguidos: [{ type: mongoose.Schema.Types.ObjectId, ref: "Curso" }],
  },
  {
    timestamps: true,
    toJSON: {
      versionKey: false,
      transform(doc, ret) {
        delete ret.passwordHash;
        delete ret.tokenVerificacao;
        delete ret.tokenVerificacaoExpira;
        return ret;
      },
    },
  }
);

utilizadorSchema.path("email").validate(function (email) {
  return this.papel !== "mentor" || DOMINIO_INSTITUCIONAL.test(email);
}, "Os mentores têm de usar o email institucional @ipvc.pt ou @alunos.ipvc.pt");

utilizadorSchema.methods.definirPassword = async function (password) {
  this.passwordHash = await bcrypt.hash(password, RONDAS_BCRYPT);
};

utilizadorSchema.methods.verificarPassword = function (password) {
  return bcrypt.compare(password, this.passwordHash);
};

// Gera um novo token de verificação e devolve-o em claro (para o link).
utilizadorSchema.methods.gerarTokenVerificacao = function () {
  const token = crypto.randomBytes(32).toString("hex");
  this.tokenVerificacao = hashToken(token);
  this.tokenVerificacaoExpira = new Date(Date.now() + VALIDADE_TOKEN_VERIFICACAO_MS);
  return token;
};

function hashToken(token) {
  return crypto.createHash("sha256").update(token).digest("hex");
}

utilizadorSchema.statics.hashToken = hashToken;

// Nome da coleção explícito: o plural automático do mongoose daria "utilizadors".
module.exports = mongoose.model("Utilizador", utilizadorSchema, "utilizadores");
