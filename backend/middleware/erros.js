// Rota inexistente
function naoEncontrado(req, res) {
  res.status(404).json({ erro: `Rota não encontrada: ${req.method} ${req.originalUrl}` });
}

// Erros lançados nas rotas (o Express 5 encaminha também os das funções async).
// eslint-disable-next-line no-unused-vars
function tratarErros(err, req, res, next) {
  if (err.name === "CastError") {
    return res.status(400).json({ erro: `Valor inválido para ${err.path}: ${err.value}` });
  }

  if (err.name === "ValidationError") {
    const detalhes = Object.values(err.errors).map((e) => e.message);
    return res.status(400).json({ erro: "Dados inválidos", detalhes });
  }

  if (err.code === 11000) {
    const campo = Object.keys(err.keyValue || {})[0] || "campo";
    return res.status(409).json({ erro: `Já existe um registo com esse ${campo}` });
  }

  if (err.type === "entity.parse.failed") {
    return res.status(400).json({ erro: "JSON inválido no corpo do pedido" });
  }

  console.error(err);
  res.status(500).json({ erro: "Erro interno do servidor" });
}

module.exports = { naoEncontrado, tratarErros };
