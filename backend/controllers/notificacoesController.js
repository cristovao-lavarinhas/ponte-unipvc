const mongoose = require("mongoose");
const Notificacao = require("../models/Notificacao");
const { notificacaoPublica } = require("../utils/notificacoes");

const LIMITE = 30;

// GET /api/notificacoes — os avisos mais recentes e o número de não lidos.
async function listar(req, res) {
  const destinatario = req.utilizador._id;
  const [lista, naoLidas] = await Promise.all([
    Notificacao.find({ destinatario })
      .sort({ createdAt: -1 })
      .limit(LIMITE)
      .populate({ path: "pergunta", select: "titulo estado curso", populate: { path: "curso", select: "nome slug" } })
      .lean(),
    Notificacao.countDocuments({ destinatario, lida: false }),
  ]);

  // Avisos sobre perguntas ocultadas pela moderação não se mostram.
  const visiveis = lista.filter((n) => n.pergunta && n.pergunta.estado === "visivel");

  res.json({
    notificacoes: visiveis.map((n) => notificacaoPublica(n, { pergunta: n.pergunta, curso: n.pergunta.curso })),
    naoLidas,
  });
}

// POST /api/notificacoes/:id/lida
async function marcarLida(req, res) {
  if (!mongoose.isValidObjectId(req.params.id)) {
    return res.status(400).json({ erro: "Identificador inválido" });
  }
  const n = await Notificacao.findOneAndUpdate(
    { _id: req.params.id, destinatario: req.utilizador._id },
    { $set: { lida: true } },
    { returnDocument: "after" }
  ).lean();
  if (!n) return res.status(404).json({ erro: "Notificação não encontrada" });
  const naoLidas = await Notificacao.countDocuments({ destinatario: req.utilizador._id, lida: false });
  res.json({ _id: n._id, lida: true, naoLidas });
}

// POST /api/notificacoes/lidas — marca todas como lidas.
async function marcarTodasLidas(req, res) {
  const { modifiedCount } = await Notificacao.updateMany(
    { destinatario: req.utilizador._id, lida: false },
    { $set: { lida: true } }
  );
  res.json({ marcadas: modifiedCount, naoLidas: 0 });
}

module.exports = { listar, marcarLida, marcarTodasLidas };
