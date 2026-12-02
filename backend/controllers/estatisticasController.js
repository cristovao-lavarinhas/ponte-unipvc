const Pergunta = require("../models/Pergunta");
const Resposta = require("../models/Resposta");
const Utilizador = require("../models/Utilizador");
const { EMAILS_DEMO } = require("../utils/constantes");

// Perguntas esclarecidas e tempo médio, em minutos, entre a pergunta e a primeira resposta.
// Só conta perguntas e respostas visíveis de contas reais; os complementos não contam.
async function respostasReais(idsDemo) {
  const [resultado] = await Resposta.aggregate([
    { $match: { estado: "visivel", complementoDe: null, autor: { $nin: idsDemo } } },
    { $group: { _id: "$pergunta", primeiraResposta: { $min: "$createdAt" } } },
    { $lookup: { from: "perguntas", localField: "_id", foreignField: "_id", as: "pergunta" } },
    { $unwind: "$pergunta" },
    { $match: { "pergunta.estado": "visivel", "pergunta.autor": { $nin: idsDemo } } },
    {
      $project: {
        minutos: { $divide: [{ $subtract: ["$primeiraResposta", "$pergunta.createdAt"] }, 60000] },
      },
    },
    {
      $group: {
        _id: null,
        esclarecidas: { $sum: 1 },
        // $avg ignora os null (datas incoerentes).
        media: { $avg: { $cond: [{ $gte: ["$minutos", 0] }, "$minutos", null] } },
      },
    },
  ]);
  return {
    esclarecidas: resultado?.esclarecidas ?? 0,
    tempoMedio: resultado?.media == null ? null : Math.round(resultado.media),
  };
}

// GET /api/estatisticas — números da comunidade para a página inicial.
// Só atividade real: as contas do seed de demonstração e o que escreveram ficam de fora.
async function estatisticas(req, res) {
  const idsDemo = await Utilizador.find({ email: EMAILS_DEMO }).distinct("_id");

  const [mentores, perguntas, { esclarecidas, tempoMedio }] = await Promise.all([
    Utilizador.countDocuments({ papel: "mentor", emailVerificado: true, _id: { $nin: idsDemo } }),
    Pergunta.countDocuments({ estado: "visivel", autor: { $nin: idsDemo } }),
    respostasReais(idsDemo),
  ]);

  res.json({
    mentoresVerificados: mentores,
    perguntas,
    perguntasEsclarecidas: esclarecidas,
    tempoMedioRespostaMinutos: tempoMedio,
  });
}

module.exports = { estatisticas };
