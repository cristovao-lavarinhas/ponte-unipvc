const path = require("path");
const swaggerJsdoc = require("swagger-jsdoc");
const { version } = require("../package.json");
const { SIGLAS_ESCOLAS, MOTIVOS_DENUNCIA, TEMAS } = require("../utils/constantes");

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
      { name: "Denúncias", description: "Denúncia de perguntas e respostas" },
      { name: "Moderação", description: "Fila e decisões dos moderadores" },
      { name: "Notificações", description: "Avisos sobre respostas e perguntas novas" },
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
        TipoConteudo: {
          in: "path",
          name: "tipo",
          required: true,
          schema: { type: "string", enum: ["perguntas", "respostas"] },
        },
        IdConteudo: {
          in: "path",
          name: "id",
          required: true,
          description: "ID da pergunta ou resposta",
          schema: { type: "string" },
        },
        IdResposta: {
          in: "path",
          name: "id",
          required: true,
          schema: { type: "string", example: "6740b2f0c1a4e2b5d8f3a902" },
        },
      },
      responses: {
        DecisaoModeracao: {
          description: "Decisão aplicada",
          content: {
            "application/json": { schema: { $ref: "#/components/schemas/DecisaoModeracao" } },
          },
        },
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
        VagasModerador: {
          type: "object",
          properties: {
            curso: {
              type: "object",
              properties: { _id: { type: "string" }, nome: { type: "string" }, slug: { type: "string" } },
            },
            limite: { type: "integer", example: 10 },
            ocupadas: { type: "integer", example: 3 },
            vagas: { type: "integer", example: 7 },
          },
        },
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
            moderaCurso: {
              type: "object",
              nullable: true,
              description: "Curso onde o aluno se inscreveu como moderador",
              properties: {
                _id: { type: "string" },
                nome: { type: "string", example: "Engenharia Informática" },
                slug: { type: "string", example: "engenharia-informatica" },
              },
            },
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
            tokenRegisto: {
              type: "string",
              description: "Mentores: token de /api/auth/mentor/verificar-codigo (conta nasce com o email confirmado)",
            },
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
        Notificacao: {
          type: "object",
          properties: {
            _id: { type: "string" },
            tipo: { type: "string", enum: ["nova-resposta", "complemento", "nova-pergunta"] },
            lida: { type: "boolean" },
            criadaEm: { type: "string", format: "date-time" },
            autor: {
              type: "object",
              nullable: true,
              properties: { nome: { type: "string", example: "Rui Fernandes" } },
            },
            pergunta: {
              type: "object",
              properties: { _id: { type: "string" }, titulo: { type: "string" } },
            },
            curso: {
              type: "object",
              properties: { nome: { type: "string" }, slug: { type: "string" } },
            },
            resposta: { type: "object", properties: { _id: { type: "string" } } },
          },
        },
        EstatisticasGerais: {
          type: "object",
          properties: {
            mentoresVerificados: { type: "integer", example: 12 },
            perguntas: { type: "integer", example: 48 },
            perguntasEsclarecidas: { type: "integer", example: 40 },
            tempoMedioRespostaMinutos: {
              type: "integer",
              nullable: true,
              description: "null enquanto não houver perguntas respondidas",
              example: 170,
            },
          },
        },
        Tema: {
          type: "string",
          enum: TEMAS,
          example: "carga-de-trabalho",
        },
        Pergunta: {
          type: "object",
          properties: {
            _id: { type: "string" },
            titulo: { type: "string", example: "O primeiro ano tem muita matemática?" },
            texto: { type: "string" },
            tema: { $ref: "#/components/schemas/Tema" },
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
            tema: {
              allOf: [{ $ref: "#/components/schemas/Tema" }],
              description: 'Por omissão "outro"',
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
        DenunciaPedido: {
          type: "object",
          required: ["motivo"],
          properties: {
            motivo: {
              type: "string",
              enum: MOTIVOS_DENUNCIA,
              description:
                "dados-pessoais: contactos, moradas ou outros dados que não devem ser públicos",
            },
            descricao: { type: "string", maxLength: 500 },
          },
        },
        Denuncia: {
          type: "object",
          properties: {
            _id: { type: "string" },
            tipoAlvo: { type: "string", enum: ["Pergunta", "Resposta"] },
            alvo: { type: "string" },
            motivo: { type: "string", enum: MOTIVOS_DENUNCIA },
            estado: { type: "string", enum: ["pendente", "aceite", "rejeitada"] },
            mensagem: { type: "string" },
          },
        },
        FilaModeracao: {
          type: "object",
          properties: {
            itens: {
              type: "array",
              items: {
                type: "object",
                properties: {
                  tipoAlvo: { type: "string", enum: ["Pergunta", "Resposta"] },
                  alvo: { type: "string" },
                  numDenuncias: { type: "integer", example: 2 },
                  motivos: {
                    type: "object",
                    additionalProperties: { type: "integer" },
                    example: { ofensivo: 1, spam: 1 },
                  },
                  primeiraDenunciaEm: { type: "string", format: "date-time" },
                  denuncias: {
                    type: "array",
                    items: {
                      type: "object",
                      properties: {
                        _id: { type: "string" },
                        motivo: { type: "string" },
                        descricao: { type: "string" },
                        createdAt: { type: "string", format: "date-time" },
                      },
                    },
                  },
                  conteudo: {
                    type: "object",
                    description: "A pergunta ou resposta denunciada, com o autor (nome e email)",
                  },
                },
              },
            },
            pagina: { type: "integer" },
            limite: { type: "integer" },
            total: { type: "integer" },
            totalPaginas: { type: "integer" },
          },
        },
        DecisaoModeracao: {
          type: "object",
          properties: {
            tipoAlvo: { type: "string", enum: ["Pergunta", "Resposta"] },
            alvo: { type: "string" },
            estado: { type: "string", enum: ["visivel", "oculta"] },
            denunciasResolvidas: { type: "integer" },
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
            urlOficial: {
              type: "string",
              description: "Página oficial do curso no site do IPVC",
              example: "https://www.ipvc.pt/cursos/engenharia-informatica/",
            },
          },
        },
        Estatisticas: {
          type: "object",
          properties: {
            perguntas: { type: "integer", example: 12, description: "Perguntas visíveis" },
            mentores: { type: "integer", example: 3, description: "Mentores com email confirmado" },
          },
        },
        CursoDetalhe: {
          allOf: [
            { $ref: "#/components/schemas/Curso" },
            {
              type: "object",
              properties: {
                estatisticas: { $ref: "#/components/schemas/Estatisticas" },
                mentores: {
                  type: "array",
                  description: "Mentores com email confirmado do curso",
                  items: {
                    type: "object",
                    properties: {
                      _id: { type: "string" },
                      nome: { type: "string", example: "Rui Silva" },
                      anoCurricular: { type: "integer", example: 3 },
                    },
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
