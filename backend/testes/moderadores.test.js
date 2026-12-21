// Inscrição automática como moderador de um curso, com limite de lugares por curso.
const { describe, test, before, after } = require("node:test");
const assert = require("node:assert/strict");
const { iniciar, terminar, pedido, registar, promoverModerador, esperar, url } = require("./ajuda");
const { io: ligarSocket } = require("socket.io-client");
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

  test("recusa contas sem email de aluno ou sem email confirmado", async () => {
    const externo = await registar({ nome: "Externo", email: "externo@teste.ponte" });
    let r = await pedido("POST", `/api/cursos/${EI}/moderadores`, undefined, externo);
    assert.equal(r.status, 403);
    assert.match(r.json.erro, /@alunos\.ipvc\.pt/);

    // @ipvc.pt é de professores e funcionários: podem ser mentores, mas não moderadores.
    const docente = await registar({ nome: "Docente", email: "teste.docente@ipvc.pt", papel: "mentor", curso: EI });
    r = await pedido("POST", `/api/cursos/${EI}/moderadores`, undefined, docente);
    assert.equal(r.status, 403);
    assert.match(r.json.erro, /@alunos\.ipvc\.pt/);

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
    const mentor = await registar({ nome: "Rui Mentor", email: "teste.rui@alunos.ipvc.pt", papel: "mentor", curso: ENF, anoCurricular: 2 });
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

  describe("cada moderador só modera o seu curso", () => {
    let modEi, global, autora, denunciante, pEi, pEnf, rEnf;

    before(async () => {
      // EI está cheio; liberta um lugar para este moderador.
      const lugar = await Moderador.findOne({ curso: (await pedido("GET", `/api/cursos/${EI}/moderadores`)).json.curso._id });
      await Moderador.deleteOne({ _id: lugar._id });
      modEi = await aluno();
      assert.equal((await pedido("POST", `/api/cursos/${EI}/moderadores`, undefined, modEi)).status, 201);

      global = await registar({ nome: "Global 2", email: "global2@teste.ponte" });
      await promoverModerador("global2@teste.ponte");
      autora = await registar({ nome: "Autora", email: "autora@teste.ponte" });
      denunciante = await registar({ nome: "Denunciante", email: "denunciante@teste.ponte" });
      const mentorEnf = await registar({ nome: "Mentora Enf", email: "teste.enf@alunos.ipvc.pt", papel: "mentor", curso: ENF });

      const criar = async (caminho, corpo, token) => (await pedido("POST", caminho, corpo, token)).json._id;
      pEi = await criar(`/api/cursos/${EI}/perguntas`, { titulo: "Pergunta de informática denunciada" }, autora);
      pEnf = await criar(`/api/cursos/${ENF}/perguntas`, { titulo: "Pergunta de enfermagem denunciada" }, autora);
      rEnf = await criar(`/api/perguntas/${pEnf}/respostas`, { texto: "Resposta de enfermagem denunciada." }, mentorEnf);
    });

    test("tempo real: a denúncia chega ao moderador do curso e aos globais, não aos outros", async () => {
      const ligar = (token) =>
        new Promise((resolve, reject) => {
          const s = ligarSocket(url(), { auth: { token }, transports: ["websocket"] });
          s.on("connect", () => resolve(s));
          s.on("connect_error", reject);
        });
      const [sEi, sGlobal] = await Promise.all([ligar(modEi), ligar(global)]);
      const recebidos = { ei: [], global: [] };
      sEi.on("moderacao:nova-denuncia", (d) => recebidos.ei.push(d.alvo));
      sGlobal.on("moderacao:nova-denuncia", (d) => recebidos.global.push(d.alvo));

      for (const [caminho, motivo] of [
        [`/api/perguntas/${pEi}/denuncias`, "spam"],
        [`/api/perguntas/${pEnf}/denuncias`, "spam"],
        [`/api/respostas/${rEnf}/denuncias`, "ofensivo"],
      ]) {
        assert.equal((await pedido("POST", caminho, { motivo }, denunciante)).status, 201);
      }
      await esperar(200);
      sEi.disconnect();
      sGlobal.disconnect();

      assert.deepEqual(recebidos.ei, [pEi]);
      assert.deepEqual(recebidos.global.sort(), [pEi, pEnf, rEnf].sort());
    });

    test("a fila só mostra denúncias do seu curso", async () => {
      const doCurso = await pedido("GET", "/api/moderacao/fila", undefined, modEi);
      assert.equal(doCurso.status, 200);
      assert.deepEqual(doCurso.json.itens.map((i) => i.alvo), [pEi]);
      assert.equal(doCurso.json.total, 1);

      const todas = await pedido("GET", "/api/moderacao/fila", undefined, global);
      assert.equal(todas.json.total, 3);
    });

    test("não pode decidir sobre conteúdos de outro curso", async () => {
      for (const caminho of [`perguntas/${pEnf}/ocultar`, `perguntas/${pEnf}/manter`, `respostas/${rEnf}/ocultar`]) {
        const r = await pedido("POST", `/api/moderacao/${caminho}`, undefined, modEi);
        assert.equal(r.status, 403, caminho);
      }
      assert.equal((await pedido("POST", "/api/moderacao/perguntas/000000000000000000000000/ocultar", undefined, modEi)).status, 404);
      assert.equal((await pedido("POST", `/api/moderacao/perguntas/${pEi}/ocultar`, undefined, modEi)).status, 200);
    });

    test("os ocultos só incluem o seu curso; o moderador global vê tudo e pode repor", async () => {
      assert.equal((await pedido("POST", `/api/moderacao/respostas/${rEnf}/ocultar`, undefined, global)).status, 200);

      const doCurso = await pedido("GET", "/api/moderacao/ocultos", undefined, modEi);
      assert.deepEqual(doCurso.json.perguntas.map((p) => p._id), [pEi]);
      assert.equal(doCurso.json.respostas.length, 0);
      assert.equal((await pedido("POST", `/api/moderacao/respostas/${rEnf}/repor`, undefined, modEi)).status, 403);

      const todos = await pedido("GET", "/api/moderacao/ocultos", undefined, global);
      assert.equal(todos.json.respostas.length, 1);
      assert.equal((await pedido("POST", `/api/moderacao/respostas/${rEnf}/repor`, undefined, global)).status, 200);
    });
  });
});
