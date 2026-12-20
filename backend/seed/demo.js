// Dados de demonstração FICTÍCIOS para desenvolvimento e apresentações.
// Cria contas, perguntas, respostas e votos de exemplo. Pode correr-se várias vezes:
// apaga primeiro os dados de demonstração anteriores (e só esses).
//
//   npm run seed:demo           cria os dados
//   npm run seed:demo -- --apagar   só apaga
//
// Todas as contas têm a password "demo1234". As pessoas e os conteúdos são inventados;
// as respostas são opiniões genéricas e não descrevem os cursos reais.
require("dotenv").config({ quiet: true });

const mongoose = require("mongoose");
const ligarBaseDados = require("../config/db");
const Curso = require("../models/Curso");
const Utilizador = require("../models/Utilizador");
const Pergunta = require("../models/Pergunta");
const Resposta = require("../models/Resposta");
const Voto = require("../models/Voto");
const Denuncia = require("../models/Denuncia");

const { EMAILS_DEMO } = require("../utils/constantes");

const PASSWORD = "demo1234";

const UTILIZADORES = [
  { chave: "ana", nome: "Ana Ribeiro", email: "ana@demo.ponte" },
  { chave: "bruno", nome: "Bruno Matos", email: "bruno@demo.ponte" },
  { chave: "carla", nome: "Carla Sousa", email: "carla@demo.ponte" },
  { chave: "rui", nome: "Rui Fernandes", email: "demo.rui@ipvc.pt", papel: "mentor", curso: "engenharia-informatica", anoCurricular: 3 },
  { chave: "marta", nome: "Marta Costa", email: "demo.marta@ipvc.pt", papel: "mentor", curso: "engenharia-informatica", anoCurricular: 2 },
  { chave: "ines", nome: "Inês Lopes", email: "demo.ines@ipvc.pt", papel: "mentor", curso: "enfermagem", anoCurricular: 3 },
  { chave: "moderador", nome: "Moderador Demo", email: "moderador@demo.ponte", papel: "moderador" },
];

const dias = (n) => new Date(Date.now() - n * 24 * 60 * 60 * 1000);

// [curso, autor, título, texto, há quantos dias, respostas, votos]
const PERGUNTAS = [
  {
    curso: "engenharia-informatica",
    autor: "ana",
    titulo: "Venho de Humanidades. Consigo acompanhar as cadeiras de programação?",
    tema: "aulas",
    texto: "Nunca programei e tenho receio de ficar para trás logo no primeiro semestre. Alguém esteve na mesma situação?",
    dias: 6,
    votos: ["bruno", "carla"],
    respostas: [
      {
        autor: "rui",
        texto: "Na minha turma havia várias pessoas sem experiência e acabaram bem. O que fez diferença foi praticar um pouco todas as semanas desde o início e não deixar acumular dúvidas.",
        dias: 5,
        votos: ["ana", "bruno"],
        complementos: [
          {
            autor: "marta",
            texto: "Concordo. Acrescento: pede ajuda cedo, tanto aos docentes como aos colegas. Ninguém leva a mal perguntas de quem está a começar.",
            dias: 4,
            votos: ["ana"],
          },
        ],
      },
    ],
  },
  {
    curso: "engenharia-informatica",
    autor: "bruno",
    titulo: "Dá para trabalhar em part-time durante o curso?",
    tema: "carga-de-trabalho",
    texto: "Preciso de ter um rendimento durante a licenciatura. É realista conciliar?",
    dias: 3,
    votos: ["ana"],
    respostas: [
      {
        autor: "marta",
        texto: "Conheço colegas que o fazem. Depende muito do horário de cada semestre e de quantas horas trabalhas. Aos fins de semana costuma ser mais fácil de gerir.",
        dias: 2,
        votos: ["bruno"],
      },
    ],
  },
  {
    curso: "engenharia-informatica",
    autor: "carla",
    titulo: "Vale a pena comprar um portátil novo antes de entrar?",
    tema: "aulas",
    texto: "O meu computador já tem alguns anos. Devo trocar já ou esperar para ver o que é preciso?",
    dias: 2,
    votos: [],
    respostas: [
      {
        autor: "rui",
        texto: "Eu esperaria pelas primeiras semanas para perceber o que usas no dia a dia. Muitas vezes um portátil razoável chega para começar.",
        dias: 1,
        votos: ["carla"],
      },
    ],
  },
  {
    curso: "engenharia-informatica",
    autor: "ana",
    titulo: "Como é a vida em Viana para quem vem de fora?",
    tema: "vida-na-cidade",
    texto: "Sou de longe e não conheço ninguém na cidade. É fácil integrar-me?",
    dias: 0.2,
    votos: ["carla"],
    respostas: [],
  },
  {
    curso: "enfermagem",
    autor: "carla",
    titulo: "Como é a carga de trabalho no primeiro ano?",
    tema: "carga-de-trabalho",
    texto: "Quero perceber se dá para ter tempo para mais alguma coisa além das aulas.",
    dias: 4,
    votos: ["ana"],
    respostas: [
      {
        autor: "ines",
        texto: "No meu primeiro ano houve semanas mais calmas e outras bem cheias, sobretudo perto das avaliações. Com alguma organização consegui manter o desporto.",
        dias: 3,
        votos: ["carla", "ana"],
      },
    ],
  },
  {
    curso: "enfermagem",
    autor: "bruno",
    titulo: "Os horários dos estágios são compatíveis com transportes públicos?",
    tema: "vida-na-cidade",
    texto: "Não tenho carro e gostava de saber como as pessoas costumam fazer.",
    dias: 1,
    votos: [],
    respostas: [],
  },
];

async function apagarDemo() {
  const contas = await Utilizador.find({ email: EMAILS_DEMO }).select("_id").lean();
  const ids = contas.map((u) => u._id);
  const perguntas = await Pergunta.find({ autor: { $in: ids } }).select("_id").lean();
  const pIds = perguntas.map((p) => p._id);
  const respostas = await Resposta.find({ $or: [{ autor: { $in: ids } }, { pergunta: { $in: pIds } }] })
    .select("_id")
    .lean();
  const alvos = [...pIds, ...respostas.map((r) => r._id)];

  await Denuncia.deleteMany({ $or: [{ autor: { $in: ids } }, { alvo: { $in: alvos } }] });
  await Voto.deleteMany({ $or: [{ utilizador: { $in: ids } }, { alvo: { $in: alvos } }] });
  await Resposta.deleteMany({ _id: { $in: respostas.map((r) => r._id) } });
  await Pergunta.deleteMany({ _id: { $in: pIds } });
  await Utilizador.deleteMany({ _id: { $in: ids } });
  return contas.length;
}

async function criarVotos(alvo, tipoAlvo, chaves, contas) {
  for (const chave of chaves) {
    await Voto.create({ utilizador: contas[chave]._id, tipoAlvo, alvo: alvo._id });
  }
  alvo.votos = chaves.length;
  await alvo.save();
}

async function criarDemo() {
  const cursos = {};
  for (const slug of new Set(UTILIZADORES.map((u) => u.curso).concat(PERGUNTAS.map((p) => p.curso)))) {
    if (!slug) continue;
    const curso = await Curso.findOne({ slug });
    if (!curso) throw new Error(`O curso ${slug} não existe. Corre primeiro: npm run seed`);
    cursos[slug] = curso;
  }

  const contas = {};
  for (const u of UTILIZADORES) {
    const conta = new Utilizador({
      nome: u.nome,
      email: u.email,
      papel: u.papel || "candidato",
      curso: u.curso ? cursos[u.curso]._id : undefined,
      anoCurricular: u.anoCurricular,
      emailVerificado: true,
    });
    await conta.definirPassword(PASSWORD);
    await conta.save();
    contas[u.chave] = conta;
  }

  for (const p of PERGUNTAS) {
    const pergunta = await Pergunta.create({
      curso: cursos[p.curso]._id,
      autor: contas[p.autor]._id,
      titulo: p.titulo,
      tema: p.tema,
      texto: p.texto,
      seguidores: [contas[p.autor]._id],
      numRespostas: p.respostas.length,
      createdAt: dias(p.dias),
    });
    await criarVotos(pergunta, "Pergunta", p.votos, contas);

    for (const r of p.respostas) {
      const resposta = await Resposta.create({
        pergunta: pergunta._id,
        autor: contas[r.autor]._id,
        texto: r.texto,
        createdAt: dias(r.dias),
      });
      await criarVotos(resposta, "Resposta", r.votos, contas);

      for (const c of r.complementos || []) {
        const complemento = await Resposta.create({
          pergunta: pergunta._id,
          autor: contas[c.autor]._id,
          texto: c.texto,
          complementoDe: resposta._id,
          createdAt: dias(c.dias),
        });
        await criarVotos(complemento, "Resposta", c.votos, contas);
      }
    }
  }
}

async function main() {
  await ligarBaseDados();
  const apagadas = await apagarDemo();
  if (apagadas) console.log(`Dados de demonstração anteriores apagados (${apagadas} contas).`);
  if (process.argv.includes("--apagar")) return;

  await criarDemo();
  console.log(`Dados de demonstração criados: ${UTILIZADORES.length} contas e ${PERGUNTAS.length} perguntas.`);
  console.log(`Contas (password "${PASSWORD}"):`);
  for (const u of UTILIZADORES) console.log(`  ${(u.papel || "candidato").padEnd(10)} ${u.email}`);
}

main()
  .catch((err) => {
    console.error("Erro:", err.message);
    process.exitCode = 1;
  })
  .finally(() => mongoose.disconnect());
