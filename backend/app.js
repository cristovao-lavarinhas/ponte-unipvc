const express = require("express");
const cors = require("cors");
const swaggerUi = require("swagger-ui-express");

const especificacaoSwagger = require("./config/swagger");
const { origensPermitidas } = require("./config/cors");
const rotasAuth = require("./routes/auth");
const rotasCursos = require("./routes/cursos");
const rotasPerguntas = require("./routes/perguntas");
const rotasRespostas = require("./routes/respostas");
const rotasModeracao = require("./routes/moderacao");
const rotasEstatisticas = require("./routes/estatisticas");
const rotasNotificacoes = require("./routes/notificacoes");
const { naoEncontrado, tratarErros } = require("./middleware/erros");

const app = express();

// No Render a API está atrás de um proxy; sem isto o limite de tentativas veria sempre o mesmo IP.
if (process.env.RENDER) app.set("trust proxy", 1);

app.use(cors({ origin: origensPermitidas() }));
app.use(express.json());

app.get("/", (req, res) => {
  res.json({
    api: "Ponte UNIPVC",
    versao: especificacaoSwagger.info.version,
    documentacao: "/api/docs",
    tempoReal: "Socket.IO no mesmo endereço (ver docs/tempo-real.md)",
  });
});

// Documentação
app.get("/api/docs.json", (req, res) => res.json(especificacaoSwagger));
app.use("/api/docs", swaggerUi.serve, swaggerUi.setup(especificacaoSwagger));

// Rotas da API
app.use("/api/auth", rotasAuth);
app.use("/api/cursos", rotasCursos);
app.use("/api/perguntas", rotasPerguntas);
app.use("/api/respostas", rotasRespostas);
app.use("/api/moderacao", rotasModeracao);
app.use("/api/estatisticas", rotasEstatisticas);
app.use("/api/notificacoes", rotasNotificacoes);

app.use(naoEncontrado);
app.use(tratarErros);

module.exports = app;
