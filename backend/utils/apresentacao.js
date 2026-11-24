// Funções que preparam documentos para a resposta da API.

// Campos do autor a carregar com populate.
const CAMPOS_AUTOR = "nome papel anoCurricular";

// Muitos candidatos são menores: deles só se mostra o primeiro nome.
function autorPublico(autor) {
  if (!autor) return null;
  const publico = { _id: autor._id, papel: autor.papel };
  publico.nome = autor.papel === "candidato" ? String(autor.nome).split(/\s+/)[0] : autor.nome;
  if (autor.papel === "mentor" && autor.anoCurricular) publico.anoCurricular = autor.anoCurricular;
  return publico;
}

// Pergunta sem dados internos (lista de seguidores, estado).
function perguntaPublica(p, { votadas, utilizador } = {}) {
  const { seguidores, estado, ocultadaPor, ocultadaEm, ...resto } = p;
  const resultado = { ...resto, autor: autorPublico(p.autor) };
  if (utilizador) {
    resultado.votada = votadas.has(String(p._id));
    if (seguidores) {
      resultado.seguida = seguidores.some((id) => String(id) === String(utilizador._id));
    }
  }
  return resultado;
}

function respostaPublica(r, { votadas, utilizador } = {}) {
  const { estado, ocultadaPor, ocultadaEm, ...resto } = r;
  const resultado = { ...resto, autor: autorPublico(r.autor) };
  if (utilizador) resultado.votada = votadas.has(String(r._id));
  return resultado;
}

module.exports = { CAMPOS_AUTOR, autorPublico, perguntaPublica, respostaPublica };
