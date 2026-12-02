// Denúncias, fila de moderação, ocultar, manter e repor.
const { describe, test, before, after } = require("node:test");
const assert = require("node:assert/strict");
const { iniciar, terminar, pedido, registar, promoverModerador } = require("./ajuda");

const EI = "engenharia-informatica";

describe("Denúncias e moderação", () => {
  let ana, bea, cid, rui, eva, mod;
  let p1, p2, r1, r2, c1;

  before(async () => {
    await iniciar();
    ana = await registar({ nome: "Ana Costa", email: "ana@teste.ponte" });
    bea = await registar({ nome: "Beatriz", email: "bea@teste.ponte" });
    cid = await registar({ nome: "Cidália", email: "cid@teste.ponte" }, { confirmar: false });
    rui = await registar({ nome: "Rui Silva", email: "teste.rui@ipvc.pt", papel: "mentor", curso: EI, anoCurricular: 3 });
    eva = await registar({ nome: "Eva Lopes", email: "teste.eva@ipvc.pt", papel: "mentor", curso: EI });
    mod = await registar({ nome: "Moderador Teste", email: "mod@teste.ponte" });
    await promoverModerador("mod@teste.ponte");

    const criar = async (caminho, corpo, token) => (await pedido("POST", caminho, corpo, token)).json._id;
    p1 = await criar(`/api/cursos/${EI}/perguntas`, { titulo: "O primeiro ano tem muita matemática?" }, ana);
    p2 = await criar(`/api/cursos/${EI}/perguntas`, { titulo: "Liga-me para o 912345678 por favor" }, bea);
    r1 = await criar(`/api/perguntas/${p1}/respostas`, { texto: "Tem duas cadeiras de matemática." }, rui);
    c1 = await criar(`/api/perguntas/${p1}/respostas`, { texto: "E há explicações.", complementoDe: r1 }, eva);
    r2 = await criar(`/api/perguntas/${p1}/respostas`, { texto: "Resposta ofensiva de teste." }, eva);
  });
  after(terminar);

  describe("denunciar", () => {
    test("precisa de sessão, email confirmado e não ser o autor", async () => {
      assert.equal((await pedido("POST", `/api/perguntas/${p2}/denuncias`, { motivo: "dados-pessoais" })).status, 401);
      assert.equal((await pedido("POST", `/api/perguntas/${p2}/denuncias`, { motivo: "spam" }, cid)).status, 403);
      assert.equal((await pedido("POST", `/api/perguntas/${p2}/denuncias`, { motivo: "dados-pessoais" }, bea)).status, 403);
    });

    test("motivo obrigatório e válido", async () => {
      const r = await pedido("POST", `/api/perguntas/${p2}/denuncias`, { motivo: "xpto" }, ana);
      assert.equal(r.status, 400);
      assert.match(JSON.stringify(r.json), /Motivo inválido/);
      assert.equal((await pedido("POST", `/api/perguntas/${p2}/denuncias`, {}, ana)).status, 400);
    });

    test("denúncias de perguntas e respostas", async () => {
      const r = await pedido("POST", `/api/perguntas/${p2}/denuncias`, { motivo: "dados-pessoais", descricao: "Tem um número de telemóvel." }, ana);
      assert.equal(r.status, 201);
      assert.equal(r.json.estado, "pendente");
      assert.equal((await pedido("POST", `/api/perguntas/${p2}/denuncias`, { motivo: "spam" }, ana)).status, 409, "já tem uma pendente");
      assert.equal((await pedido("POST", `/api/perguntas/${p2}/denuncias`, { motivo: "spam" }, rui)).status, 201, "outra pessoa pode");
      assert.equal((await pedido("POST", `/api/respostas/${r2}/denuncias`, { motivo: "ofensivo" }, ana)).status, 201);
      assert.equal((await pedido("POST", `/api/respostas/${r1}/denuncias`, { motivo: "informacao-falsa" }, bea)).status, 201);
      assert.equal((await pedido("POST", "/api/respostas/000000000000000000000000/denuncias", { motivo: "spam" }, ana)).status, 404);
    });
  });

  describe("fila", () => {
    test("só para moderadores", async () => {
      assert.equal((await pedido("GET", "/api/moderacao/fila")).status, 401);
      assert.equal((await pedido("GET", "/api/moderacao/fila", undefined, rui)).status, 403);
    });

    test("agrupa as denúncias por conteúdo, mais antigas primeiro", async () => {
      const r = await pedido("GET", "/api/moderacao/fila", undefined, mod);
      assert.equal(r.status, 200);
      assert.equal(r.json.total, 3);
      assert.equal(r.json.itens[0].alvo, p2);
      const item = r.json.itens.find((i) => i.alvo === p2);
      assert.equal(item.numDenuncias, 2);
      assert.deepEqual({ ...item.motivos }, { "dados-pessoais": 1, spam: 1 });
      assert.match(item.conteudo.titulo, /912345678/);
      assert.equal(item.conteudo.autor.email, "bea@teste.ponte", "o moderador vê o autor completo");
    });
  });

  describe("ocultar", () => {
    test("pergunta: resolve as denúncias e sai do site", async () => {
      assert.equal((await pedido("POST", `/api/moderacao/xpto/${p2}/ocultar`, undefined, mod)).status, 404);
      const r = await pedido("POST", `/api/moderacao/perguntas/${p2}/ocultar`, undefined, mod);
      assert.equal(r.status, 200);
      assert.equal(r.json.estado, "oculta");
      assert.equal(r.json.denunciasResolvidas, 2);
      assert.equal((await pedido("POST", `/api/moderacao/perguntas/${p2}/ocultar`, undefined, mod)).status, 409);

      assert.equal((await pedido("GET", `/api/perguntas/${p2}`)).status, 404);
      assert.equal((await pedido("GET", `/api/cursos/${EI}/perguntas`)).json.total, 1);
      assert.equal((await pedido("POST", `/api/perguntas/${p2}/denuncias`, { motivo: "spam" }, eva)).status, 404);
    });

    test("resposta principal: esconde também os complementos", async () => {
      const r = await pedido("POST", `/api/moderacao/respostas/${r1}/ocultar`, undefined, mod);
      assert.equal(r.status, 200);
      assert.equal(r.json.denunciasResolvidas, 1);
      const p = await pedido("GET", `/api/perguntas/${p1}`);
      assert.equal(p.json.numRespostas, 1);
      assert.deepEqual(p.json.respostas.map((x) => x._id), [r2]);
    });
  });

  describe("manter", () => {
    test("rejeita as denúncias e o conteúdo pode voltar a ser denunciado", async () => {
      const r = await pedido("POST", `/api/moderacao/respostas/${r2}/manter`, undefined, mod);
      assert.equal(r.status, 200);
      assert.equal(r.json.estado, "visivel");
      assert.equal(r.json.denunciasResolvidas, 1);
      assert.equal((await pedido("POST", `/api/moderacao/respostas/${r2}/manter`, undefined, mod)).status, 404, "sem denúncias pendentes");
      assert.equal((await pedido("POST", `/api/moderacao/respostas/${r1}/manter`, undefined, mod)).status, 409, "conteúdo oculto");
      assert.equal((await pedido("POST", `/api/respostas/${r2}/denuncias`, { motivo: "ofensivo" }, ana)).status, 201);

      const fila = await pedido("GET", "/api/moderacao/fila", undefined, mod);
      assert.equal(fila.json.total, 1);
      assert.equal(fila.json.itens[0].alvo, r2);
    });
  });

  describe("ocultos e repor", () => {
    test("lista dos ocultos com quem ocultou", async () => {
      const r = await pedido("GET", "/api/moderacao/ocultos", undefined, mod);
      assert.equal(r.json.perguntas.length, 1);
      assert.equal(r.json.respostas.length, 1);
      assert.equal(r.json.perguntas[0].ocultadaPor.nome, "Moderador Teste");
    });

    test("repor resposta com o complemento, sem campos de moderação para o público", async () => {
      const r = await pedido("POST", `/api/moderacao/respostas/${r1}/repor`, undefined, mod);
      assert.equal(r.status, 200);
      assert.equal(r.json.estado, "visivel");
      assert.equal((await pedido("POST", `/api/moderacao/respostas/${r1}/repor`, undefined, mod)).status, 409);

      const p = await pedido("GET", `/api/perguntas/${p1}`);
      const resposta = p.json.respostas.find((x) => x._id === r1);
      assert.equal(p.json.numRespostas, 2);
      assert.equal(resposta.complementos.length, 1);
      assert.ok(!("ocultadaPor" in resposta) && !("ocultadaEm" in resposta));
    });

    test("ids inexistentes e inválidos", async () => {
      assert.equal((await pedido("POST", "/api/moderacao/perguntas/000000000000000000000000/repor", undefined, mod)).status, 404);
      assert.equal((await pedido("POST", "/api/moderacao/perguntas/abc/ocultar", undefined, mod)).status, 400);
    });

    test("ocultar um complemento não muda o número de respostas", async () => {
      await pedido("POST", `/api/moderacao/respostas/${c1}/ocultar`, undefined, mod);
      const p = await pedido("GET", `/api/perguntas/${p1}`);
      assert.equal(p.json.numRespostas, 2);
      assert.equal(p.json.respostas.find((x) => x._id === r1).complementos.length, 0);
    });
  });
});
