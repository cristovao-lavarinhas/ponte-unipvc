// Eventos em tempo real emitidos pela API. Os controladores chamam estas funções
// depois de gravar na base de dados; se o Socket.IO não estiver ativo (scripts), não fazem nada.
// Lista completa dos eventos em docs/tempo-real.md.

let io = null;

function definirIo(instancia) {
  io = instancia;
}

const salas = {
  curso: (cursoId) => `curso:${cursoId}`,
  pergunta: (perguntaId) => `pergunta:${perguntaId}`,
  utilizador: (utilizadorId) => `utilizador:${utilizadorId}`,
  mentores: (cursoId) => `mentores:${cursoId}`,
  moderacao: "moderacao",
};

function emitir(destinos, evento, dados, { exceto } = {}) {
  if (!io || destinos.length === 0) return;
  let alvo = io.to(destinos);
  if (exceto) alvo = alvo.except(exceto);
  alvo.emit(evento, dados);
}

const id = (valor) => String(valor?._id ?? valor);

// Nova pergunta: aparece na página do curso e avisa os mentores do curso.
function perguntaCriada({ pergunta, curso, autorId }) {
  emitir([salas.curso(id(curso))], "pergunta:nova", pergunta);
  emitir(
    [salas.mentores(id(curso))],
    "notificacao",
    {
      tipo: "nova-pergunta",
      pergunta: { _id: pergunta._id, titulo: pergunta.titulo },
      curso: { nome: curso.nome, slug: curso.slug },
      criadaEm: new Date(),
    },
    { exceto: salas.utilizador(id(autorId)) }
  );
}

// Nova resposta ou complemento: aparece na página da pergunta, atualiza o contador
// na página do curso e avisa quem segue a pergunta (exceto o próprio autor).
function respostaCriada({ resposta, pergunta, numRespostas, autorId }) {
  emitir([salas.pergunta(id(pergunta))], "resposta:nova", resposta);

  if (!resposta.complementoDe && numRespostas !== undefined) {
    emitir([salas.curso(id(pergunta.curso)), salas.pergunta(id(pergunta))], "pergunta:atualizada", {
      _id: pergunta._id,
      numRespostas,
    });
  }

  const seguidores = (pergunta.seguidores || [])
    .map(String)
    .filter((s) => s !== id(autorId))
    .map(salas.utilizador);
  emitir(seguidores, "notificacao", {
    tipo: "nova-resposta",
    complemento: Boolean(resposta.complementoDe),
    pergunta: { _id: pergunta._id, titulo: pergunta.titulo },
    curso: { nome: pergunta.curso.nome, slug: pergunta.curso.slug },
    resposta: { _id: resposta._id },
    autor: { nome: resposta.autor?.nome },
    criadaEm: new Date(),
  });
}

// Voto dado ou retirado.
function votosAtualizados(tipoAlvo, doc) {
  if (tipoAlvo === "Pergunta") {
    emitir([salas.curso(id(doc.curso)), salas.pergunta(id(doc))], "pergunta:atualizada", {
      _id: doc._id,
      votos: doc.votos,
    });
  } else {
    emitir([salas.pergunta(id(doc.pergunta))], "resposta:atualizada", {
      _id: doc._id,
      votos: doc.votos,
    });
  }
}

// Contador de respostas alterado pela moderação (resposta principal ocultada ou reposta).
function numRespostasAtualizado(pergunta) {
  if (!pergunta) return;
  emitir([salas.curso(id(pergunta.curso)), salas.pergunta(id(pergunta))], "pergunta:atualizada", {
    _id: pergunta._id,
    numRespostas: pergunta.numRespostas,
  });
}

// Conteúdo ocultado por um moderador: desaparece para quem o está a ver.
function conteudoOcultado(tipoAlvo, doc) {
  if (tipoAlvo === "Pergunta") {
    emitir([salas.curso(id(doc.curso)), salas.pergunta(id(doc))], "pergunta:removida", {
      _id: doc._id,
    });
  } else {
    emitir([salas.pergunta(id(doc.pergunta))], "resposta:removida", { _id: doc._id });
  }
}

// Conteúdo reposto por um moderador: o cliente volta a pedir os dados à API.
function conteudoReposto(tipoAlvo, doc) {
  const destinos =
    tipoAlvo === "Pergunta" ? [salas.curso(id(doc.curso))] : [salas.pergunta(id(doc.pergunta))];
  emitir(destinos, "conteudo:reposto", {
    tipoAlvo,
    _id: doc._id,
    ...(tipoAlvo === "Resposta" ? { pergunta: doc.pergunta } : {}),
  });
}

// Fila de moderação ao vivo.
function denunciaCriada({ tipoAlvo, alvo, motivo }) {
  emitir([salas.moderacao], "moderacao:nova-denuncia", { tipoAlvo, alvo, motivo, criadaEm: new Date() });
}

function moderacaoResolvida({ tipoAlvo, alvo, decisao, estado, denunciasResolvidas }) {
  emitir([salas.moderacao], "moderacao:resolvida", {
    tipoAlvo,
    alvo,
    decisao,
    estado,
    denunciasResolvidas,
  });
}

module.exports = {
  definirIo,
  salas,
  perguntaCriada,
  respostaCriada,
  votosAtualizados,
  numRespostasAtualizado,
  conteudoOcultado,
  conteudoReposto,
  denunciaCriada,
  moderacaoResolvida,
};
