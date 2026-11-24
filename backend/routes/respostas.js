const express = require("express");
const { votarResposta, retirarVotoResposta } = require("../controllers/respostasController");
const { autenticar } = require("../middleware/autenticacao");

const router = express.Router();

/**
 * @openapi
 * /api/respostas/{id}/voto:
 *   post:
 *     tags: [Respostas]
 *     summary: Vota numa resposta
 *     description: Um voto por utilizador. Não se pode votar no que se escreveu.
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - $ref: '#/components/parameters/IdResposta'
 *     responses:
 *       201:
 *         $ref: '#/components/responses/VotoRegistado'
 *       401:
 *         $ref: '#/components/responses/NaoAutenticado'
 *       403:
 *         $ref: '#/components/responses/SemPermissao'
 *       404:
 *         $ref: '#/components/responses/NaoEncontrado'
 *       409:
 *         $ref: '#/components/responses/JaVotou'
 *   delete:
 *     tags: [Respostas]
 *     summary: Retira o voto de uma resposta
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - $ref: '#/components/parameters/IdResposta'
 *     responses:
 *       200:
 *         $ref: '#/components/responses/VotoRetirado'
 *       401:
 *         $ref: '#/components/responses/NaoAutenticado'
 *       404:
 *         $ref: '#/components/responses/NaoEncontrado'
 */
router.post("/:id/voto", autenticar, votarResposta);
router.delete("/:id/voto", autenticar, retirarVotoResposta);

module.exports = router;
