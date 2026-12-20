const express = require("express");
const { votarResposta, retirarVotoResposta } = require("../controllers/respostasController");
const { criarHandlerDenuncia } = require("../controllers/denunciasController");
const Resposta = require("../models/Resposta");
const { autenticar, exigirEmailVerificado } = require("../middleware/autenticacao");
const { limitePorUtilizador } = require("../middleware/limites");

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
router.post("/:id/voto", autenticar, exigirEmailVerificado, votarResposta);
router.delete("/:id/voto", autenticar, exigirEmailVerificado, retirarVotoResposta);

/**
 * @openapi
 * /api/respostas/{id}/denuncias:
 *   post:
 *     tags: [Denúncias]
 *     summary: Denuncia uma resposta
 *     description: |
 *       Qualquer utilizador com sessão (máx. 20 por hora). Não se pode denunciar o que se
 *       escreveu nem ter duas denúncias pendentes sobre o mesmo conteúdo.
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - $ref: '#/components/parameters/IdResposta'
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             $ref: '#/components/schemas/DenunciaPedido'
 *     responses:
 *       201:
 *         description: Denúncia registada
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Denuncia'
 *       400:
 *         $ref: '#/components/responses/DadosInvalidos'
 *       401:
 *         $ref: '#/components/responses/NaoAutenticado'
 *       403:
 *         $ref: '#/components/responses/SemPermissao'
 *       404:
 *         $ref: '#/components/responses/NaoEncontrado'
 *       409:
 *         description: Já existe uma denúncia pendente deste utilizador
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Erro'
 *       429:
 *         $ref: '#/components/responses/DemasiadasTentativas'
 */
router.post(
  "/:id/denuncias",
  autenticar,
  exigirEmailVerificado,
  limitePorUtilizador({
    windowMs: 60 * 60 * 1000,
    limit: 20,
    mensagem: "Fizeste muitas denúncias na última hora. Tenta mais tarde.",
  }),
  criarHandlerDenuncia(Resposta, "Resposta", "Resposta")
);

module.exports = router;
