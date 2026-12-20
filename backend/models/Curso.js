const mongoose = require("mongoose");
const gerarSlug = require("../utils/slug");
const { SIGLAS_ESCOLAS } = require("../utils/constantes");

const cursoSchema = new mongoose.Schema(
  {
    nome: { type: String, required: true, trim: true, maxlength: 120 },
    // Identificador legível usado nos URLs do frontend (/cursos/engenharia-informatica).
    slug: { type: String, required: true, unique: true, lowercase: true, trim: true },
    escola: { type: String, required: true, enum: SIGLAS_ESCOLAS },
    grau: {
      type: String,
      enum: ["Licenciatura", "CTeSP", "Mestrado"],
      default: "Licenciatura",
    },
    descricao: { type: String, trim: true, maxlength: 1000 },
    // Página oficial do curso (condições de acesso, plano de estudos, vagas).
    urlOficial: {
      type: String,
      trim: true,
      match: [/^https:\/\/www\.ipvc\.pt\//, "O URL oficial tem de ser uma página de https://www.ipvc.pt/"],
    },
    ativo: { type: Boolean, default: true },
  },
  { timestamps: true }
);

cursoSchema.pre("validate", function () {
  if (!this.slug && this.nome) this.slug = gerarSlug(this.nome);
});

module.exports = mongoose.model("Curso", cursoSchema);
