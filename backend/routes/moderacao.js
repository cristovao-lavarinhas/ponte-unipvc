const express = require("express");
const moderacao = require("../controllers/moderacaoController");
const { autenticar, exigirModerador } = require("../middleware/autenticacao");

const router = express.Router();

// Todas as rotas de moderação são só para moderadores. Os promovidos pelo script moderam
// todo o site; os inscritos num curso só veem e decidem sobre conteúdos desse curso (403 nos outros).
router.use(autenticar, exigirModerador);

/**
 * @openapi
 * /api/moderacao/fila:
 *   get:
 *     tags: [Moderação]
 *     summary: Fila de moderação
 *     description: |
 *       Conteúdos com denúncias pendentes, agrupados por conteúdo e ordenados pela
 *       denúncia mais antiga. 20 por página.
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: query
 *         name: pagina
 *         schema: { type: integer, minimum: 1, default: 1 }
 *     responses:
 *       200:
 *         description: Página da fila
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/FilaModeracao'
 *       400:
 *         $ref: '#/components/responses/DadosInvalidos'
 *       401:
 *         $ref: '#/components/responses/NaoAutenticado'
 *       403:
 *         $ref: '#/components/responses/SemPermissao'
 */
router.get("/fila", moderacao.fila);

/**
 * @openapi
 * /api/moderacao/ocultos:
 *   get:
 *     tags: [Moderação]
 *     summary: Últimos conteúdos ocultados
 *     description: Até 50 perguntas e 50 respostas, as ocultadas mais recentemente primeiro.
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Conteúdos ocultos
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 perguntas: { type: array, items: { type: object } }
 *                 respostas: { type: array, items: { type: object } }
 *       401:
 *         $ref: '#/components/responses/NaoAutenticado'
 *       403:
 *         $ref: '#/components/responses/SemPermissao'
 */
router.get("/ocultos", moderacao.ocultos);

/**
 * @openapi
 * /api/moderacao/{tipo}/{id}/ocultar:
 *   post:
 *     tags: [Moderação]
 *     summary: Oculta o conteúdo e aceita as denúncias pendentes
 *     description: |
 *       Pode ser usado mesmo sem denúncias. Ocultar uma resposta principal esconde
 *       também os seus complementos e atualiza o número de respostas da pergunta.
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - $ref: '#/components/parameters/TipoConteudo'
 *       - $ref: '#/components/parameters/IdConteudo'
 *     responses:
 *       200:
 *         $ref: '#/components/responses/DecisaoModeracao'
 *       401:
 *         $ref: '#/components/responses/NaoAutenticado'
 *       403:
 *         $ref: '#/components/responses/SemPermissao'
 *       404:
 *         $ref: '#/components/responses/NaoEncontrado'
 *       409:
 *         description: O conteúdo já está oculto
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Erro'
 */
router.post("/:tipo/:id/ocultar", moderacao.ocultar);

/**
 * @openapi
 * /api/moderacao/{tipo}/{id}/manter:
 *   post:
 *     tags: [Moderação]
 *     summary: Mantém o conteúdo e rejeita as denúncias pendentes
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - $ref: '#/components/parameters/TipoConteudo'
 *       - $ref: '#/components/parameters/IdConteudo'
 *     responses:
 *       200:
 *         $ref: '#/components/responses/DecisaoModeracao'
 *       401:
 *         $ref: '#/components/responses/NaoAutenticado'
 *       403:
 *         $ref: '#/components/responses/SemPermissao'
 *       404:
 *         description: Conteúdo inexistente ou sem denúncias pendentes
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Erro'
 *       409:
 *         description: O conteúdo está oculto (usar repor)
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Erro'
 */
router.post("/:tipo/:id/manter", moderacao.manter);

/**
 * @openapi
 * /api/moderacao/{tipo}/{id}/repor:
 *   post:
 *     tags: [Moderação]
 *     summary: Volta a mostrar um conteúdo ocultado
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - $ref: '#/components/parameters/TipoConteudo'
 *       - $ref: '#/components/parameters/IdConteudo'
 *     responses:
 *       200:
 *         $ref: '#/components/responses/DecisaoModeracao'
 *       401:
 *         $ref: '#/components/responses/NaoAutenticado'
 *       403:
 *         $ref: '#/components/responses/SemPermissao'
 *       404:
 *         $ref: '#/components/responses/NaoEncontrado'
 *       409:
 *         description: O conteúdo já está visível
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Erro'
 */
router.post("/:tipo/:id/repor", moderacao.repor);

module.exports = router;
