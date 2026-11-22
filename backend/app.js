const express = require("express");
const cors = require("cors");
const swaggerUi = require("swagger-ui-express");

const especificacaoSwagger = require("./config/swagger");
const rotasCursos = require("./routes/cursos");
const { naoEncontrado, tratarErros } = require("./middleware/erros");

const app = express();

app.use(cors());
app.use(express.json());

app.get("/", (req, res) => {
  res.json({
    api: "Ponte UNIPVC",
    versao: especificacaoSwagger.info.version,
    documentacao: "/api/docs",
  });
});

// Documentação
app.get("/api/docs.json", (req, res) => res.json(especificacaoSwagger));
app.use("/api/docs", swaggerUi.serve, swaggerUi.setup(especificacaoSwagger));

// Rotas da API
app.use("/api/cursos", rotasCursos);

app.use(naoEncontrado);
app.use(tratarErros);

module.exports = app;
