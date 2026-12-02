const express = require("express");
const perguntas = require("../controllers/perguntasController");
const { criarResposta } = require("../controllers/respostasController");
const { criarHandlerDenuncia } = require("../controllers/denunciasController");
const Pergunta = require("../models/Pergunta");
const {
  autenticar,
  autenticacaoOpcional,
  exigirPapel,
  exigirEmailVerificado,
} = require("../middleware/autenticacao");
const { limitePorUtilizador } = require("../middleware/limites");

const router = express.Router();

/**
 * @openapi
 * /api/perguntas/destaques:
 *   get:
 *     tags: [Perguntas]
 *     summary: Perguntas mais úteis do período
 *     description: |
 *       Pública. Perguntas com pelo menos uma resposta, de todos os cursos, ordenadas por votos.
 *       Cada uma traz o curso e um excerto da resposta principal mais votada (`melhorResposta`).
 *     security: []
 *     parameters:
 *       - in: query
 *         name: periodo
 *         schema: { type: string, enum: [semana, mes, sempre], default: semana }
 *       - in: query
 *         name: limite
 *         schema: { type: integer, minimum: 1, maximum: 10, default: 3 }
 *     responses:
 *       200:
 *         description: Perguntas em destaque
 *       400:
 *         $ref: '#/components/responses/DadosInvalidos'
 */
router.get("/destaques", perguntas.destaques);

/**
 * @openapi
 * /api/perguntas/{id}:
 *   get:
 *     tags: [Perguntas]
 *     summary: Obtém uma pergunta com as respostas
 *     description: |
 *       Pública. As respostas vêm ordenadas por votos, cada uma com os seus complementos.
 *       Com sessão iniciada inclui `votada` e `seguida`.
 *     security:
 *       - {}
 *       - bearerAuth: []
 *     parameters:
 *       - $ref: '#/components/parameters/IdPergunta'
 *     responses:
 *       200:
 *         description: Pergunta encontrada
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/PerguntaDetalhe'
 *       400:
 *         $ref: '#/components/responses/DadosInvalidos'
 *       401:
 *         $ref: '#/components/responses/NaoAutenticado'
 *       404:
 *         $ref: '#/components/responses/NaoEncontrado'
 */
router.get("/:id", autenticacaoOpcional, perguntas.obterPergunta);

/**
 * @openapi
 * /api/perguntas/{id}/respostas:
 *   post:
 *     tags: [Respostas]
 *     summary: Responde a uma pergunta
 *     description: |
 *       Só mentores com email confirmado e do mesmo curso da pergunta.
 *       Com `complementoDe` a resposta fica como complemento de outra resposta principal.
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - $ref: '#/components/parameters/IdPergunta'
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             $ref: '#/components/schemas/RespostaPedido'
 *     responses:
 *       201:
 *         description: Resposta criada
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Resposta'
 *       400:
 *         $ref: '#/components/responses/DadosInvalidos'
 *       401:
 *         $ref: '#/components/responses/NaoAutenticado'
 *       403:
 *         $ref: '#/components/responses/SemPermissao'
 *       404:
 *         $ref: '#/components/responses/NaoEncontrado'
 *       429:
 *         $ref: '#/components/responses/DemasiadasTentativas'
 */
router.post(
  "/:id/respostas",
  autenticar,
  exigirPapel("mentor"),
  exigirEmailVerificado,
  limitePorUtilizador({
    windowMs: 60 * 60 * 1000,
    limit: 30,
    mensagem: "Escreveste muitas respostas na última hora. Tenta mais tarde.",
  }),
  criarResposta
);

/**
 * @openapi
 * /api/perguntas/{id}/seguir:
 *   post:
 *     tags: [Perguntas]
 *     summary: Segue a pergunta (para ser avisado das respostas)
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - $ref: '#/components/parameters/IdPergunta'
 *     responses:
 *       200:
 *         description: A seguir
 *         content:
 *           application/json:
 *             schema: { type: object, properties: { seguida: { type: boolean, example: true } } }
 *       401:
 *         $ref: '#/components/responses/NaoAutenticado'
 *       404:
 *         $ref: '#/components/responses/NaoEncontrado'
 *   delete:
 *     tags: [Perguntas]
 *     summary: Deixa de seguir a pergunta
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - $ref: '#/components/parameters/IdPergunta'
 *     responses:
 *       200:
 *         description: Deixou de seguir
 *         content:
 *           application/json:
 *             schema: { type: object, properties: { seguida: { type: boolean, example: false } } }
 *       401:
 *         $ref: '#/components/responses/NaoAutenticado'
 *       404:
 *         $ref: '#/components/responses/NaoEncontrado'
 */
router.post("/:id/seguir", autenticar, exigirEmailVerificado, perguntas.seguirPergunta);
router.delete("/:id/seguir", autenticar, exigirEmailVerificado, perguntas.deixarDeSeguirPergunta);

/**
 * @openapi
 * /api/perguntas/{id}/voto:
 *   post:
 *     tags: [Perguntas]
 *     summary: Vota na pergunta
 *     description: Um voto por utilizador. Não se pode votar no que se escreveu.
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - $ref: '#/components/parameters/IdPergunta'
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
 *     tags: [Perguntas]
 *     summary: Retira o voto da pergunta
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - $ref: '#/components/parameters/IdPergunta'
 *     responses:
 *       200:
 *         $ref: '#/components/responses/VotoRetirado'
 *       401:
 *         $ref: '#/components/responses/NaoAutenticado'
 *       404:
 *         $ref: '#/components/responses/NaoEncontrado'
 */
router.post("/:id/voto", autenticar, exigirEmailVerificado, perguntas.votarPergunta);
router.delete("/:id/voto", autenticar, exigirEmailVerificado, perguntas.retirarVotoPergunta);

/**
 * @openapi
 * /api/perguntas/{id}/denuncias:
 *   post:
 *     tags: [Denúncias]
 *     summary: Denuncia uma pergunta
 *     description: |
 *       Qualquer utilizador com sessão (máx. 20 por hora). Não se pode denunciar o que se
 *       escreveu nem ter duas denúncias pendentes sobre o mesmo conteúdo.
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - $ref: '#/components/parameters/IdPergunta'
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
  criarHandlerDenuncia(Pergunta, "Pergunta", "Pergunta")
);

module.exports = router;
