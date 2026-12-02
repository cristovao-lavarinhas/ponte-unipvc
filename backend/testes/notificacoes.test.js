// Avisos guardados: quem os recebe, listar e marcar como lidos.
const { describe, test, before, after } = require("node:test");
const assert = require("node:assert/strict");
const { iniciar, terminar, pedido, registar, promoverModerador, esperarAte } = require("./ajuda");

const EI = "engenharia-informatica";

describe("Notificações", () => {
  let ana, bea, rui, eva, tom, ines;
  let pergunta, resposta;

  const avisos = async (token) => (await pedido("GET", "/api/notificacoes", undefined, token)).json;

  before(async () => {
    await iniciar();
    ana = await registar({ nome: "Ana Maria Costa", email: "ana@teste.ponte" });
    bea = await registar({ nome: "Beatriz", email: "bea@teste.ponte" });
    rui = await registar({ nome: "Rui Fernandes", email: "teste.rui@ipvc.pt", papel: "mentor", curso: EI });
    eva = await registar({ nome: "Eva Lopes", email: "teste.eva@ipvc.pt", papel: "mentor", curso: EI });
    tom = await registar({ nome: "Tomás", email: "teste.tom@ipvc.pt", papel: "mentor", curso: EI }, { confirmar: false });
    ines = await registar({ nome: "Inês", email: "teste.ines@ipvc.pt", papel: "mentor", curso: "enfermagem" });
  });
  after(terminar);

  test("sem sessão 401; sem avisos começa vazio", async () => {
    assert.equal((await pedido("GET", "/api/notificacoes")).status, 401);
    assert.deepEqual(await avisos(ana), { notificacoes: [], naoLidas: 0 });
  });

  test("nova pergunta avisa os mentores confirmados do curso", async () => {
    const r = await pedido("POST", `/api/cursos/${EI}/perguntas`, { titulo: "Há aulas ao sábado neste curso?", tema: "aulas" }, ana);
    pergunta = r.json._id;

    const doRui = await esperarAte(async () => (await avisos(rui)).notificacoes.find((n) => n.pergunta._id === pergunta));
    assert.equal(doRui.tipo, "nova-pergunta");
    assert.equal(doRui.lida, false);
    assert.equal(doRui.autor.nome, "Ana", "só o primeiro nome do candidato");
    assert.equal(doRui.curso.slug, EI);
    assert.equal((await avisos(eva)).naoLidas, 1);

    assert.equal((await avisos(tom)).naoLidas, 0, "mentor por confirmar");
    assert.equal((await avisos(ines)).naoLidas, 0, "mentor de outro curso");
    assert.equal((await avisos(bea)).naoLidas, 0, "candidatos");
    assert.equal((await avisos(ana)).naoLidas, 0, "quem perguntou");
  });

  test("nova resposta avisa quem segue, exceto quem respondeu", async () => {
    await pedido("POST", `/api/perguntas/${pergunta}/seguir`, undefined, bea);
    const r = await pedido("POST", `/api/perguntas/${pergunta}/respostas`, { texto: "Não há aulas ao sábado, só em algumas pós-graduações." }, rui);
    resposta = r.json._id;

    const daAna = await esperarAte(async () => (await avisos(ana)).notificacoes.find((n) => n.tipo === "nova-resposta"));
    assert.equal(daAna.autor.nome, "Rui Fernandes");
    assert.equal(daAna.resposta._id, resposta);
    assert.equal(daAna.pergunta.titulo, "Há aulas ao sábado neste curso?");
    assert.ok(await esperarAte(async () => (await avisos(bea)).naoLidas === 1), "seguidora");
    assert.ok(!(await avisos(rui)).notificacoes.some((n) => n.resposta?._id === resposta), "quem respondeu");
  });

  test("complemento tem tipo próprio", async () => {
    await pedido("POST", `/api/perguntas/${pergunta}/respostas`, { texto: "Confirmo.", complementoDe: resposta }, eva);
    const aviso = await esperarAte(async () => (await avisos(ana)).notificacoes.find((n) => n.tipo === "complemento"));
    assert.equal(aviso.autor.nome, "Eva Lopes");
    assert.equal((await avisos(ana)).notificacoes[0].tipo, "complemento", "os mais recentes primeiro");
  });

  test("marcar como lida e marcar todas", async () => {
    const { notificacoes, naoLidas } = await avisos(ana);
    assert.equal(naoLidas, 2);

    const r = await pedido("POST", `/api/notificacoes/${notificacoes[0]._id}/lida`, undefined, ana);
    assert.equal(r.status, 200);
    assert.equal(r.json.naoLidas, 1);
    assert.equal((await pedido("POST", `/api/notificacoes/${notificacoes[1]._id}/lida`, undefined, bea)).status, 404, "aviso de outra pessoa");
    assert.equal((await pedido("POST", "/api/notificacoes/abc/lida", undefined, ana)).status, 400);

    const todas = await pedido("POST", "/api/notificacoes/lidas", undefined, ana);
    assert.equal(todas.status, 200);
    assert.equal(todas.json.naoLidas, 0);
    assert.ok((await avisos(ana)).notificacoes.every((n) => n.lida));
  });

  test("avisos de perguntas ocultadas deixam de aparecer", async () => {
    const mod = await registar({ nome: "Moderador", email: "mod@teste.ponte" });
    await promoverModerador("mod@teste.ponte");
    await pedido("POST", `/api/moderacao/perguntas/${pergunta}/ocultar`, undefined, mod);
    assert.equal((await avisos(bea)).notificacoes.length, 0);
  });
});
