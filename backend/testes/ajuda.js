// Ambiente dos testes: base de dados própria, servidor numa porta livre e sem envio de emails.
//
// Usa a ligação do MONGODB_URI_TESTE (ou, se não existir, a do MONGODB_URI) mas sempre com a
// base de dados "ponte-unipvc-teste", que é APAGADA no início de cada ficheiro de testes.
require("dotenv").config({ quiet: true });

const http = require("http");
const mongoose = require("mongoose");

const NOME_BD = process.env.MONGODB_BD_TESTE || "ponte-unipvc-teste";
if (!/teste/i.test(NOME_BD)) {
  throw new Error(`A base de dados dos testes tem de ter "teste" no nome (recebido: ${NOME_BD}).`);
}

// Valores fixos para os testes, independentes do .env de desenvolvimento.
process.env.JWT_SECRET = "segredo-usado-apenas-nos-testes";
process.env.MOSTRAR_LINK_VERIFICACAO = "true";
// Nunca enviar emails a partir dos testes.
process.env.BREVO_API_KEY = "";
process.env.SMTP_HOST = "";
process.env.FRONTEND_URL = "";
process.env.CORS_ORIGIN = "";

// O servidor escreve os links de confirmação na consola; nos testes é só ruído.
console.log = () => {};

const app = require("../app");
const { iniciarSocket } = require("../tempo-real/socket");
const Curso = require("../models/Curso");
const Utilizador = require("../models/Utilizador");
const gerarSlug = require("../utils/slug");
const cursos = require("../seed/cursos.json");

let servidor;
let io;
let base;

// Base de dados limpa com os cursos do seed e a API a correr numa porta livre.
async function iniciar() {
  const uri = process.env.MONGODB_URI_TESTE || process.env.MONGODB_URI || "mongodb://127.0.0.1:27017";
  await mongoose.connect(uri, { dbName: NOME_BD });
  await mongoose.connection.dropDatabase();
  await Promise.all(Object.values(mongoose.models).map((m) => m.syncIndexes()));
  await Curso.insertMany(
    cursos.map((c) => ({ grau: "Licenciatura", ativo: true, ...c, slug: gerarSlug(c.nome) }))
  );

  servidor = http.createServer(app);
  io = iniciarSocket(servidor);
  await new Promise((resolve) => servidor.listen(0, "127.0.0.1", resolve));
  base = `http://127.0.0.1:${servidor.address().port}`;
  return base;
}

async function terminar() {
  if (io) await new Promise((resolve) => io.close(() => resolve()));
  else if (servidor) await new Promise((resolve) => servidor.close(() => resolve()));
  await mongoose.disconnect();
}

async function pedido(metodo, caminho, corpo, token) {
  const r = await fetch(base + caminho, {
    method: metodo,
    headers: {
      "Content-Type": "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: corpo === undefined ? undefined : typeof corpo === "string" ? corpo : JSON.stringify(corpo),
  });
  let json = null;
  try {
    json = await r.json();
  } catch {
    // resposta sem corpo JSON
  }
  return { status: r.status, json };
}

// Confirma o email com o link devolvido pela API (só existe com MOSTRAR_LINK_VERIFICACAO=true).
async function confirmarEmail(link) {
  const token = new URL(link).searchParams.get("token");
  return pedido("GET", `/api/auth/verificar-email?token=${token}`);
}

// Cria uma conta e, por omissão, confirma o email. Devolve o token de sessão.
async function registar(dados, { confirmar = true } = {}) {
  const r = await pedido("POST", "/api/auth/registo", { password: "segredo123", ...dados });
  if (r.status !== 201) throw new Error(`Registo falhou (${r.status}): ${JSON.stringify(r.json)}`);
  if (confirmar) {
    const c = await confirmarEmail(r.json.linkVerificacao);
    if (c.status !== 200) throw new Error(`Confirmação falhou: ${JSON.stringify(c.json)}`);
  }
  return r.json.token;
}

// As contas de moderador não se criam pela API (ver seed/promover-moderador.js).
async function promoverModerador(email) {
  await Utilizador.updateOne({ email }, { $set: { papel: "moderador", emailVerificado: true } });
}

const esperar = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

// Repete a função até devolver um valor verdadeiro (para o que acontece em segundo plano,
// como os avisos, que são criados depois da resposta HTTP).
async function esperarAte(fn, ms = 2000) {
  const fim = Date.now() + ms;
  for (;;) {
    const valor = await fn();
    if (valor || Date.now() > fim) return valor;
    await esperar(25);
  }
}

module.exports = {
  iniciar,
  terminar,
  pedido,
  registar,
  confirmarEmail,
  promoverModerador,
  esperar,
  esperarAte,
  url: () => base,
};
