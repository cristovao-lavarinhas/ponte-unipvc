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
    tags: [
      { name: "Autenticação", description: "Registo, sessão e confirmação de email" },
      { name: "Cursos", description: "Cursos do IPVC" },
      { name: "Perguntas", description: "Perguntas dos candidatos sobre cada curso" },
      { name: "Respostas", description: "Respostas e complementos dos mentores" },
    ],
    components: {
      securitySchemes: {
        bearerAuth: {
          type: "http",
          scheme: "bearer",
          bearerFormat: "JWT",
          description: "Token devolvido pelo registo ou pelo login",
        },
      },
      parameters: {
        SlugCurso: {
          in: "path",
          name: "slug",
          required: true,
          description: "Identificador do curso no URL",
          schema: { type: "string", example: "engenharia-informatica" },
        },
        IdPergunta: {
          in: "path",
          name: "id",
          required: true,
          schema: { type: "string", example: "6740b2f0c1a4e2b5d8f3a901" },
        },
        IdResposta: {
          in: "path",
          name: "id",
          required: true,
          schema: { type: "string", example: "6740b2f0c1a4e2b5d8f3a902" },
        },
      },
      responses: {
        NaoEncontrado: {
          description: "Não encontrado",
          content: { "application/json": { schema: { $ref: "#/components/schemas/Erro" } } },
        },
        JaVotou: {
          description: "O utilizador já tinha votado",
          content: { "application/json": { schema: { $ref: "#/components/schemas/Erro" } } },
        },
        VotoRegistado: {
          description: "Voto registado",
          content: { "application/json": { schema: { $ref: "#/components/schemas/EstadoVoto" } } },
        },
        VotoRetirado: {
          description: "Voto retirado",
          content: { "application/json": { schema: { $ref: "#/components/schemas/EstadoVoto" } } },
        },
        DadosInvalidos: {
          description: "Dados inválidos",
          content: { "application/json": { schema: { $ref: "#/components/schemas/Erro" } } },
        },
        NaoAutenticado: {
          description: "Sessão em falta, inválida ou expirada",
          content: { "application/json": { schema: { $ref: "#/components/schemas/Erro" } } },
        },
        SemPermissao: {
          description: "Sem permissão para esta ação",
          content: { "application/json": { schema: { $ref: "#/components/schemas/Erro" } } },
        },
        DemasiadasTentativas: {
          description: "Demasiados pedidos em pouco tempo",
          content: { "application/json": { schema: { $ref: "#/components/schemas/Erro" } } },
        },
      },
      schemas: {
        Utilizador: {
          type: "object",
          properties: {
            _id: { type: "string" },
            nome: { type: "string", example: "Rui" },
            email: { type: "string", example: "rui@ipvc.pt" },
            papel: { type: "string", enum: ["candidato", "mentor", "moderador"] },
            curso: {
              type: "object",
              nullable: true,
              description: "Só para mentores",
              properties: {
                _id: { type: "string" },
                nome: { type: "string", example: "Engenharia Informática" },
                slug: { type: "string", example: "engenharia-informatica" },
                escola: { $ref: "#/components/schemas/Escola" },
              },
            },
            anoCurricular: { type: "integer", minimum: 1, maximum: 5, example: 3 },
            emailVerificado: { type: "boolean" },
            cursosSeguidos: { type: "array", items: { type: "string" } },
            createdAt: { type: "string", format: "date-time" },
            updatedAt: { type: "string", format: "date-time" },
          },
        },
        RegistoPedido: {
          type: "object",
          required: ["nome", "email", "password"],
          properties: {
            nome: { type: "string", maxLength: 80 },
            email: { type: "string", format: "email" },
            password: { type: "string", minLength: 8, maxLength: 72 },
            papel: { type: "string", enum: ["candidato", "mentor"], default: "candidato" },
            curso: { type: "string", description: "Slug do curso (obrigatório para mentores)" },
            anoCurricular: { type: "integer", minimum: 1, maximum: 5 },
          },
        },
        LoginPedido: {
          type: "object",
          required: ["email", "password"],
          properties: {
            email: { type: "string", format: "email", example: "rui@ipvc.pt" },
            password: { type: "string", example: "segredo123" },
          },
        },
        SessaoResposta: {
          type: "object",
          properties: {
            utilizador: { $ref: "#/components/schemas/Utilizador" },
            token: { type: "string", description: "JWT para o cabeçalho Authorization" },
            linkVerificacao: {
              type: "string",
              description: "Só em desenvolvimento (MOSTRAR_LINK_VERIFICACAO=true)",
            },
          },
        },
        AutorPublico: {
          type: "object",
          description: "Dos candidatos mostra-se só o primeiro nome",
          properties: {
            _id: { type: "string" },
            nome: { type: "string", example: "Rui Silva" },
            papel: { type: "string", enum: ["candidato", "mentor", "moderador"] },
            anoCurricular: { type: "integer", description: "Só mentores", example: 3 },
          },
        },
        Pergunta: {
          type: "object",
          properties: {
            _id: { type: "string" },
            titulo: { type: "string", example: "O primeiro ano tem muita matemática?" },
            texto: { type: "string" },
            autor: { $ref: "#/components/schemas/AutorPublico" },
            votos: { type: "integer", example: 4 },
            numRespostas: { type: "integer", example: 2 },
            createdAt: { type: "string", format: "date-time" },
            updatedAt: { type: "string", format: "date-time" },
            votada: { type: "boolean", description: "Só com sessão iniciada" },
            seguida: { type: "boolean", description: "Só com sessão iniciada" },
          },
        },
        ListaPerguntas: {
          type: "object",
          properties: {
            curso: { $ref: "#/components/schemas/Curso" },
            perguntas: { type: "array", items: { $ref: "#/components/schemas/Pergunta" } },
            pagina: { type: "integer", example: 1 },
            limite: { type: "integer", example: 20 },
            total: { type: "integer", example: 1 },
            totalPaginas: { type: "integer", example: 1 },
          },
        },
        Resposta: {
          type: "object",
          properties: {
            _id: { type: "string" },
            texto: { type: "string", example: "Tem duas cadeiras de matemática no 1.º semestre..." },
            autor: { $ref: "#/components/schemas/AutorPublico" },
            complementoDe: { type: "string", nullable: true },
            votos: { type: "integer", example: 3 },
            createdAt: { type: "string", format: "date-time" },
            updatedAt: { type: "string", format: "date-time" },
            votada: { type: "boolean", description: "Só com sessão iniciada" },
          },
        },
        PerguntaDetalhe: {
          allOf: [
            { $ref: "#/components/schemas/Pergunta" },
            {
              type: "object",
              properties: {
                curso: {
                  type: "object",
                  properties: {
                    _id: { type: "string" },
                    nome: { type: "string" },
                    slug: { type: "string" },
                    escola: { $ref: "#/components/schemas/Escola" },
                  },
                },
                respostas: {
                  type: "array",
                  items: {
                    allOf: [
                      { $ref: "#/components/schemas/Resposta" },
                      {
                        type: "object",
                        properties: {
                          complementos: {
                            type: "array",
                            items: { $ref: "#/components/schemas/Resposta" },
                          },
                        },
                      },
                    ],
                  },
                },
              },
            },
          ],
        },
        PerguntaPedido: {
          type: "object",
          required: ["titulo"],
          properties: {
            titulo: {
              type: "string",
              minLength: 10,
              maxLength: 150,
              example: "O primeiro ano tem muita matemática?",
            },
            texto: {
              type: "string",
              maxLength: 2000,
              example: "Venho de Humanidades e tenho receio das cadeiras de matemática.",
            },
          },
        },
        RespostaPedido: {
          type: "object",
          required: ["texto"],
          properties: {
            texto: { type: "string", maxLength: 3000 },
            complementoDe: {
              type: "string",
              description: "ID de uma resposta principal da mesma pergunta",
            },
          },
        },
        EstadoVoto: {
          type: "object",
          properties: {
            votos: { type: "integer", example: 5 },
            votada: { type: "boolean" },
          },
        },
        Mensagem: {
          type: "object",
          properties: { mensagem: { type: "string" } },
        },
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
            detalhes: {
              type: "array",
              items: { type: "string" },
              description: "Só em erros de validação",
            },
          },
        },
      },
    },
  },
  apis: [ficheirosRotas],
});

module.exports = especificacao;
