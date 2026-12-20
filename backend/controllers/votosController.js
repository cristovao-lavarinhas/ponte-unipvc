const Voto = require("../models/Voto");
const eventos = require("../tempo-real/eventos");

// Campos necessários para saber a que salas enviar a atualização.
const PROJECAO_VOTOS = { votos: 1, curso: 1, pergunta: 1 };

// IDs (em texto) dos conteúdos, de entre `ids`, em que o utilizador já votou.
async function idsVotados(utilizador, ids) {
  if (!utilizador || ids.length === 0) return new Set();
  const votos = await Voto.find({ utilizador: utilizador._id, alvo: { $in: ids } })
    .select("alvo")
    .lean();
  return new Set(votos.map((v) => String(v.alvo)));
}

// Cria os handlers de votar / retirar voto para Pergunta ou Resposta.
function criarHandlersVoto(Modelo, tipoAlvo, nomeAlvo) {
  async function votar(req, res) {
    const alvo = await Modelo.findOne({ _id: req.params.id, estado: "visivel" })
      .select("autor")
      .lean();
    if (!alvo) return res.status(404).json({ erro: `${nomeAlvo} não encontrada` });

    if (String(alvo.autor) === String(req.utilizador._id)) {
      return res.status(403).json({ erro: "Não podes votar no que escreveste" });
    }

    try {
      await Voto.create({ utilizador: req.utilizador._id, tipoAlvo, alvo: alvo._id });
    } catch (err) {
      if (err.code === 11000) return res.status(409).json({ erro: "Já votaste" });
      throw err;
    }

    const atualizado = await Modelo.findByIdAndUpdate(
      alvo._id,
      { $inc: { votos: 1 } },
      { returnDocument: "after", projection: PROJECAO_VOTOS }
    ).lean();

    eventos.votosAtualizados(tipoAlvo, atualizado);
    res.status(201).json({ votos: atualizado.votos, votada: true });
  }

  async function retirarVoto(req, res) {
    const { deletedCount } = await Voto.deleteOne({
      utilizador: req.utilizador._id,
      tipoAlvo,
      alvo: req.params.id,
    });
    if (deletedCount === 0) return res.status(404).json({ erro: "Não tinhas votado" });

    const atualizado = await Modelo.findOneAndUpdate(
      { _id: req.params.id, votos: { $gt: 0 } },
      { $inc: { votos: -1 } },
      { returnDocument: "after", projection: PROJECAO_VOTOS }
    ).lean();

    if (atualizado) eventos.votosAtualizados(tipoAlvo, atualizado);
    res.json({ votos: atualizado ? atualizado.votos : 0, votada: false });
  }

  return { votar, retirarVoto };
}

module.exports = { idsVotados, criarHandlersVoto };
