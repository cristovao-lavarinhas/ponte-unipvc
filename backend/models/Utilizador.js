const mongoose = require("mongoose");
const { PAPEIS, DOMINIO_INSTITUCIONAL } = require("../utils/constantes");

const utilizadorSchema = new mongoose.Schema(
  {
    nome: { type: String, required: true, trim: true, maxlength: 80 },
    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
      match: [/^\S+@\S+\.\S+$/, "Email inválido"],
    },
    passwordHash: { type: String, required: true, select: false },
    papel: { type: String, enum: PAPEIS, default: "candidato" },

    // Só para mentores: curso que frequentam e ano curricular.
    curso: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Curso",
      required: function () {
        return this.papel === "mentor";
      },
    },
    anoCurricular: { type: Number, min: 1, max: 5 },

    // Verificação do email (obrigatória para mentores poderem responder).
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
}, "Os mentores têm de usar o email institucional @ipvc.pt");

module.exports = mongoose.model("Utilizador", utilizadorSchema);
