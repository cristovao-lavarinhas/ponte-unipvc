const express = require("express");
const { estatisticas } = require("../controllers/estatisticasController");

const router = express.Router();

/**
 * @openapi
 * /api/estatisticas:
 *   get:
 *     tags: [Cursos]
 *     summary: Números da comunidade
 *     description: |
 *       Pública. Mentores com email confirmado, perguntas visíveis, perguntas com pelo menos
 *       uma resposta e tempo médio até à primeira resposta (sem contar complementos).
 *       Só conta atividade real: as contas do seed de demonstração e os seus conteúdos ficam de fora.
 *     security: []
 *     responses:
 *       200:
 *         description: Estatísticas atuais
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/EstatisticasGerais'
 */
router.get("/", estatisticas);

module.exports = router;
