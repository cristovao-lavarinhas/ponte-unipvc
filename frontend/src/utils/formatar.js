export const ESCOLAS = {
  ESA: "Escola Superior Agrária",
  ESCE: "Escola Superior de Ciências Empresariais",
  ESDL: "Escola Superior de Desporto e Lazer",
  ESE: "Escola Superior de Educação",
  ESS: "Escola Superior de Saúde",
  ESTG: "Escola Superior de Tecnologia e Gestão",
};

const relativo = new Intl.RelativeTimeFormat("pt-PT", { numeric: "auto" });
const UNIDADES = [
  ["year", 365 * 24 * 3600],
  ["month", 30 * 24 * 3600],
  ["week", 7 * 24 * 3600],
  ["day", 24 * 3600],
  ["hour", 3600],
  ["minute", 60],
];

// "há 2 dias", "há 5 minutos", "agora mesmo"
export function tempoRelativo(data) {
  const segundos = (new Date(data).getTime() - Date.now()) / 1000;
  for (const [unidade, duracao] of UNIDADES) {
    if (Math.abs(segundos) >= duracao) return relativo.format(Math.round(segundos / duracao), unidade);
  }
  return "agora mesmo";
}

export function iniciais(nome = "") {
  const partes = nome.trim().split(/\s+/).filter(Boolean);
  if (partes.length === 0) return "?";
  const primeira = partes[0][0];
  const ultima = partes.length > 1 ? partes[partes.length - 1][0] : "";
  return (primeira + ultima).toUpperCase();
}

export function plural(n, singular, pluralTexto) {
  return `${n} ${n === 1 ? singular : pluralTexto}`;
}

// Motivos de denúncia (os mesmos valores do backend).
export const MOTIVOS_DENUNCIA = [
  ["spam", "Spam ou publicidade"],
  ["ofensivo", "Linguagem ofensiva"],
  ["dados-pessoais", "Contém dados pessoais (telefone, morada…)"],
  ["informacao-falsa", "Informação falsa"],
  ["outro", "Outro motivo"],
];

export const NOMES_MOTIVOS = Object.fromEntries(MOTIVOS_DENUNCIA);

// Temas das perguntas (os mesmos valores do backend).
export const TEMAS = [
  ["aulas", "Aulas"],
  ["carga-de-trabalho", "Carga de trabalho"],
  ["saidas-profissionais", "Saídas profissionais"],
  ["vida-na-cidade", "Vida na cidade"],
  ["propinas-e-bolsas", "Propinas e bolsas"],
  ["praxe-e-integracao", "Praxe e integração"],
  ["outro", "Outro"],
];

export const NOMES_TEMAS = Object.fromEntries(TEMAS);
