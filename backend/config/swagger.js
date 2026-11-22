const path = require("path");
const swaggerJsdoc = require("swagger-jsdoc");
const { version } = require("../package.json");
const { SIGLAS_ESCOLAS } = require("../utils/constantes");

// O glob do swagger-jsdoc não aceita "\" do Windows.
const ficheirosRotas = path.join(__dirname, "../routes/*.js").replace(/\\/g, "/");

const especificacao = swaggerJsdoc({
  definition: {
    openapi: "3.0.3",
    info: {
      title: "Ponte UNIPVC API",
      version,
      description:
        "API da Ponte UNIPVC: perguntas e respostas entre candidatos ao ensino superior e alunos do IPVC.",
    },
    servers: [{ url: "/", description: "Servidor atual" }],
    tags: [{ name: "Cursos", description: "Cursos do IPVC" }],
    components: {
      schemas: {
        Escola: {
          type: "string",
          enum: SIGLAS_ESCOLAS,
          example: "ESTG",
        },
        Curso: {
          type: "object",
          properties: {
            _id: { type: "string", example: "6740b2f0c1a4e2b5d8f3a901" },
            nome: { type: "string", example: "Engenharia Informática" },
            slug: { type: "string", example: "engenharia-informatica" },
            escola: { $ref: "#/components/schemas/Escola" },
            grau: { type: "string", enum: ["Licenciatura", "CTeSP", "Mestrado"] },
            descricao: { type: "string" },
          },
        },
        CursoDetalhe: {
          allOf: [
            { $ref: "#/components/schemas/Curso" },
            {
              type: "object",
              properties: {
                estatisticas: {
                  type: "object",
                  properties: {
                    perguntas: { type: "integer", example: 0 },
                    mentores: { type: "integer", example: 0 },
                  },
                },
              },
            },
          ],
        },
        Erro: {
          type: "object",
          properties: {
            erro: { type: "string", example: "Curso não encontrado: xpto" },
          },
        },
      },
    },
  },
  apis: [ficheirosRotas],
});

module.exports = especificacao;
