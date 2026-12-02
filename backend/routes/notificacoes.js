const express = require("express");
const notificacoes = require("../controllers/notificacoesController");
const { autenticar } = require("../middleware/autenticacao");

const router = express.Router();

router.use(autenticar);

/**
 * @openapi
 * /api/notificacoes:
 *   get:
 *     tags: [Notificações]
 *     summary: Os meus avisos
 *     description: |
 *       Os 30 avisos mais recentes de quem tem sessão iniciada e o número de não lidos.
 *       Tipos: `nova-resposta` e `complemento` (numa pergunta que sigo) e `nova-pergunta`
 *       (no curso do mentor). Os avisos apagam-se ao fim de 90 dias.
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Lista de avisos
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 notificacoes:
 *                   type: array
 *                   items: { $ref: '#/components/schemas/Notificacao' }
 *                 naoLidas: { type: integer, example: 2 }
 *       401:
 *         $ref: '#/components/responses/NaoAutenticado'
 */
router.get("/", notificacoes.listar);

/**
 * @openapi
 * /api/notificacoes/lidas:
 *   post:
 *     tags: [Notificações]
 *     summary: Marca todos os avisos como lidos
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Avisos marcados
 *       401:
 *         $ref: '#/components/responses/NaoAutenticado'
 */
router.post("/lidas", notificacoes.marcarTodasLidas);

/**
 * @openapi
 * /api/notificacoes/{id}/lida:
 *   post:
 *     tags: [Notificações]
 *     summary: Marca um aviso como lido
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema: { type: string }
 *     responses:
 *       200:
 *         description: Aviso marcado; devolve também o número de não lidos
 *       401:
 *         $ref: '#/components/responses/NaoAutenticado'
 *       404:
 *         $ref: '#/components/responses/NaoEncontrado'
 */
router.post("/:id/lida", notificacoes.marcarLida);

module.exports = router;
