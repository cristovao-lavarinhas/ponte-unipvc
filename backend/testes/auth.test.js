// Registo, login, sessão e confirmação de email.
const { describe, test, before, after } = require("node:test");
const assert = require("node:assert/strict");
const { iniciar, terminar, pedido, confirmarEmail } = require("./ajuda");

const PW = "segredo123";
const EI = "engenharia-informatica";

describe("Autenticação", () => {
  before(iniciar);
  after(terminar);

  let tokCand;
  let tokMentor;
  let linkCand;
  let linkMentor;

  describe("registo", () => {
    test("candidato 201, sem dados internos e com link de confirmação", async () => {
      const r = await pedido("POST", "/api/auth/registo", { nome: "Ana", email: "ana@teste.ponte", password: PW });
      assert.equal(r.status, 201);
      assert.ok(r.json.token);
      assert.equal(r.json.utilizador.papel, "candidato");
      assert.equal(r.json.utilizador.emailVerificado, false);
      assert.ok(!("passwordHash" in r.json.utilizador));
      assert.ok(!("tokenVerificacao" in r.json.utilizador));
      assert.ok(r.json.linkVerificacao, "todas as contas recebem link");
      assert.equal(r.json.emailEnviado, false, "sem SMTP não há envio");
      tokCand = r.json.token;
      linkCand = r.json.linkVerificacao;
    });

    test("email duplicado (com maiúsculas) 409", async () => {
      const r = await pedido("POST", "/api/auth/registo", { nome: "Ana2", email: "ANA@teste.ponte", password: PW });
      assert.equal(r.status, 409);
    });

    test("validações 400", async () => {
      const casos = [
        { nome: "X", email: "x@teste.ponte", password: "curta" },
        { nome: "X", email: "x@teste.ponte", password: PW, papel: "moderador" },
      ];
      for (const corpo of casos) assert.equal((await pedido("POST", "/api/auth/registo", corpo)).status, 400);

      const semNome = await pedido("POST", "/api/auth/registo", { email: "x@teste.ponte", password: PW });
      assert.equal(semNome.status, 400);
      assert.match(JSON.stringify(semNome.json), /nome é obrigatório/);
    });

    test("mentor: email @ipvc.pt, curso e ano válidos", async () => {
      const base = { nome: "Rui", email: "teste.rui@ipvc.pt", password: PW, papel: "mentor" };

      const gmail = await pedido("POST", "/api/auth/registo", { ...base, email: "rui@gmail.com", curso: EI });
      assert.equal(gmail.status, 400);
      assert.match(JSON.stringify(gmail.json), /@ipvc\.pt/);

      assert.equal((await pedido("POST", "/api/auth/registo", base)).status, 400, "sem curso");
      assert.equal((await pedido("POST", "/api/auth/registo", { ...base, curso: "nao-existe" })).status, 400);
      assert.equal((await pedido("POST", "/api/auth/registo", { ...base, curso: EI, anoCurricular: 9 })).status, 400);
    });

    test("mentor 201 por confirmar, com o curso", async () => {
      const r = await pedido("POST", "/api/auth/registo", {
        nome: "Rui",
        email: "teste.rui@ipvc.pt",
        password: PW,
        papel: "mentor",
        curso: EI,
        anoCurricular: 3,
      });
      assert.equal(r.status, 201);
      assert.equal(r.json.utilizador.emailVerificado, false);
      assert.equal(r.json.utilizador.curso?.slug, EI);
      assert.ok(r.json.linkVerificacao);
      tokMentor = r.json.token;
      linkMentor = r.json.linkVerificacao;
    });
  });

  describe("registo de mentor com código de 6 dígitos", () => {
    const EMAIL = "a99999@alunos.ipvc.pt";
    const base = { nome: "Sara", email: EMAIL, password: PW, papel: "mentor", curso: EI, anoCurricular: 2 };

    test("pedir código: domínio errado 400, conta existente 409", async () => {
      assert.equal((await pedido("POST", "/api/auth/mentor/codigo", { email: "sara@gmail.com" })).status, 400);
      assert.equal((await pedido("POST", "/api/auth/mentor/codigo", { email: { $ne: null } })).status, 400);
      assert.equal((await pedido("POST", "/api/auth/mentor/codigo", { email: "teste.rui@ipvc.pt" })).status, 409);
    });

    test("código errado conta tentativas; o novo código invalida o anterior", async () => {
      const r1 = await pedido("POST", "/api/auth/mentor/codigo", { email: EMAIL });
      assert.equal(r1.status, 200);
      assert.match(r1.json.codigo, /^\d{6}$/);
      assert.ok(new Date(r1.json.expira) > new Date());

      const errado = String((Number(r1.json.codigo) + 1) % 1_000_000).padStart(6, "0");
      const r = await pedido("POST", "/api/auth/mentor/verificar-codigo", { email: EMAIL, codigo: errado });
      assert.equal(r.status, 400);
      assert.match(r.json.erro, /Restam 4 tentativas/);
      assert.equal((await pedido("POST", "/api/auth/mentor/verificar-codigo", { email: EMAIL, codigo: "12" })).status, 400);

      const r2 = await pedido("POST", "/api/auth/mentor/codigo", { email: EMAIL });
      if (r2.json.codigo !== r1.json.codigo) {
        const antigo = await pedido("POST", "/api/auth/mentor/verificar-codigo", { email: EMAIL, codigo: r1.json.codigo });
        assert.equal(antigo.status, 400, "código antigo");
      }
    });

    test("5 erros bloqueiam o código", async () => {
      const { json } = await pedido("POST", "/api/auth/mentor/codigo", { email: EMAIL });
      const errado = String((Number(json.codigo) + 1) % 1_000_000).padStart(6, "0");
      for (let i = 0; i < 5; i++) {
        await pedido("POST", "/api/auth/mentor/verificar-codigo", { email: EMAIL, codigo: errado });
      }
      const certo = await pedido("POST", "/api/auth/mentor/verificar-codigo", { email: EMAIL, codigo: json.codigo });
      assert.equal(certo.status, 400);
      assert.match(certo.json.erro, /novo código/);
    });

    test("código certo → conta criada já confirmada; o token só serve uma vez", async () => {
      const { json } = await pedido("POST", "/api/auth/mentor/codigo", { email: EMAIL });
      const v = await pedido("POST", "/api/auth/mentor/verificar-codigo", { email: EMAIL, codigo: json.codigo });
      assert.equal(v.status, 200);
      assert.ok(v.json.tokenRegisto);

      // Um pedido com erros não gasta o token.
      const semCurso = await pedido("POST", "/api/auth/registo", { ...base, curso: "nao-existe", tokenRegisto: v.json.tokenRegisto });
      assert.equal(semCurso.status, 400);
      const tokenErrado = await pedido("POST", "/api/auth/registo", { ...base, tokenRegisto: "abc" });
      assert.equal(tokenErrado.status, 400);

      const r = await pedido("POST", "/api/auth/registo", { ...base, tokenRegisto: v.json.tokenRegisto });
      assert.equal(r.status, 201);
      assert.equal(r.json.utilizador.emailVerificado, true);
      assert.equal(r.json.utilizador.curso?.slug, EI);
      assert.ok(!("linkVerificacao" in r.json));

      const outra = await pedido("POST", "/api/auth/registo", {
        ...base,
        email: "a88888@alunos.ipvc.pt",
        tokenRegisto: v.json.tokenRegisto,
      });
      assert.equal(outra.status, 400, "o token está ligado ao email");
    });
  });

  describe("login", () => {
    test("password errada e email inexistente: 401 com a mesma mensagem", async () => {
      const errada = await pedido("POST", "/api/auth/login", { email: "teste.rui@ipvc.pt", password: "errada123" });
      const inexistente = await pedido("POST", "/api/auth/login", { email: "naoexiste@teste.ponte", password: PW });
      assert.equal(errada.status, 401);
      assert.equal(inexistente.status, 401);
      assert.equal(inexistente.json.erro, "Email ou password incorretos");
      assert.equal(errada.json.erro, inexistente.json.erro);
    });

    test("objeto no email (injeção) e JSON inválido: 400", async () => {
      assert.equal((await pedido("POST", "/api/auth/login", { email: { $ne: null }, password: PW })).status, 400);
      assert.equal((await pedido("POST", "/api/auth/login", "{x")).status, 400);
    });

    test("email com espaços e maiúsculas é normalizado", async () => {
      const r = await pedido("POST", "/api/auth/login", { email: " Teste.Rui@IPVC.pt ", password: PW });
      assert.equal(r.status, 200);
      assert.ok(r.json.token);
    });
  });

  describe("/api/auth/eu", () => {
    test("sem token ou com token inválido: 401", async () => {
      assert.equal((await pedido("GET", "/api/auth/eu")).status, 401);
      assert.equal((await pedido("GET", "/api/auth/eu", undefined, "abc.def.ghi")).status, 401);
    });

    test("devolve a conta da sessão", async () => {
      const r = await pedido("GET", "/api/auth/eu", undefined, tokCand);
      assert.equal(r.status, 200);
      assert.equal(r.json.email, "ana@teste.ponte");
    });
  });

  describe("confirmação de email", () => {
    test("token errado: 400", async () => {
      assert.equal((await pedido("GET", "/api/auth/verificar-email?token=errado")).status, 400);
    });

    test("reenviar gera um link novo e o antigo deixa de valer", async () => {
      const r = await pedido("POST", "/api/auth/reenviar-verificacao", undefined, tokMentor);
      assert.equal(r.status, 200);
      assert.ok(r.json.linkVerificacao);
      assert.notEqual(r.json.linkVerificacao, linkMentor);
      assert.equal((await confirmarEmail(linkMentor)).status, 400, "link antigo");

      assert.equal((await confirmarEmail(r.json.linkVerificacao)).status, 200, "link novo");
      assert.equal((await confirmarEmail(r.json.linkVerificacao)).status, 400, "link já usado");
      assert.equal((await pedido("GET", "/api/auth/eu", undefined, tokMentor)).json.emailVerificado, true);
    });

    test("candidatos também confirmam e podem pedir novo link", async () => {
      const r = await pedido("POST", "/api/auth/reenviar-verificacao", undefined, tokCand);
      assert.equal(r.status, 200);
      assert.equal((await confirmarEmail(linkCand)).status, 400, "o reenvio invalida o link anterior");
      assert.equal((await confirmarEmail(r.json.linkVerificacao)).status, 200);
      assert.equal((await pedido("GET", "/api/auth/eu", undefined, tokCand)).json.emailVerificado, true);
    });

    test("reenviar para conta já confirmada: 400", async () => {
      assert.equal((await pedido("POST", "/api/auth/reenviar-verificacao", undefined, tokMentor)).status, 400);
    });
  });

  describe("limite de tentativas de login", () => {
    test("10 falhas → 401, a 11.ª → 429", async () => {
      const estados = [];
      for (let i = 0; i < 11; i++) {
        estados.push((await pedido("POST", "/api/auth/login", { email: "alvo@teste.ponte", password: "x" })).status);
      }
      assert.deepEqual(estados.slice(0, 10), Array(10).fill(401));
      assert.equal(estados[10], 429);
    });

    test("outras contas no mesmo IP continuam a entrar e os sucessos não contam", async () => {
      let r;
      for (let i = 0; i < 16; i++) r = await pedido("POST", "/api/auth/login", { email: "ana@teste.ponte", password: PW });
      assert.equal(r.status, 200);
    });
  });
});
