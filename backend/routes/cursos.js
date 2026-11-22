const express = require("express");
const { listarCursos, obterCurso } = require("../controllers/cursosController");

const router = express.Router();

/**
 * @openapi
 * /api/cursos:
 *   get:
 *     tags: [Cursos]
 *     summary: Lista os cursos ativos
 *     description: Devolve os cursos ordenados por nome. Pode ser filtrado por escola.
 *     parameters:
 *       - in: query
 *         name: escola
 *         required: false
 *         description: Sigla da escola do IPVC
 *         schema:
 *           $ref: '#/components/schemas/Escola'
 *     responses:
 *       200:
 *         description: Lista de cursos
 *         content:
 *           application/json:
 *             schema:
 *               type: array
 *               items:
 *                 $ref: '#/components/schemas/Curso'
 *       400:
 *         description: Escola inválida
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Erro'
 */
router.get("/", listarCursos);

/**
 * @openapi
 * /api/cursos/{slug}:
 *   get:
 *     tags: [Cursos]
 *     summary: Obtém um curso
 *     description: Devolve o curso e o número de perguntas visíveis e de mentores verificados.
 *     parameters:
 *       - in: path
 *         name: slug
 *         required: true
 *         description: Identificador do curso no URL
 *         schema:
 *           type: string
 *           example: engenharia-informatica
 *     responses:
 *       200:
 *         description: Curso encontrado
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/CursoDetalhe'
 *       404:
 *         description: Curso não encontrado
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Erro'
 */
router.get("/:slug", obterCurso);

module.exports = router;
