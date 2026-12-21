const express = require("express");
const { listarCursos, obterCurso } = require("../controllers/cursosController");
const { listarPerguntasDoCurso, criarPergunta } = require("../controllers/perguntasController");
const moderadores = require("../controllers/moderadoresController");
const { autenticar, autenticacaoOpcional, exigirEmailVerificado } = require("../middleware/autenticacao");
const { limitePorUtilizador } = require("../middleware/limites");

const router = express.Router();

/**
 * @openapi
 * /api/cursos:
 *   get:
 *     tags: [Cursos]
 *     summary: Lista os cursos ativos
 *     description: |
 *       Devolve os cursos ordenados por nome, com o número de perguntas e de mentores.
 *       Pode ser filtrado por escola.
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
 *                 allOf:
 *                   - $ref: '#/components/schemas/Curso'
 *                   - type: object
 *                     properties:
 *                       estatisticas:
 *                         $ref: '#/components/schemas/Estatisticas'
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

/**
 * @openapi
 * /api/cursos/{slug}/perguntas:
 *   get:
 *     tags: [Perguntas]
 *     summary: Lista as perguntas de um curso
 *     description: |
 *       Pública. Com sessão iniciada, cada pergunta indica também se o utilizador
 *       já votou (`votada`) e se a segue (`seguida`).
 *     security:
 *       - {}
 *       - bearerAuth: []
 *     parameters:
 *       - $ref: '#/components/parameters/SlugCurso'
 *       - in: query
 *         name: ordem
 *         schema: { type: string, enum: [votos, recentes], default: votos }
 *       - in: query
 *         name: semResposta
 *         description: Só perguntas ainda sem resposta (útil para mentores)
 *         schema: { type: boolean, default: false }
 *       - in: query
 *         name: tema
 *         description: Só perguntas deste tema
 *         schema:
 *           $ref: '#/components/schemas/Tema'
 *       - in: query
 *         name: q
 *         description: |
 *           Pesquisa por palavras no título e no texto (até 100 caracteres).
 *           Todas as palavras têm de aparecer. Ignora maiúsculas e acentos e aceita
 *           plurais e palavras incompletas.
 *         schema: { type: string, example: "computador" }
 *       - in: query
 *         name: pagina
 *         schema: { type: integer, minimum: 1, default: 1 }
 *       - in: query
 *         name: limite
 *         schema: { type: integer, minimum: 1, maximum: 50, default: 20 }
 *     responses:
 *       200:
 *         description: Página de perguntas
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ListaPerguntas'
 *       400:
 *         $ref: '#/components/responses/DadosInvalidos'
 *       401:
 *         $ref: '#/components/responses/NaoAutenticado'
 *       404:
 *         $ref: '#/components/responses/NaoEncontrado'
 *   post:
 *     tags: [Perguntas]
 *     summary: Faz uma pergunta sobre o curso
 *     description: Qualquer utilizador com sessão. Quem pergunta passa a seguir a pergunta.
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - $ref: '#/components/parameters/SlugCurso'
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             $ref: '#/components/schemas/PerguntaPedido'
 *     responses:
 *       201:
 *         description: Pergunta criada
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Pergunta'
 *       400:
 *         $ref: '#/components/responses/DadosInvalidos'
 *       401:
 *         $ref: '#/components/responses/NaoAutenticado'
 *       404:
 *         $ref: '#/components/responses/NaoEncontrado'
 *       429:
 *         $ref: '#/components/responses/DemasiadasTentativas'
 */
router.get("/:slug/perguntas", autenticacaoOpcional, listarPerguntasDoCurso);
router.post(
  "/:slug/perguntas",
  autenticar,
  exigirEmailVerificado,
  limitePorUtilizador({
    windowMs: 60 * 60 * 1000,
    limit: 10,
    mensagem: "Fizeste muitas perguntas na última hora. Tenta mais tarde.",
  }),
  criarPergunta
);

// Inscrição como moderador: 10 pedidos por utilizador em 15 minutos.
const limiteModeradores = limitePorUtilizador({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  mensagem: "Demasiados pedidos. Tenta novamente daqui a alguns minutos.",
});

/**
 * @openapi
 * /api/cursos/{slug}/moderadores:
 *   get:
 *     tags: [Moderação]
 *     summary: Vagas de moderador do curso
 *     description: Número de moderadores inscritos e lugares livres. Não revela quem são.
 *     parameters:
 *       - in: path
 *         name: slug
 *         required: true
 *         schema: { type: string, example: engenharia-informatica }
 *     responses:
 *       200:
 *         description: Vagas
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/VagasModerador'
 *       404:
 *         $ref: '#/components/responses/NaoEncontrado'
 *   post:
 *     tags: [Moderação]
 *     summary: Inscreve o utilizador atual como moderador do curso
 *     description: |
 *       Aprovação automática para alunos com o email @alunos.ipvc.pt confirmado. O moderador
 *       só vê e decide denúncias sobre conteúdos deste curso. Um mentor só se pode inscrever no seu curso. Cada conta modera no máximo
 *       um curso e cada curso tem no máximo `MAX_MODERADORES_POR_CURSO` moderadores (10 por omissão).
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: slug
 *         required: true
 *         schema: { type: string, example: engenharia-informatica }
 *     responses:
 *       201:
 *         description: Inscrito
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/VagasModerador'
 *       401:
 *         $ref: '#/components/responses/NaoAutenticado'
 *       403:
 *         description: Sem email @alunos.ipvc.pt confirmado, ou mentor de outro curso
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Erro'
 *       404:
 *         $ref: '#/components/responses/NaoEncontrado'
 *       409:
 *         description: Curso cheio, ou a conta já é moderadora
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Erro'
 *       429:
 *         $ref: '#/components/responses/DemasiadasTentativas'
 */
router.get("/:slug/moderadores", moderadores.vagas);
router.post("/:slug/moderadores", autenticar, limiteModeradores, moderadores.inscrever);

/**
 * @openapi
 * /api/cursos/{slug}/moderadores/eu:
 *   delete:
 *     tags: [Moderação]
 *     summary: Deixa de ser moderador do curso e liberta o lugar
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: slug
 *         required: true
 *         schema: { type: string, example: engenharia-informatica }
 *     responses:
 *       200:
 *         description: Inscrição removida
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/VagasModerador'
 *       401:
 *         $ref: '#/components/responses/NaoAutenticado'
 *       404:
 *         description: Curso inexistente ou o utilizador não modera este curso
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Erro'
 */
router.delete("/:slug/moderadores/eu", autenticar, limiteModeradores, moderadores.sair);

module.exports = router;
