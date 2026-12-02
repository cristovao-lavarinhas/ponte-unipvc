// Pesquisa por palavras que ignora maiúsculas e acentos e aceita plurais e palavras
// incompletas ("programacao" encontra "programação"; "computadores" encontra "computador").

// Palavras demasiado comuns para ajudar a encontrar alguma coisa.
const PALAVRAS_IGNORADAS = new Set([
  "a", "o", "as", "os", "e", "de", "da", "do", "das", "dos", "em", "na", "no", "nas", "nos",
  "um", "uma", "uns", "umas", "que", "com", "para", "por", "se", "ao", "aos", "como", "qual",
  "quais", "ou", "mais", "muito", "ha", "sao", "eu", "me", "meu", "minha",
]);

// Cada letra base aceita também as variantes acentuadas.
const VARIANTES = {
  a: "aáàâã",
  e: "eéèê",
  i: "iíì",
  o: "oóòôõ",
  u: "uúùü",
  c: "cç",
};

const MAX_TERMOS = 6;

function semAcentos(texto) {
  return texto.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
}

// Reduz plurais simples à forma do singular ("aulas" → "aula", "professores" → "professor").
function singular(palavra) {
  if (palavra.length > 4 && /[rzl]es$/.test(palavra)) return palavra.slice(0, -2);
  if (palavra.length > 3 && palavra.endsWith("s")) return palavra.slice(0, -1);
  return palavra;
}

function expressaoDaPalavra(palavra) {
  const padrao = [...palavra]
    .map((letra) => (VARIANTES[letra] ? `[${VARIANTES[letra]}]` : letra.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")))
    .join("");
  return new RegExp(padrao, "i");
}

// Devolve as expressões a procurar (todas têm de aparecer), ou [] se não houver palavras úteis.
function termosPesquisa(texto) {
  const palavras = semAcentos(texto)
    .split(/[^a-z0-9]+/)
    .filter((p) => p.length >= 2 && !PALAVRAS_IGNORADAS.has(p))
    .map(singular);
  return [...new Set(palavras)].slice(0, MAX_TERMOS).map(expressaoDaPalavra);
}

// Filtro do mongoose: cada termo tem de aparecer no título ou no texto.
function filtroPesquisa(texto, campos = ["titulo", "texto"]) {
  const termos = termosPesquisa(texto);
  if (termos.length === 0) return null;
  return { $and: termos.map((re) => ({ $or: campos.map((campo) => ({ [campo]: re })) })) };
}

module.exports = { filtroPesquisa, termosPesquisa };
