// Escolas do IPVC (sigla → nome).
const ESCOLAS = {
  ESA: "Escola Superior Agrária",
  ESCE: "Escola Superior de Ciências Empresariais",
  ESDL: "Escola Superior de Desporto e Lazer",
  ESE: "Escola Superior de Educação",
  ESS: "Escola Superior de Saúde",
  ESTG: "Escola Superior de Tecnologia e Gestão",
};

const SIGLAS_ESCOLAS = Object.keys(ESCOLAS);

const PAPEIS = ["candidato", "mentor", "moderador"];

// Conteúdo que pode ser votado ou denunciado.
const TIPOS_ALVO = ["Pergunta", "Resposta"];

const ESTADOS_CONTEUDO = ["visivel", "oculta"];

const MOTIVOS_DENUNCIA = ["spam", "ofensivo", "dados-pessoais", "informacao-falsa", "outro"];

// Temas das perguntas (filtros na página do curso). "outro" é o valor por omissão.
const TEMAS = [
  "aulas",
  "carga-de-trabalho",
  "saidas-profissionais",
  "vida-na-cidade",
  "propinas-e-bolsas",
  "praxe-e-integracao",
  "outro",
];

// Email institucional exigido aos mentores (@ipvc.pt ou @alunos.ipvc.pt).
const DOMINIO_INSTITUCIONAL = /@(alunos\.)?ipvc\.pt$/i;

// Contas criadas pelo seed de demonstração (npm run seed:demo). Ficam de fora das estatísticas.
const EMAILS_DEMO = /(@demo\.ponte$)|(^demo\..+@ipvc\.pt$)/;

module.exports = {
  ESCOLAS,
  SIGLAS_ESCOLAS,
  PAPEIS,
  TIPOS_ALVO,
  ESTADOS_CONTEUDO,
  MOTIVOS_DENUNCIA,
  TEMAS,
  DOMINIO_INSTITUCIONAL,
  EMAILS_DEMO,
};
