// Cria os avisos (guardados na base de dados) e envia-os em tempo real a quem estiver ligado.
const Notificacao = require("../models/Notificacao");
const Utilizador = require("../models/Utilizador");
const eventos = require("../tempo-real/eventos");

const id = (valor) => String(valor?._id ?? valor);

// Formato usado pela API (GET /api/notificacoes) e pelo evento "notificacao".
function notificacaoPublica(n, { pergunta, curso }) {
  return {
    _id: n._id,
    tipo: n.tipo,
    lida: n.lida,
    criadaEm: n.createdAt,
    autor: n.autorNome ? { nome: n.autorNome } : null,
    pergunta: { _id: id(pergunta), titulo: pergunta.titulo },
    curso: curso ? { nome: curso.nome, slug: curso.slug } : null,
    ...(n.resposta ? { resposta: { _id: n.resposta } } : {}),
  };
}

async function criarEEnviar(destinatarios, dados, contexto) {
  if (destinatarios.length === 0) return;
  const criadas = await Notificacao.insertMany(destinatarios.map((destinatario) => ({ destinatario, ...dados })));
  for (const n of criadas) {
    eventos.notificar(n.destinatario, notificacaoPublica(n, contexto));
  }
}

// Nova resposta ou complemento: avisa quem segue a pergunta, exceto quem respondeu.
async function novaResposta({ resposta, pergunta, autorId }) {
  const destinatarios = (pergunta.seguidores || []).map(id).filter((s) => s !== id(autorId));
  await criarEEnviar(
    destinatarios,
    {
      tipo: resposta.complementoDe ? "complemento" : "nova-resposta",
      pergunta: pergunta._id,
      resposta: resposta._id,
      autorNome: resposta.autor?.nome,
    },
    { pergunta, curso: pergunta.curso }
  );
}

// Nova pergunta: avisa os mentores verificados do curso, exceto quem perguntou.
async function novaPergunta({ pergunta, curso, autorId }) {
  const mentores = await Utilizador.find({
    papel: "mentor",
    emailVerificado: true,
    curso: curso._id,
    _id: { $ne: autorId },
  })
    .select("_id")
    .lean();
  await criarEEnviar(
    mentores.map((m) => m._id),
    { tipo: "nova-pergunta", pergunta: pergunta._id, autorNome: pergunta.autor?.nome },
    { pergunta, curso }
  );
}

// Os avisos nunca devem impedir a pergunta ou a resposta de ser publicada.
function semFalhar(fn) {
  return (...args) =>
    fn(...args).catch((err) => console.error("[notificações] Não foi possível criar o aviso:", err.message));
}

module.exports = {
  novaResposta: semFalhar(novaResposta),
  novaPergunta: semFalhar(novaPergunta),
  notificacaoPublica,
};
