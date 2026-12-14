const express = require("express");
const { rateLimit, ipKeyGenerator } = require("express-rate-limit");
const auth = require("../controllers/authController");
const { autenticar } = require("../middleware/autenticacao");
const { opcoesLimite: opcoesBase, limitePorUtilizador } = require("../middleware/limites");

const router = express.Router();

// Limites contra força bruta e abuso. Os valores têm em conta que uma turma inteira
// na rede do IPVC aparece com o mesmo IP público.
const opcoesLimite = {
  ...opcoesBase,
  message: { erro: "Demasiadas tentativas. Tenta novamente daqui a alguns minutos." },
};

// Login: 10 tentativas falhadas por conta e IP em 15 minutos (as bem-sucedidas não contam).
const limiteLogin = rateLimit({
  ...opcoesLimite,
  windowMs: 15 * 60 * 1000,
  limit: 10,
  skipSuccessfulRequests: true,
  keyGenerator: (req) => {
    const email = typeof req.body?.email === "string" ? req.body.email.trim().toLowerCase() : "";
    return `${ipKeyGenerator(req.ip)}|${email}`;
  },
});

// Registo: 50 contas por IP por hora.
const limiteRegisto = rateLimit({ ...opcoesLimite, windowMs: 60 * 60 * 1000, limit: 50 });

// Código de mentor: 5 pedidos por email e IP em 15 minutos, e 30 por IP por hora.
const limiteCodigoPorEmail = rateLimit({
  ...opcoesLimite,
  windowMs: 15 * 60 * 1000,
  limit: 5,
  keyGenerator: (req) => {
    const email = typeof req.body?.email === "string" ? req.body.email.trim().toLowerCase() : "";
    return `${ipKeyGenerator(req.ip)}|${email}`;
  },
});
const limiteCodigoPorIp = rateLimit({ ...opcoesLimite, windowMs: 60 * 60 * 1000, limit: 30 });

// Confirmação do código: 20 tentativas por IP em 15 minutos (o código também bloqueia ao fim de 5 erros).
const limiteVerificarCodigo = rateLimit({ ...opcoesLimite, windowMs: 15 * 60 * 1000, limit: 20 });

// Reenvio do link: 5 por utilizador em 15 minutos.
const limiteReenvio = limitePorUtilizador({
  windowMs: 15 * 60 * 1000,
  limit: 5,
  mensagem: opcoesLimite.message.erro,
});

/**
 * @openapi
 * /api/auth/registo:
 *   post:
 *     tags: [Autenticação]
 *     summary: Cria uma conta de candidato ou mentor
 *     description: |
 *       Os mentores têm de usar um email @ipvc.pt ou @alunos.ipvc.pt e indicar o curso (slug).
 *       Se o mentor enviar o `tokenRegisto` obtido em `/api/auth/mentor/verificar-codigo`,
 *       a conta é criada já com o email confirmado. As outras contas recebem um link para confirmar o email. Até confirmarem podem ler,
 *       mas não perguntar, responder, votar, seguir nem denunciar.
 *       `emailEnviado` indica se o email saiu (é `false` sem SMTP configurado).
 *       Contas de moderador não se criam por aqui.
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             $ref: '#/components/schemas/RegistoPedido'
 *           examples:
 *             candidato:
 *               value: { nome: "Ana", email: "ana@exemplo.pt", password: "segredo123" }
 *             mentor:
 *               value: { nome: "Rui", email: "rui@ipvc.pt", password: "segredo123", papel: "mentor", curso: "engenharia-informatica", anoCurricular: 3 }
 *     responses:
 *       201:
 *         description: Conta criada
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/SessaoResposta'
 *       400:
 *         $ref: '#/components/responses/DadosInvalidos'
 *       409:
 *         description: Já existe uma conta com esse email
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Erro'
 *       429:
 *         $ref: '#/components/responses/DemasiadasTentativas'
 */
router.post("/registo", limiteRegisto, auth.registar);

/**
 * @openapi
 * /api/auth/mentor/codigo:
 *   post:
 *     tags: [Autenticação]
 *     summary: Envia um código de 6 dígitos ao email institucional de um futuro mentor
 *     description: |
 *       Primeiro passo do registo de mentores. O código é válido durante 10 minutos e pedir
 *       outro invalida o anterior. Com `MOSTRAR_LINK_VERIFICACAO=true` o código vem na resposta.
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [email]
 *             properties:
 *               email: { type: string, example: "a12345@alunos.ipvc.pt" }
 *     responses:
 *       200:
 *         description: Código criado
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 expira: { type: string, format: date-time }
 *                 emailEnviado: { type: boolean }
 *                 codigo: { type: string, description: "Só em desenvolvimento" }
 *       400:
 *         $ref: '#/components/responses/DadosInvalidos'
 *       409:
 *         description: Já existe uma conta com esse email
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Erro'
 *       429:
 *         $ref: '#/components/responses/DemasiadasTentativas'
 */
router.post("/mentor/codigo", limiteCodigoPorIp, limiteCodigoPorEmail, auth.pedirCodigoMentor);

/**
 * @openapi
 * /api/auth/mentor/verificar-codigo:
 *   post:
 *     tags: [Autenticação]
 *     summary: Confirma o código de 6 dígitos e devolve o token para concluir o registo
 *     description: |
 *       Ao fim de 5 códigos errados é preciso pedir um novo. O `tokenRegisto` devolvido vale
 *       30 minutos e serve uma única vez em `POST /api/auth/registo`.
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [email, codigo]
 *             properties:
 *               email: { type: string, example: "a12345@alunos.ipvc.pt" }
 *               codigo: { type: string, example: "842913" }
 *     responses:
 *       200:
 *         description: Código certo
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 tokenRegisto: { type: string }
 *       400:
 *         $ref: '#/components/responses/DadosInvalidos'
 *       429:
 *         $ref: '#/components/responses/DemasiadasTentativas'
 */
router.post("/mentor/verificar-codigo", limiteVerificarCodigo, auth.verificarCodigoMentor);

/**
 * @openapi
 * /api/auth/login:
 *   post:
 *     tags: [Autenticação]
 *     summary: Inicia sessão
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             $ref: '#/components/schemas/LoginPedido'
 *     responses:
 *       200:
 *         description: Sessão iniciada
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/SessaoResposta'
 *       400:
 *         $ref: '#/components/responses/DadosInvalidos'
 *       401:
 *         description: Email ou password incorretos
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Erro'
 *       429:
 *         $ref: '#/components/responses/DemasiadasTentativas'
 */
router.post("/login", limiteLogin, auth.login);

/**
 * @openapi
 * /api/auth/verificar-email:
 *   get:
 *     tags: [Autenticação]
 *     summary: Confirma o email com o token recebido no link
 *     parameters:
 *       - in: query
 *         name: token
 *         required: true
 *         schema:
 *           type: string
 *     responses:
 *       200:
 *         description: Email confirmado
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Mensagem'
 *       400:
 *         description: Token em falta, inválido ou expirado
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Erro'
 */
router.get("/verificar-email", auth.verificarEmail);

/**
 * @openapi
 * /api/auth/reenviar-verificacao:
 *   post:
 *     tags: [Autenticação]
 *     summary: Envia um novo link de confirmação
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Link reenviado
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Mensagem'
 *       400:
 *         description: Email já confirmado
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Erro'
 *       401:
 *         $ref: '#/components/responses/NaoAutenticado'
 *       429:
 *         $ref: '#/components/responses/DemasiadasTentativas'
 */
router.post("/reenviar-verificacao", autenticar, limiteReenvio, auth.reenviarVerificacao);

/**
 * @openapi
 * /api/auth/eu:
 *   get:
 *     tags: [Autenticação]
 *     summary: Devolve o utilizador com sessão iniciada
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Utilizador atual
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Utilizador'
 *       401:
 *         $ref: '#/components/responses/NaoAutenticado'
 */
router.get("/eu", autenticar, auth.eu);

module.exports = router;
