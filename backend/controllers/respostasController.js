const mongoose = require("mongoose");
const Pergunta = require("../models/Pergunta");
const Resposta = require("../models/Resposta");
const { criarHandlersVoto } = require("./votosController");
const { CAMPOS_AUTOR, respostaPublica } = require("../utils/apresentacao");

// POST /api/perguntas/:id/respostas
// Só mentores com email confirmado e do mesmo curso da pergunta (verificado nas rotas e aqui).
async function criarResposta(req, res) {
  const pergunta = await Pergunta.findOne({ _id: req.params.id, estado: "visivel" })
    .select("curso")
    .populate("curso", "nome")
    .lean();
  if (!pergunta) return res.status(404).json({ erro: "Pergunta não encontrada" });

  const mentor = req.utilizador;
  if (String(mentor.curso) !== String(pergunta.curso._id)) {
    return res
      .status(403)
      .json({ erro: `Só os mentores de ${pergunta.curso.nome} podem responder a esta pergunta` });
  }

  const { texto, complementoDe } = req.body || {};
  if (typeof texto !== "string") {
    return res.status(400).json({ erro: "O texto da resposta é obrigatório" });
  }

  // Um complemento acrescenta informação a uma resposta principal da mesma pergunta.
  if (complementoDe !== undefined && complementoDe !== null) {
    if (!mongoose.isValidObjectId(complementoDe)) {
      return res.status(400).json({ erro: "complementoDe inválido" });
    }
    const original = await Resposta.exists({
      _id: complementoDe,
      pergunta: pergunta._id,
      estado: "visivel",
      complementoDe: null,
    });
    if (!original) {
      return res
        .status(400)
        .json({ erro: "Só se pode complementar uma resposta principal desta pergunta" });
    }
  }

  const resposta = await Resposta.create({
    pergunta: pergunta._id,
    autor: mentor._id,
    texto,
    complementoDe: complementoDe || null,
  });

  // O contador conta só as respostas principais.
  if (!resposta.complementoDe) {
    await Pergunta.updateOne({ _id: pergunta._id }, { $inc: { numRespostas: 1 } });
  }

  await resposta.populate("autor", CAMPOS_AUTOR);
  res.status(201).json(respostaPublica(resposta.toJSON(), { votadas: new Set(), utilizador: mentor }));
}

const { votar: votarResposta, retirarVoto: retirarVotoResposta } = criarHandlersVoto(
  Resposta,
  "Resposta",
  "Resposta"
);

module.exports = { criarResposta, votarResposta, retirarVotoResposta };
