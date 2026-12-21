const Denuncia = require("../models/Denuncia");
const eventos = require("../tempo-real/eventos");
const { cursoDoConteudo } = require("../utils/cursoDoConteudo");

// Cria o handler "denunciar" para Pergunta ou Resposta.
// POST /api/perguntas/:id/denuncias e POST /api/respostas/:id/denuncias
function criarHandlerDenuncia(Modelo, tipoAlvo, nomeAlvo) {
  return async function denunciar(req, res) {
    const alvo = await Modelo.findOne({ _id: req.params.id, estado: "visivel" })
      .select("autor curso pergunta")
      .lean();
    if (!alvo) return res.status(404).json({ erro: `${nomeAlvo} não encontrada` });

    if (String(alvo.autor) === String(req.utilizador._id)) {
      return res.status(403).json({ erro: "Não podes denunciar o que escreveste" });
    }

    const { motivo, descricao } = req.body || {};
    if (typeof motivo !== "string" || (descricao !== undefined && typeof descricao !== "string")) {
      return res.status(400).json({ erro: "Indica o motivo da denúncia" });
    }

    try {
      const denuncia = await Denuncia.create({
        autor: req.utilizador._id,
        tipoAlvo,
        alvo: alvo._id,
        motivo,
        descricao,
      });
      eventos.denunciaCriada({
        tipoAlvo,
        alvo: alvo._id,
        motivo: denuncia.motivo,
        curso: await cursoDoConteudo(tipoAlvo, alvo),
      });
      res.status(201).json({
        _id: denuncia._id,
        tipoAlvo,
        alvo: alvo._id,
        motivo: denuncia.motivo,
        estado: denuncia.estado,
        mensagem: "Obrigado. A denúncia vai ser analisada por um moderador.",
      });
    } catch (err) {
      if (err.code === 11000) {
        return res.status(409).json({ erro: "Já denunciaste este conteúdo" });
      }
      throw err;
    }
  };
}

module.exports = { criarHandlerDenuncia };
