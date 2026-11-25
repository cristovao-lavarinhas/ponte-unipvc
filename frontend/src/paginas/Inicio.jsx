import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router";
import {
  ArrowRight,
  BadgeCheck,
  GraduationCap,
  MessageCircleQuestion,
  Search,
  ThumbsUp,
  Users,
} from "lucide-react";
import { api } from "../api/cliente";
import { useSessao } from "../contexto/Sessao";
import { ESCOLAS, plural } from "../utils/formatar";
import { Cartao, Carregando, classesBotao, classesInput, EstadoVazio, MensagemErro } from "../componentes/ui";

const normalizar = (t) =>
  t
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase();

function CartaoCurso({ curso }) {
  const { perguntas, mentores } = curso.estatisticas;
  return (
    <Link
      to={`/cursos/${curso.slug}`}
      className="group flex flex-col rounded-2xl border border-slate-200 bg-white p-5 shadow-sm transition hover:border-slate-300 hover:shadow-md"
    >
      <span className="w-fit rounded-md bg-slate-100 px-2 py-0.5 text-xs font-bold tracking-wide text-slate-600">
        {curso.escola}
      </span>
      <h3 className="mt-3 text-lg font-semibold tracking-tight text-slate-900">{curso.nome}</h3>
      <p className="text-sm text-slate-500">{ESCOLAS[curso.escola]}</p>
      <div className="mt-4 flex flex-wrap gap-2 text-xs font-semibold">
        <span className="rounded-full bg-blue-50 px-2.5 py-1 text-blue-800">
          {plural(perguntas, "pergunta", "perguntas")}
        </span>
        <span className="rounded-full bg-blue-50 px-2.5 py-1 text-blue-800">
          {plural(mentores, "mentor", "mentores")}
        </span>
      </div>
      <div className="mt-5 flex items-center justify-between border-t border-slate-100 pt-4 text-xs text-slate-500">
        <span>{curso.grau}</span>
        <span className="inline-flex items-center gap-1 text-sm font-semibold text-blue-700">
          Ver curso
          <ArrowRight className="size-4 transition group-hover:translate-x-0.5" aria-hidden />
        </span>
      </div>
    </Link>
  );
}

const PASSOS = [
  {
    icone: MessageCircleQuestion,
    titulo: "1. Pergunta",
    texto: "Escolhe o curso e pergunta o que quiseres sobre aulas, horários, carga de trabalho ou a vida académica.",
    cor: "bg-blue-50 text-blue-700",
  },
  {
    icone: BadgeCheck,
    titulo: "2. Mentores respondem",
    texto: "Respondem alunos do curso, verificados pelo email institucional do IPVC. Tudo é público e moderado.",
    cor: "bg-emerald-50 text-emerald-700",
  },
  {
    icone: ThumbsUp,
    titulo: "3. A comunidade vota",
    texto: "As respostas mais úteis sobem, para que os próximos candidatos encontrem logo o que procuram.",
    cor: "bg-orange-50 text-orange-700",
  },
];

export default function Inicio() {
  const { utilizador } = useSessao();
  const [cursos, setCursos] = useState(null);
  const [erro, setErro] = useState(null);
  const [pesquisa, setPesquisa] = useState("");
  const [escola, setEscola] = useState(null);

  useEffect(() => {
    api("/api/cursos")
      .then(setCursos)
      .catch((err) => setErro(err.message));
  }, []);

  const filtrados = useMemo(() => {
    if (!cursos) return [];
    const termo = normalizar(pesquisa.trim());
    return cursos.filter(
      (c) => (!escola || c.escola === escola) && (!termo || normalizar(c.nome).includes(termo))
    );
  }, [cursos, pesquisa, escola]);

  const totais = useMemo(
    () =>
      (cursos || []).reduce(
        (t, c) => ({
          perguntas: t.perguntas + c.estatisticas.perguntas,
          mentores: t.mentores + c.estatisticas.mentores,
        }),
        { perguntas: 0, mentores: 0 }
      ),
    [cursos]
  );

  const escolasComCursos = useMemo(
    () => Object.keys(ESCOLAS).filter((e) => cursos?.some((c) => c.escola === e)),
    [cursos]
  );

  return (
    <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
      {/* Apresentação */}
      <section className="mt-6 grid gap-8 overflow-hidden rounded-3xl border border-slate-200 bg-gradient-to-br from-white via-white to-blue-50 p-6 shadow-sm sm:p-10 lg:grid-cols-[1fr_20rem] lg:items-center">
        <div>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-blue-50 px-3 py-1 text-xs font-semibold text-blue-800">
            <GraduationCap className="size-3.5" aria-hidden />
            Para quem está a escolher curso no IPVC
          </span>
          <h1 className="mt-4 max-w-2xl text-3xl font-bold tracking-tight text-slate-900 sm:text-4xl">
            Escolher curso é mais fácil com quem já lá anda.
          </h1>
          <p className="mt-3 max-w-xl text-lg text-slate-600">
            Faz perguntas a alunos verificados do IPVC e lê o que outros já perguntaram sobre como os
            cursos são na prática.
          </p>
          <div className="relative mt-6 max-w-xl">
            <Search className="pointer-events-none absolute left-3 top-1/2 size-5 -translate-y-1/2 text-slate-400" aria-hidden />
            <input
              type="search"
              value={pesquisa}
              onChange={(e) => setPesquisa(e.target.value)}
              placeholder="Procura um curso, ex.: Engenharia Informática"
              className={`${classesInput} py-3 pl-10`}
              aria-label="Procurar curso"
            />
          </div>
          {escolasComCursos.length > 1 && (
            <div className="mt-4 flex flex-wrap items-center gap-2">
              <span className="text-xs font-semibold uppercase tracking-wide text-slate-500">Escolas:</span>
              {escolasComCursos.map((e) => (
                <button
                  key={e}
                  onClick={() => setEscola(escola === e ? null : e)}
                  aria-pressed={escola === e}
                  title={ESCOLAS[e]}
                  className={`rounded-full px-3 py-1 text-xs font-semibold transition ${
                    escola === e ? "bg-blue-600 text-white" : "bg-white text-slate-700 ring-1 ring-slate-200 hover:ring-slate-300"
                  }`}
                >
                  {e}
                </button>
              ))}
            </div>
          )}
        </div>

        <Cartao className="p-5">
          <p className="flex items-center gap-2 text-sm font-semibold text-slate-800">
            <Users className="size-4 text-blue-700" aria-hidden />
            Comunidade Ponte UNIPVC
          </p>
          <div className="mt-4 grid grid-cols-2 gap-3">
            <div className="rounded-xl bg-blue-50 p-3">
              <p className="text-2xl font-bold text-blue-800">{cursos ? totais.mentores : "–"}</p>
              <p className="text-xs font-semibold uppercase tracking-wide text-slate-600">Mentores verificados</p>
            </div>
            <div className="rounded-xl bg-orange-50 p-3">
              <p className="text-2xl font-bold text-orange-800">{cursos ? totais.perguntas : "–"}</p>
              <p className="text-xs font-semibold uppercase tracking-wide text-slate-600">Perguntas feitas</p>
            </div>
          </div>
          <p className="mt-4 text-sm text-slate-500">
            {cursos ? `${plural(cursos.length, "curso", "cursos")} disponíveis` : "A carregar cursos…"}
          </p>
        </Cartao>
      </section>

      {/* Cursos */}
      <section id="cursos" className="mt-12 scroll-mt-24">
        <div className="flex items-end justify-between gap-4">
          <div>
            <h2 className="text-2xl font-semibold tracking-tight">Cursos</h2>
            <p className="text-slate-500">Escolhe um curso para ver as perguntas e falar com os mentores.</p>
          </div>
        </div>
        <div className="mt-5">
          <MensagemErro>{erro}</MensagemErro>
          {!cursos && !erro && <Carregando texto="A carregar cursos…" />}
          {cursos && filtrados.length === 0 && (
            <EstadoVazio icone={Search} titulo="Nenhum curso encontrado">
              Experimenta outro termo de pesquisa ou outra escola.
            </EstadoVazio>
          )}
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {filtrados.map((c) => (
              <CartaoCurso key={c._id} curso={c} />
            ))}
          </div>
        </div>
      </section>

      {/* Como funciona */}
      <section id="como-funciona" className="mt-16 scroll-mt-24 rounded-3xl bg-white px-6 py-10 ring-1 ring-slate-200 sm:px-10">
        <p className="text-center text-xs font-bold uppercase tracking-widest text-blue-700">Passo a passo</p>
        <h2 className="mt-2 text-center text-2xl font-semibold tracking-tight">Como funciona a Ponte UNIPVC</h2>
        <div className="mt-8 grid gap-4 md:grid-cols-3">
          {PASSOS.map(({ icone: Icone, titulo, texto, cor }) => (
            <div key={titulo} className="rounded-2xl border border-slate-200 p-5">
              <span className={`flex size-10 items-center justify-center rounded-xl ${cor}`}>
                <Icone className="size-5" aria-hidden />
              </span>
              <h3 className="mt-4 font-semibold">{titulo}</h3>
              <p className="mt-1 text-sm text-slate-600">{texto}</p>
            </div>
          ))}
        </div>
        <p className="mx-auto mt-6 max-w-2xl text-center text-sm text-slate-500">
          Não há conversas privadas: muitos candidatos são menores, por isso tudo é público, moderado e sem troca de
          contactos.
        </p>
      </section>

      {/* Mentores */}
      {!utilizador && (
        <section className="mt-12 flex flex-col items-start gap-4 rounded-3xl bg-gradient-to-r from-blue-700 to-blue-600 px-6 py-8 text-white sm:flex-row sm:items-center sm:justify-between sm:px-10">
          <div>
            <h2 className="text-xl font-semibold">És aluno do IPVC e queres ajudar futuros colegas?</h2>
            <p className="mt-1 text-blue-100">Regista-te com o teu email @ipvc.pt e responde às perguntas do teu curso.</p>
          </div>
          <Link to="/registo?papel=mentor" className={classesBotao("secundario", "shrink-0 text-blue-800")}>
            Quero ser mentor
          </Link>
        </section>
      )}
    </div>
  );
}
