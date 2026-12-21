// Inscrição automática como moderador de um curso, com limite de lugares por curso.
const { describe, test, before, after } = require("node:test");
const assert = require("node:assert/strict");
const { iniciar, terminar, pedido, registar, promoverModerador } = require("./ajuda");
const Moderador = require("../models/Moderador");
const { MAX_MODERADORES_POR_CURSO } = require("../utils/constantes");

const EI = "engenharia-informatica";
const ENF = "enfermagem";
const LIMITE = MAX_MODERADORES_POR_CURSO;

let contador = 0;
// Aluno com email institucional confirmado (conta de candidato, sem curso).
const aluno = (opcoes) =>
  registar({ nome: `Aluno ${++contador}`, email: `teste.aluno${contador}@alunos.ipvc.pt` }, opcoes);

describe("Inscrição como moderador", () => {
  before(iniciar);
  after(terminar);

  test("o limite por omissão é 10", () => {
    assert.equal(LIMITE, 10);
  });

  test("vagas do curso são públicas e não revelam nomes", async () => {
    const r = await pedido("GET", `/api/cursos/${EI}/moderadores`);
    assert.equal(r.status, 200);
    assert.equal(r.json.curso.slug, EI);
    assert.deepEqual({ limite: r.json.limite, ocupadas: r.json.ocupadas, vagas: r.json.vagas }, { limite: LIMITE, ocupadas: 0, vagas: LIMITE });
    assert.equal((await pedido("GET", "/api/cursos/nao-existe/moderadores")).status, 404);
  });

  test("precisa de sessão", async () => {
    assert.equal((await pedido("POST", `/api/cursos/${EI}/moderadores`)).status, 401);
  });

  test("recusa contas sem email institucional ou sem email confirmado", async () => {
    const externo = await registar({ nome: "Externo", email: "externo@teste.ponte" });
    let r = await pedido("POST", `/api/cursos/${EI}/moderadores`, undefined, externo);
    assert.equal(r.status, 403);
    assert.match(r.json.erro, /email institucional/);

    const porConfirmar = await aluno({ confirmar: false });
    r = await pedido("POST", `/api/cursos/${EI}/moderadores`, undefined, porConfirmar);
    assert.equal(r.status, 403);
    assert.match(r.json.erro, /Confirma/);
  });

  test("aluno com email institucional confirmado fica moderador logo, sem aprovação", async () => {
    const token = await aluno();
    assert.equal((await pedido("GET", "/api/moderacao/fila", undefined, token)).status, 403);

    const r = await pedido("POST", `/api/cursos/${EI}/moderadores`, undefined, token);
    assert.equal(r.status, 201);
    assert.equal(r.json.curso.slug, EI);
    assert.equal(r.json.ocupadas, 1);
    assert.equal(r.json.vagas, LIMITE - 1);

    const eu = await pedido("GET", "/api/auth/eu", undefined, token);
    assert.equal(eu.json.moderaCurso.slug, EI);
    assert.equal(eu.json.papel, "candidato", "o papel não muda");
    assert.equal((await pedido("GET", "/api/moderacao/fila", undefined, token)).status, 200);

    // Só um curso por conta, e não se inscreve duas vezes.
    assert.equal((await pedido("POST", `/api/cursos/${EI}/moderadores`, undefined, token)).status, 409);
    assert.equal((await pedido("POST", `/api/cursos/${ENF}/moderadores`, undefined, token)).status, 409);
  });

  test("mentor só modera o seu curso e continua mentor", async () => {
    const mentor = await registar({ nome: "Rui Mentor", email: "teste.rui@ipvc.pt", papel: "mentor", curso: ENF, anoCurricular: 2 });
    let r = await pedido("POST", `/api/cursos/${EI}/moderadores`, undefined, mentor);
    assert.equal(r.status, 403);
    assert.match(r.json.erro, /teu curso/);

    r = await pedido("POST", `/api/cursos/${ENF}/moderadores`, undefined, mentor);
    assert.equal(r.status, 201);
    const eu = await pedido("GET", "/api/auth/eu", undefined, mentor);
    assert.equal(eu.json.papel, "mentor");
    assert.equal(eu.json.moderaCurso.slug, ENF);
  });

  test("moderador promovido pelo script não ocupa lugar", async () => {
    const token = await registar({ nome: "Global", email: "teste.global@alunos.ipvc.pt" });
    await promoverModerador("teste.global@alunos.ipvc.pt");
    assert.equal((await pedido("POST", `/api/cursos/${EI}/moderadores`, undefined, token)).status, 409);
  });

  test(`no máximo ${LIMITE} moderadores por curso`, async () => {
    const antes = (await pedido("GET", `/api/cursos/${EI}/moderadores`)).json.ocupadas;
    for (let i = antes; i < LIMITE; i++) {
      assert.equal((await pedido("POST", `/api/cursos/${EI}/moderadores`, undefined, await aluno())).status, 201);
    }
    const r = await pedido("POST", `/api/cursos/${EI}/moderadores`, undefined, await aluno());
    assert.equal(r.status, 409);
    assert.match(r.json.erro, /já tem 10 moderadores/);

    const v = await pedido("GET", `/api/cursos/${EI}/moderadores`);
    assert.equal(v.json.ocupadas, LIMITE);
    assert.equal(v.json.vagas, 0);
  });

  test("sair liberta o lugar para outro aluno", async () => {
    const [primeiro] = await Moderador.find({ curso: (await pedido("GET", `/api/cursos/${EI}/moderadores`)).json.curso._id })
      .sort({ lugar: 1 })
      .populate("utilizador", "email")
      .lean();
    const login = await pedido("POST", "/api/auth/login", { email: primeiro.utilizador.email, password: "segredo123" });
    const token = login.json.token;

    assert.equal((await pedido("DELETE", `/api/cursos/${ENF}/moderadores/eu`, undefined, token)).status, 404);
    const r = await pedido("DELETE", `/api/cursos/${EI}/moderadores/eu`, undefined, token);
    assert.equal(r.status, 200);
    assert.equal(r.json.vagas, 1);
    assert.equal((await pedido("GET", "/api/moderacao/fila", undefined, token)).status, 403, "perde o acesso");

    assert.equal((await pedido("POST", `/api/cursos/${EI}/moderadores`, undefined, await aluno())).status, 201);
    assert.equal((await pedido("GET", `/api/cursos/${EI}/moderadores`)).json.vagas, 0);
  });

  test("pedidos em simultâneo nunca passam o limite", async () => {
    const slug = "agronomia";
    const livres = (await pedido("GET", `/api/cursos/${slug}/moderadores`)).json.vagas;
    assert.equal(livres, LIMITE);

    const tokens = [];
    for (let i = 0; i < livres + 5; i++) tokens.push(await aluno());
    const respostas = await Promise.all(
      tokens.map((t) => pedido("POST", `/api/cursos/${slug}/moderadores`, undefined, t))
    );

    assert.equal(respostas.filter((r) => r.status === 201).length, livres);
    assert.equal(respostas.filter((r) => r.status === 409).length, 5);
    const v = await pedido("GET", `/api/cursos/${slug}/moderadores`);
    assert.equal(v.json.ocupadas, LIMITE);
  });
});
