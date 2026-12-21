const Pergunta = require("../models/Pergunta");
const Resposta = require("../models/Resposta");

// Curso a que pertence uma pergunta ou resposta (as respostas herdam o da pergunta).
// Aceita o documento (com curso ou pergunta) ou só o id. Devolve null se não existir.
async function cursoDoConteudo(tipoAlvo, docOuId) {
  if (tipoAlvo === "Pergunta") {
    if (docOuId?.curso) return docOuId.curso;
    const p = await Pergunta.findById(docOuId?._id ?? docOuId).select("curso").lean();
    return p?.curso ?? null;
  }
  let perguntaId = docOuId?.pergunta;
  if (!perguntaId) {
    const r = await Resposta.findById(docOuId?._id ?? docOuId).select("pergunta").lean();
    perguntaId = r?.pergunta;
  }
  if (!perguntaId) return null;
  const p = await Pergunta.findById(perguntaId).select("curso").lean();
  return p?.curso ?? null;
}

// Dos ids dados, os que pertencem ao curso (para filtrar a fila de um moderador de curso).
async function idsDoCurso(tipoAlvo, ids, cursoId) {
  if (ids.length === 0) return new Set();
  if (tipoAlvo === "Pergunta") {
    const docs = await Pergunta.find({ _id: { $in: ids }, curso: cursoId }).select("_id").lean();
    return new Set(docs.map((d) => String(d._id)));
  }
  const respostas = await Resposta.find({ _id: { $in: ids } }).select("pergunta").lean();
  const perguntasDoCurso = new Set(
    (
      await Pergunta.find({ _id: { $in: respostas.map((r) => r.pergunta) }, curso: cursoId })
        .select("_id")
        .lean()
    ).map((p) => String(p._id))
  );
  return new Set(respostas.filter((r) => perguntasDoCurso.has(String(r.pergunta))).map((r) => String(r._id)));
}

module.exports = { cursoDoConteudo, idsDoCurso };
