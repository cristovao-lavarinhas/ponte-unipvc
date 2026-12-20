// Socket.IO: vários clientes ligados, ações pela API e eventos recebidos (e não recebidos).
const { describe, test, before, after } = require("node:test");
const assert = require("node:assert/strict");
const { io } = require("socket.io-client");
const { iniciar, terminar, pedido, registar, promoverModerador, esperar, url } = require("./ajuda");

const EI = "engenharia-informatica";
const sockets = [];

// Cliente que guarda todos os eventos recebidos.
function ligar(token) {
  return new Promise((resolve, reject) => {
    const s = io(url(), { auth: token ? { token } : {}, transports: ["websocket"], reconnection: false });
    s.recebidos = [];
    s.onAny((evento, dados) => s.recebidos.push({ evento, dados }));
    s.on("connect", () => resolve(s));
    s.on("connect_error", reject);
    sockets.push(s);
  });
}

const comAck = (s, evento, arg) => new Promise((resolve) => s.emit(evento, arg, resolve));

// Espera até `ms` por um evento que cumpra o predicado.
async function recebeu(s, evento, predicado = () => true, ms = 1500) {
  const fim = Date.now() + ms;
  while (Date.now() < fim) {
    const e = s.recebidos.find((x) => x.evento === evento && predicado(x.dados));
    if (e) return e.dados;
    await esperar(25);
  }
  return null;
}
const naoRecebeu = (s, evento) => !s.recebidos.some((x) => x.evento === evento);
const contar = (s, evento) => s.recebidos.filter((x) => x.evento === evento).length;
const limpar = (...ss) => ss.forEach((s) => (s.recebidos = []));

describe("Tempo real", () => {
  let ana, bea, rui, eva, tom, ines, mod;
  let anon, sAna, sBea, sRui, sEva, sTom, sInes, sMod;
  let p1, r1;

  before(async () => {
    await iniciar();
    ana = await registar({ nome: "Ana Costa", email: "ana@teste.ponte" });
    bea = await registar({ nome: "Beatriz", email: "bea@teste.ponte" });
    rui = await registar({ nome: "Rui Silva", email: "teste.rui@ipvc.pt", papel: "mentor", curso: EI, anoCurricular: 3 });
    eva = await registar({ nome: "Eva Lopes", email: "teste.eva@ipvc.pt", papel: "mentor", curso: EI });
    tom = await registar({ nome: "Tomás", email: "teste.tom@ipvc.pt", papel: "mentor", curso: EI }, { confirmar: false });
    ines = await registar({ nome: "Inês", email: "teste.ines@ipvc.pt", papel: "mentor", curso: "enfermagem" });
    mod = await registar({ nome: "Moderador Teste", email: "mod@teste.ponte" });
    await promoverModerador("mod@teste.ponte");
  });
  after(async () => {
    sockets.forEach((s) => s.disconnect());
    await terminar();
  });

  describe("ligação e salas", () => {
    test("token inválido recusa a ligação", async () => {
      await assert.rejects(ligar("token.invalido"), { message: "Sessão inválida ou expirada" });
    });

    test("clientes anónimos e com sessão ligam", async () => {
      [anon, sAna, sBea, sRui, sEva, sTom, sInes, sMod] = await Promise.all(
        [null, ana, bea, rui, eva, tom, ines, mod].map(ligar)
      );
      assert.ok([anon, sAna, sBea, sRui, sEva, sTom, sInes, sMod].every((s) => s.connected));
    });

    test("entrar nas salas valida o curso e a pergunta", async () => {
      assert.equal((await comAck(anon, "curso:entrar", EI)).ok, true);
      assert.equal((await comAck(anon, "curso:entrar", "nao-existe")).ok, false);
      assert.equal((await comAck(anon, "curso:entrar", { $ne: 1 })).ok, false);
      assert.equal((await comAck(anon, "pergunta:entrar", "abc")).ok, false);
      assert.equal((await comAck(anon, "pergunta:entrar", "000000000000000000000000")).ok, false);
      await comAck(sInes, "curso:entrar", "enfermagem");
    });
  });

  describe("nova pergunta", () => {
    test("chega à página do curso sem dados privados", async () => {
      const r = await pedido("POST", `/api/cursos/${EI}/perguntas`, { titulo: "O primeiro ano tem muita matemática?" }, ana);
      p1 = r.json._id;
      const nova = await recebeu(anon, "pergunta:nova", (d) => d._id === p1);
      assert.ok(nova);
      assert.equal(nova.autor.nome, "Ana");
      assert.ok(!("seguidores" in nova) && !("votada" in nova) && !("seguida" in nova));
    });

    test("avisa os mentores confirmados do curso e mais ninguém", async () => {
      const aviso = await recebeu(sRui, "notificacao", (d) => d.tipo === "nova-pergunta" && d.pergunta._id === p1);
      assert.equal(aviso?.curso?.slug, EI);
      assert.ok(await recebeu(sEva, "notificacao", (d) => d.tipo === "nova-pergunta"));
      await esperar(200);
      assert.ok(naoRecebeu(sTom, "notificacao"), "mentor por confirmar");
      assert.ok(naoRecebeu(sInes, "notificacao") && naoRecebeu(sInes, "pergunta:nova"), "outro curso");
      assert.ok(naoRecebeu(sBea, "notificacao"), "candidata");
    });

    test("o mentor que pergunta não se avisa a si próprio", async () => {
      limpar(sRui, sEva);
      await pedido("POST", `/api/cursos/${EI}/perguntas`, { titulo: "Pergunta feita pelo próprio mentor Rui" }, rui);
      assert.ok(await recebeu(sEva, "notificacao"));
      assert.ok(naoRecebeu(sRui, "notificacao"));
    });
  });

  describe("respostas e votos", () => {
    test("nova resposta: página da pergunta, página do curso e avisos", async () => {
      await comAck(anon, "pergunta:entrar", p1);
      await pedido("POST", `/api/perguntas/${p1}/seguir`, undefined, bea);
      limpar(anon, sAna, sBea, sRui, sEva);

      const r = await pedido("POST", `/api/perguntas/${p1}/respostas`, { texto: "Tem duas cadeiras de matemática." }, rui);
      r1 = r.json._id;
      assert.equal((await recebeu(anon, "resposta:nova", (d) => d._id === r1))?.autor?.nome, "Rui Silva");
      assert.ok(await recebeu(anon, "pergunta:atualizada", (d) => d._id === p1 && d.numRespostas === 1));

      const aviso = await recebeu(sAna, "notificacao", (d) => d.tipo === "nova-resposta");
      assert.equal(aviso?.pergunta?._id, p1);
      assert.equal(aviso.autor.nome, "Rui Silva");
      assert.ok(await recebeu(sBea, "notificacao", (d) => d.tipo === "nova-resposta"), "seguidora");
      await esperar(200);
      assert.ok(naoRecebeu(sRui, "notificacao"), "quem respondeu");
      assert.ok(naoRecebeu(sEva, "notificacao"), "mentor que não segue");
      assert.equal(contar(anon, "pergunta:atualizada"), 1, "uma só vez, mesmo estando nas salas do curso e da pergunta");
    });

    test("complemento: evento próprio e não muda o número de respostas", async () => {
      limpar(anon, sAna);
      const r = await pedido("POST", `/api/perguntas/${p1}/respostas`, { texto: "E há explicações.", complementoDe: r1 }, eva);
      assert.equal((await recebeu(anon, "resposta:nova", (d) => d._id === r.json._id))?.complementoDe, r1);
      assert.ok(await recebeu(sAna, "notificacao", (d) => d.tipo === "complemento"));
      await esperar(200);
      assert.ok(naoRecebeu(anon, "pergunta:atualizada"));
    });

    test("votos atualizam a contagem", async () => {
      limpar(anon);
      await pedido("POST", `/api/perguntas/${p1}/voto`, undefined, bea);
      assert.ok(await recebeu(anon, "pergunta:atualizada", (d) => d._id === p1 && d.votos === 1));
      await pedido("POST", `/api/respostas/${r1}/voto`, undefined, ana);
      assert.ok(await recebeu(anon, "resposta:atualizada", (d) => d._id === r1 && d.votos === 1));
      await pedido("DELETE", `/api/respostas/${r1}/voto`, undefined, ana);
      assert.ok(await recebeu(anon, "resposta:atualizada", (d) => d._id === r1 && d.votos === 0));
    });

    test("depois de sair da sala já não recebe", async () => {
      assert.equal((await comAck(anon, "pergunta:sair", p1)).ok, true);
      limpar(anon);
      await pedido("POST", `/api/respostas/${r1}/voto`, undefined, bea);
      await esperar(300);
      assert.ok(naoRecebeu(anon, "resposta:atualizada"));
      await comAck(anon, "pergunta:entrar", p1);
    });
  });

  describe("moderação", () => {
    test("nova denúncia só chega aos moderadores", async () => {
      limpar(sMod, sRui, anon);
      await pedido("POST", `/api/respostas/${r1}/denuncias`, { motivo: "informacao-falsa" }, bea);
      const d = await recebeu(sMod, "moderacao:nova-denuncia");
      assert.equal(d?.alvo, r1);
      assert.equal(d.motivo, "informacao-falsa");
      await esperar(150);
      assert.ok(naoRecebeu(sRui, "moderacao:nova-denuncia") && naoRecebeu(anon, "moderacao:nova-denuncia"));
    });

    test("ocultar e repor uma resposta", async () => {
      limpar(anon, sMod);
      await pedido("POST", `/api/moderacao/respostas/${r1}/ocultar`, undefined, mod);
      assert.ok(await recebeu(anon, "resposta:removida", (d) => d._id === r1));
      assert.ok(await recebeu(anon, "pergunta:atualizada", (d) => d._id === p1 && d.numRespostas === 0));
      const resolvida = await recebeu(sMod, "moderacao:resolvida");
      assert.equal(resolvida?.decisao, "ocultar");
      assert.equal(resolvida.denunciasResolvidas, 1);

      limpar(anon, sMod);
      await pedido("POST", `/api/moderacao/respostas/${r1}/repor`, undefined, mod);
      assert.equal((await recebeu(anon, "conteudo:reposto", (d) => d._id === r1))?.pergunta, p1);
      assert.ok(await recebeu(anon, "pergunta:atualizada", (d) => d.numRespostas === 1));
      assert.equal((await recebeu(sMod, "moderacao:resolvida"))?.decisao, "repor");
    });

    test("manter não envia nada ao público", async () => {
      limpar(anon, sMod);
      await pedido("POST", `/api/perguntas/${p1}/denuncias`, { motivo: "spam" }, bea);
      await pedido("POST", `/api/moderacao/perguntas/${p1}/manter`, undefined, mod);
      assert.equal((await recebeu(sMod, "moderacao:resolvida", (d) => d.decisao === "manter"))?.estado, "visivel");
      await esperar(150);
      assert.ok(naoRecebeu(anon, "pergunta:removida") && naoRecebeu(anon, "conteudo:reposto"));
    });

    test("ocultar e repor uma pergunta", async () => {
      limpar(anon);
      await pedido("POST", `/api/moderacao/perguntas/${p1}/ocultar`, undefined, mod);
      assert.ok(await recebeu(anon, "pergunta:removida", (d) => d._id === p1));
      assert.equal(contar(anon, "pergunta:removida"), 1);

      limpar(anon);
      await pedido("POST", `/api/moderacao/perguntas/${p1}/repor`, undefined, mod);
      assert.equal((await recebeu(anon, "conteudo:reposto", (d) => d._id === p1))?.tipoAlvo, "Pergunta");

      const r = await pedido("GET", `/api/perguntas/${p1}`);
      assert.equal(r.json.respostas.length, 1);
      assert.equal(r.json.respostas[0].complementos.length, 1);
    });
  });
});
