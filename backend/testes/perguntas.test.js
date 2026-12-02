// Perguntas, respostas, complementos, votos, seguir, temas, pesquisa, destaques e estatísticas.
const { describe, test, before, after } = require("node:test");
const assert = require("node:assert/strict");
const { iniciar, terminar, pedido, registar } = require("./ajuda");

const EI = "engenharia-informatica";

describe("Perguntas e respostas", () => {
  let ana, bea, cid, rui, eva, tom, ines;
  let p1, p2, r1, r2, c1;

  before(async () => {
    await iniciar();
    ana = await registar({ nome: "Ana Maria Costa", email: "ana@teste.ponte" });
    bea = await registar({ nome: "Beatriz", email: "bea@teste.ponte" });
    cid = await registar({ nome: "Cidália", email: "cid@teste.ponte" }, { confirmar: false });
    rui = await registar({ nome: "Rui Silva", email: "teste.rui@ipvc.pt", papel: "mentor", curso: EI, anoCurricular: 3 });
    eva = await registar({ nome: "Eva Lopes", email: "teste.eva@ipvc.pt", papel: "mentor", curso: EI, anoCurricular: 2 });
    tom = await registar({ nome: "Tomás", email: "teste.tom@ipvc.pt", papel: "mentor", curso: EI }, { confirmar: false });
    ines = await registar({ nome: "Inês", email: "teste.ines@ipvc.pt", papel: "mentor", curso: "enfermagem" });
  });
  after(terminar);

  describe("criar perguntas", () => {
    test("sem sessão 401", async () => {
      const r = await pedido("POST", `/api/cursos/${EI}/perguntas`, { titulo: "O primeiro ano tem muita matemática?" });
      assert.equal(r.status, 401);
    });

    test("sem email confirmado 403", async () => {
      const r = await pedido("POST", `/api/cursos/${EI}/perguntas`, { titulo: "O primeiro ano tem muita matemática?" }, cid);
      assert.equal(r.status, 403);
      assert.match(r.json.erro, /email/);
    });

    test("validações", async () => {
      const curta = await pedido("POST", `/api/cursos/${EI}/perguntas`, { titulo: "curta" }, ana);
      assert.equal(curta.status, 400);
      assert.match(JSON.stringify(curta.json), /pelo menos 10/);
      assert.equal((await pedido("POST", `/api/cursos/${EI}/perguntas`, { titulo: { $gt: "" } }, ana)).status, 400);
      const tema = await pedido("POST", `/api/cursos/${EI}/perguntas`, { titulo: "Pergunta com tema inválido", tema: "xpto" }, ana);
      assert.equal(tema.status, 400);
      assert.match(JSON.stringify(tema.json), /Tema inválido/);
      const curso = await pedido("POST", "/api/cursos/nao-existe/perguntas", { titulo: "Pergunta num curso que não existe" }, ana);
      assert.equal(curso.status, 404);
    });

    test("201 ignora campos que o cliente não pode definir", async () => {
      const r = await pedido(
        "POST",
        `/api/cursos/${EI}/perguntas`,
        { titulo: "O primeiro ano tem muita matemática?", texto: "Venho de Humanidades.", tema: "aulas", votos: 999, estado: "oculta" },
        ana
      );
      assert.equal(r.status, 201);
      assert.equal(r.json.votos, 0);
      assert.equal(r.json.seguida, true, "quem pergunta segue a pergunta");
      assert.equal(r.json.curso.slug, EI);
      assert.equal(r.json.tema, "aulas");
      assert.equal(r.json.autor.nome, "Ana", "candidatos aparecem só com o primeiro nome");
      assert.ok(!("seguidores" in r.json) && !("estado" in r.json));
      p1 = r.json._id;
    });

    test("sem tema fica 'outro'", async () => {
      const r = await pedido("POST", `/api/cursos/${EI}/perguntas`, { titulo: "Dá para trabalhar e estudar ao mesmo tempo?" }, bea);
      assert.equal(r.status, 201);
      assert.equal(r.json.tema, "outro");
      p2 = r.json._id;
    });
  });

  describe("respostas e complementos", () => {
    test("só mentores confirmados do curso respondem", async () => {
      assert.equal((await pedido("POST", `/api/perguntas/${p1}/respostas`, { texto: "Sim" }, ana)).status, 403);
      const naoConfirmado = await pedido("POST", `/api/perguntas/${p1}/respostas`, { texto: "Tem algumas cadeiras." }, tom);
      assert.equal(naoConfirmado.status, 403);
      assert.match(naoConfirmado.json.erro, /email/);
      const outroCurso = await pedido("POST", `/api/perguntas/${p1}/respostas`, { texto: "Não sei." }, ines);
      assert.equal(outroCurso.status, 403);
      assert.match(outroCurso.json.erro, /Engenharia Informática/);
      assert.equal((await pedido("POST", `/api/perguntas/${p1}/respostas`, {}, rui)).status, 400);
    });

    test("mentor responde 201 com nome completo e ano", async () => {
      const r = await pedido("POST", `/api/perguntas/${p1}/respostas`, { texto: "Tem duas cadeiras de matemática no 1.º semestre." }, rui);
      assert.equal(r.status, 201);
      assert.equal(r.json.autor.nome, "Rui Silva");
      assert.equal(r.json.autor.anoCurricular, 3);
      r1 = r.json._id;
    });

    test("complementos", async () => {
      const r = await pedido("POST", `/api/perguntas/${p1}/respostas`, { texto: "Há explicações gratuitas do núcleo.", complementoDe: r1 }, eva);
      assert.equal(r.status, 201);
      assert.equal(r.json.complementoDe, r1);
      c1 = r.json._id;

      const casos = [
        [p1, { texto: "Complemento de complemento", complementoDe: c1 }],
        [p2, { texto: "Complemento noutra pergunta", complementoDe: r1 }],
        [p1, { texto: "x", complementoDe: "abc" }],
      ];
      for (const [p, corpo] of casos) assert.equal((await pedido("POST", `/api/perguntas/${p}/respostas`, corpo, rui)).status, 400);

      const segunda = await pedido("POST", `/api/perguntas/${p1}/respostas`, { texto: "Depende do horário, mas há turmas pós-laborais." }, eva);
      r2 = segunda.json._id;
    });
  });

  describe("votos", () => {
    test("regras dos votos em perguntas", async () => {
      assert.equal((await pedido("POST", `/api/perguntas/${p1}/voto`, undefined, ana)).status, 403, "na própria");
      assert.equal((await pedido("POST", `/api/perguntas/${p1}/voto`, undefined, cid)).status, 403, "sem email confirmado");
      const r = await pedido("POST", `/api/perguntas/${p1}/voto`, undefined, bea);
      assert.equal(r.status, 201);
      assert.equal(r.json.votos, 1);
      assert.equal((await pedido("POST", `/api/perguntas/${p1}/voto`, undefined, bea)).status, 409, "duas vezes");
    });

    test("votos em respostas", async () => {
      await pedido("POST", `/api/respostas/${r2}/voto`, undefined, ana);
      const r = await pedido("POST", `/api/respostas/${r2}/voto`, undefined, bea);
      assert.equal(r.status, 201);
      assert.equal(r.json.votos, 2);
      assert.equal((await pedido("POST", `/api/respostas/${r2}/voto`, undefined, eva)).status, 403, "na própria resposta");
      assert.equal((await pedido("DELETE", `/api/respostas/${r1}/voto`, undefined, ana)).status, 404, "retirar voto inexistente");

      await pedido("POST", `/api/respostas/${r1}/voto`, undefined, ana);
      const retirar = await pedido("DELETE", `/api/respostas/${r1}/voto`, undefined, ana);
      assert.equal(retirar.status, 200);
      assert.equal(retirar.json.votos, 0);
      assert.equal(retirar.json.votada, false);

      assert.equal((await pedido("POST", "/api/respostas/000000000000000000000000/voto", undefined, ana)).status, 404);
      assert.equal((await pedido("POST", "/api/respostas/abc/voto", undefined, ana)).status, 400);
    });
  });

  describe("detalhe da pergunta", () => {
    test("anónimo: respostas por votos e complementos dentro da resposta", async () => {
      const r = await pedido("GET", `/api/perguntas/${p1}`);
      assert.equal(r.status, 200);
      assert.equal(r.json.numRespostas, 2);
      assert.equal(r.json.votos, 1);
      assert.ok(!("votada" in r.json) && !("seguida" in r.json));
      assert.equal(r.json.respostas.length, 2, "o complemento não conta como resposta principal");
      assert.equal(r.json.respostas[0]._id, r2, "a resposta mais votada vem primeiro");
      const doRui = r.json.respostas.find((x) => x._id === r1);
      assert.deepEqual(doRui.complementos.map((c) => c._id), [c1]);
    });

    test("com sessão: votada e seguida", async () => {
      const r = await pedido("GET", `/api/perguntas/${p1}`, undefined, bea);
      assert.equal(r.json.votada, true);
      assert.equal(r.json.seguida, false);
      assert.equal(r.json.respostas.find((x) => x._id === r2).votada, true);
    });

    test("token inválido 401, inexistente 404", async () => {
      assert.equal((await pedido("GET", `/api/perguntas/${p1}`, undefined, "token.invalido.x")).status, 401);
      assert.equal((await pedido("GET", "/api/perguntas/000000000000000000000000")).status, 404);
    });
  });

  describe("seguir", () => {
    test("seguir sem duplicar e deixar de seguir", async () => {
      assert.equal((await pedido("POST", `/api/perguntas/${p1}/seguir`, undefined, cid)).status, 403, "sem email confirmado");
      const r = await pedido("POST", `/api/perguntas/${p1}/seguir`, undefined, bea);
      assert.equal(r.status, 200);
      assert.equal(r.json.seguida, true);
      await pedido("POST", `/api/perguntas/${p1}/seguir`, undefined, bea);
      assert.equal((await pedido("GET", `/api/perguntas/${p1}`, undefined, bea)).json.seguida, true);
      await pedido("DELETE", `/api/perguntas/${p1}/seguir`, undefined, bea);
      assert.equal((await pedido("GET", `/api/perguntas/${p1}`, undefined, bea)).json.seguida, false);
    });
  });

  describe("lista do curso", () => {
    const lista = (query = "", token) => pedido("GET", `/api/cursos/${EI}/perguntas${query}`, undefined, token);

    test("ordem, filtros e paginação", async () => {
      let r = await lista();
      assert.equal(r.status, 200);
      assert.equal(r.json.total, 2);
      assert.equal(r.json.perguntas[0]._id, p1, "por votos");
      assert.equal((await lista("?ordem=recentes")).json.perguntas[0]._id, p2);

      r = await lista("?semResposta=true");
      assert.deepEqual(r.json.perguntas.map((p) => p._id), [p2]);

      r = await lista("?limite=1&pagina=2");
      assert.equal(r.json.perguntas.length, 1);
      assert.equal(r.json.totalPaginas, 2);
      assert.equal(r.json.pagina, 2);

      assert.equal((await lista("?limite=500")).status, 400);
      assert.equal((await lista("?ordem=xpto")).status, 400);
    });

    test("com sessão indica as votadas", async () => {
      const r = await lista("", bea);
      assert.equal(r.json.perguntas.find((p) => p._id === p1).votada, true);
    });

    test("filtro por tema", async () => {
      assert.deepEqual((await lista("?tema=aulas")).json.perguntas.map((p) => p._id), [p1]);
      assert.deepEqual((await lista("?tema=outro")).json.perguntas.map((p) => p._id), [p2]);
      assert.equal((await lista("?tema=vida-na-cidade")).json.total, 0);
      assert.equal((await lista("?tema=xpto")).status, 400);
    });

    test("pesquisa sem acentos, plurais e várias palavras", async () => {
      assert.deepEqual((await lista("?q=matematica")).json.perguntas.map((p) => p._id), [p1], "sem acento");
      assert.deepEqual((await lista("?q=MATEMÁTICAS")).json.perguntas.map((p) => p._id), [p1], "maiúsculas e plural");
      assert.deepEqual((await lista("?q=humanidades")).json.perguntas.map((p) => p._id), [p1], "procura também no texto");
      assert.deepEqual((await lista("?q=trabalhar%20estudar")).json.perguntas.map((p) => p._id), [p2], "todas as palavras");
      assert.equal((await lista("?q=trabalhar%20matematica")).json.total, 0);
      // Os sinais são ignorados: não são interpretados como expressões regulares.
      assert.deepEqual((await lista(`?q=${encodeURIComponent("(matem.*[")}`)).json.perguntas.map((p) => p._id), [p1]);
      assert.equal((await lista("?q=.*")).json.total, 2, "sem palavras úteis mostra tudo");
      assert.equal((await lista(`?q=${"a".repeat(101)}`)).status, 400);
    });

    test("outro curso não mostra estas perguntas; estatísticas do curso", async () => {
      assert.equal((await pedido("GET", "/api/cursos/enfermagem/perguntas")).json.total, 0);
      const r = await pedido("GET", `/api/cursos/${EI}`);
      assert.equal(r.json.estatisticas.perguntas, 2);
      assert.equal(r.json.estatisticas.mentores, 2, "só os mentores confirmados do curso");
    });
  });

  describe("destaques e estatísticas gerais", () => {
    test("destaques: só perguntas respondidas, com a melhor resposta", async () => {
      const r = await pedido("GET", "/api/perguntas/destaques?periodo=semana");
      assert.equal(r.status, 200);
      assert.deepEqual(r.json.perguntas.map((p) => p._id), [p1]);
      assert.equal(r.json.perguntas[0].melhorResposta._id, r2, "a resposta principal mais votada");
      assert.equal((await pedido("GET", "/api/perguntas/destaques?periodo=ano")).status, 400);
      assert.equal((await pedido("GET", "/api/perguntas/destaques?limite=11")).status, 400);
    });

    test("estatísticas contam só contas reais", async () => {
      // Conta com email do seed de demonstração: não entra nas estatísticas.
      const demo = await registar({ nome: "Mentor Demo", email: "demo.teste@ipvc.pt", papel: "mentor", curso: EI });
      await pedido("POST", `/api/perguntas/${p2}/respostas`, { texto: "Resposta de uma conta de demonstração." }, demo);

      const r = await pedido("GET", "/api/estatisticas");
      assert.equal(r.status, 200);
      assert.equal(r.json.mentoresVerificados, 3, "Rui, Eva e Inês");
      assert.equal(r.json.perguntas, 2);
      assert.equal(r.json.perguntasEsclarecidas, 1, "a resposta da conta de demonstração não conta");
      assert.equal(typeof r.json.tempoMedioRespostaMinutos, "number");
    });
  });

  describe("limite de perguntas", () => {
    test("a 11.ª pergunta na mesma hora → 429", async () => {
      let ultimo;
      for (let i = 0; i < 10; i++) {
        ultimo = await pedido("POST", `/api/cursos/${EI}/perguntas`, { titulo: `Pergunta de teste número ${i}` }, bea);
      }
      assert.equal(ultimo.status, 429);
    });
  });
});
