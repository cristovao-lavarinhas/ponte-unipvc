import { useEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router";
import {
  ArrowRight,
  AudioLines,
  BadgeCheck,
  ChevronRight,
  ExternalLink,
  GraduationCap,
  MessageCircleQuestion,
  MessagesSquare,
  Search,
  ThumbsUp,
  Users,
} from "lucide-react";
import { api } from "../api/cliente";
import { useSessao } from "../contexto/Sessao";
import { ESCOLAS, iniciais, plural, tempoRelativo } from "../utils/formatar";
import { Carregando, classesBotao, EstadoVazio, MensagemErro } from "../componentes/ui";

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
      className="group flex flex-col rounded-2xl border border-slate-200 bg-superficie p-5 shadow-sm transition hover:border-slate-300 hover:shadow-md"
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

// Ordem das escolas no protótipo.
const ORDEM_ESCOLAS = ["ESTG", "ESE", "ESA", "ESCE", "ESS", "ESDL"];

// Valor exato, sem arredondar para a hora: "45 min", "3 h 12 min", "2 dias 5 h".
function formatarDuracao(minutos) {
  if (minutos === null || minutos === undefined) return "—";
  const total = Math.max(1, Math.round(minutos));
  if (total < 60) return `${total} min`;
  const horas = Math.floor(total / 60);
  const resto = total % 60;
  if (horas < 48) return resto ? `${horas} h ${resto} min` : `${horas} h`;
  const diasCompletos = Math.floor(horas / 24);
  const horasResto = horas % 24;
  return `${plural(diasCompletos, "dia", "dias")}${horasResto ? ` ${horasResto} h` : ""}`;
}

function formatarNumero(n) {
  return n === undefined ? "–" : n.toLocaleString("pt-PT");
}

// Cartão de uma sessão ao vivo. Fica pronto para quando as sessões existirem no backend.
function CartaoSessao({ sessao }) {
  return (
    <article className="flex flex-col justify-between gap-6 rounded-xl bg-superficie p-6 shadow-sm transition-shadow hover:shadow-md">
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-xs font-semibold tracking-wide text-primaria">
            {sessao.curso.nome} · {sessao.curso.escola}
          </span>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-vermelho-palido px-2.5 py-1 text-[11px] font-bold tracking-wide text-vermelho-escuro">
            <span className="size-2 rounded-full bg-vermelho-vivo" />
            AO VIVO
          </span>
        </div>
        <h3 className="text-lg font-semibold leading-snug text-tinta">{sessao.titulo}</h3>
        <div className="flex items-center gap-3 pt-1">
          <span className="flex size-10 items-center justify-center rounded-full bg-azul-suave text-sm font-semibold text-azul-noite">
            {iniciais(sessao.mentor.nome)}
          </span>
          <div className="flex flex-col">
            <div className="flex items-center gap-1.5">
              <span className="text-sm font-semibold text-tinta">{sessao.mentor.nome}</span>
              <span className="inline-flex items-center gap-0.5 rounded bg-azul-suave/40 px-1.5 py-0.5 text-[11px] font-bold text-primaria">
                <BadgeCheck className="size-3.5" aria-hidden />
                Mentor verificado
              </span>
            </div>
            <span className="text-[11px] font-bold tracking-wide text-tinta-suave">
              {sessao.mentor.anoCurricular}.º ano · Estudante Mentor
            </span>
          </div>
        </div>
      </div>
      <div className="flex items-center justify-between gap-4 pt-4">
        <span className="flex items-center gap-2 text-xs font-semibold text-tinta-suave">
          <AudioLines className="size-4 text-vermelho-vivo" aria-hidden />
          {plural(sessao.participantes, "participante online", "participantes online")}
        </span>
        <Link
          to={`/sessoes/${sessao._id}`}
          className="flex items-center gap-1.5 rounded-xl bg-[#004ac6] px-4 py-2 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-[#003ea8]"
        >
          Entrar na sessão
          <ExternalLink className="size-4" aria-hidden />
        </Link>
      </div>
    </article>
  );
}

const PERIODOS = [
  ["semana", "Esta semana", "esta semana"],
  ["mes", "Este mês", "este mês"],
  ["sempre", "Desde sempre", "de sempre"],
];

const CORES_ESCOLA = {
  ESTG: "bg-azul-suave text-azul-noite",
  ESS: "bg-laranja-palido text-laranja-noite",
};

function CartaoPerguntaUtil({ pergunta }) {
  const { curso, melhorResposta } = pergunta;
  const quando = tempoRelativo(pergunta.createdAt);
  return (
    <article className="flex flex-col gap-4 rounded-xl bg-superficie p-6 shadow-sm transition-shadow hover:shadow-md sm:flex-row sm:gap-6">
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs font-semibold text-tinta-suave">
          <span className={`rounded-full px-2.5 py-0.5 font-bold tracking-wide ${CORES_ESCOLA[curso.escola] || "bg-azul-palido text-tinta-suave"}`}>
            {curso.escola}
          </span>
          <span className="tracking-wide text-tinta">
            {curso.grau} em {curso.nome}
          </span>
          <span aria-hidden>•</span>
          <span className="text-tinta-fraca">{quando.charAt(0).toUpperCase() + quando.slice(1)}</span>
        </div>
        <Link to={`/perguntas/${pergunta._id}`} className="mt-3 block">
          <h3 className="text-lg font-semibold leading-snug text-tinta transition-colors hover:text-primaria">
            {pergunta.titulo}
          </h3>
        </Link>
        {melhorResposta ? (
          <div className="mt-4 rounded-xl bg-azul-palido/60 p-4">
            <div className="flex flex-wrap items-center gap-2">
              <span className="flex size-7 items-center justify-center rounded-full bg-[#004ac6] text-[10px] font-bold text-white">
                {iniciais(melhorResposta.autor.nome)}
              </span>
              <span className="text-sm font-semibold text-tinta">{melhorResposta.autor.nome} (Mentor verificado)</span>
              <span className="rounded bg-verde-vivo px-1.5 py-0.5 text-[11px] font-bold tracking-wide text-verde-noite">
                Melhor resposta
              </span>
            </div>
            <p className="mt-2 line-clamp-2 text-sm italic text-tinta-suave">“{melhorResposta.texto}”</p>
          </div>
        ) : (
          pergunta.texto && <p className="mt-3 line-clamp-2 text-sm text-tinta-suave">{pergunta.texto}</p>
        )}
      </div>
      <div className="flex shrink-0 items-center gap-4 sm:flex-col sm:items-end sm:gap-3">
        <span className="inline-flex items-center gap-2 rounded-lg bg-azul-palido px-4 py-2 text-sm text-tinta-suave">
          <ThumbsUp className="size-4 text-laranja-escuro" aria-hidden />
          <strong className="font-semibold text-tinta">{pergunta.votos}</strong>
          {pergunta.votos === 1 ? "voto útil" : "votos úteis"}
        </span>
        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-tinta-suave">
          <MessagesSquare className="size-4" aria-hidden />
          {plural(pergunta.numRespostas, "resposta", "respostas")}
        </span>
      </div>
    </article>
  );
}

// Perguntas respondidas mais votadas do período, de todos os cursos.
function PerguntasUteis() {
  const [periodo, setPeriodo] = useState("semana");
  const [perguntas, setPerguntas] = useState(null);
  const [erro, setErro] = useState(null);
  const primeiraVez = useRef(true);

  useEffect(() => {
    let ativo = true;
    setPerguntas(null);
    api(`/api/perguntas/destaques?periodo=${periodo}`)
      .then((r) => {
        if (!ativo) return;
        // Numa semana sem perguntas respondidas, mostra logo as de sempre.
        if (primeiraVez.current && periodo === "semana" && r.perguntas.length === 0) {
          primeiraVez.current = false;
          setPeriodo("sempre");
          return;
        }
        primeiraVez.current = false;
        setPerguntas(r.perguntas);
      })
      .catch((err) => ativo && setErro(err.message));
    return () => {
      ativo = false;
    };
  }, [periodo]);

  const titulo = PERIODOS.find(([id]) => id === periodo)[2];

  return (
    <section className="mt-16 space-y-6">
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
        <div>
          <h2 className="text-3xl font-semibold tracking-tight text-tinta">Perguntas mais úteis {titulo}</h2>
          <p className="mt-1 text-tinta-suave">
            Questões com respostas de mentores verificados que esclareceram mais candidatos.
          </p>
        </div>
        <label className="inline-flex items-center gap-1 self-start text-sm font-semibold text-primaria sm:self-auto">
          <span className="sr-only">Filtrar por data</span>
          <select
            value={periodo}
            onChange={(e) => setPeriodo(e.target.value)}
            className="cursor-pointer bg-transparent font-semibold text-primaria focus:outline-none"
          >
            {PERIODOS.map(([id, nome]) => (
              <option key={id} value={id}>
                {nome}
              </option>
            ))}
          </select>
        </label>
      </div>
      <MensagemErro>{erro}</MensagemErro>
      {!perguntas && !erro && <Carregando texto="A carregar perguntas…" />}
      {perguntas?.length === 0 && (
        <EstadoVazio icone={MessageCircleQuestion} titulo="Ainda não há perguntas respondidas neste período">
          Escolhe outro período ou faz tu a primeira pergunta no curso que te interessa.
        </EstadoVazio>
      )}
      <div className="space-y-4">
        {perguntas?.map((p) => (
          <CartaoPerguntaUtil key={p._id} pergunta={p} />
        ))}
      </div>
    </section>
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
  const [numeros, setNumeros] = useState(null);
  // As sessões ao vivo ainda estão em desenvolvimento: por agora não há nenhuma a decorrer.
  const sessoes = [];

  useEffect(() => {
    api("/api/cursos")
      .then(setCursos)
      .catch((err) => setErro(err.message));
    api("/api/estatisticas")
      .then(setNumeros)
      .catch(() => setNumeros({}));
  }, []);

  function pesquisar(e) {
    e.preventDefault();
    document.getElementById("cursos")?.scrollIntoView({ behavior: "smooth" });
  }

  const filtrados = useMemo(() => {
    if (!cursos) return [];
    const termo = normalizar(pesquisa.trim());
    return cursos.filter(
      (c) => (!escola || c.escola === escola) && (!termo || normalizar(c.nome).includes(termo))
    );
  }, [cursos, pesquisa, escola]);

  return (
    <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
      {/* Apresentação */}
      <section className="relative mt-8 w-full overflow-hidden rounded-2xl bg-superficie p-6 shadow-sm sm:p-10 lg:p-12">
        <div className="pointer-events-none absolute -right-24 -top-24 size-96 rounded-full bg-azul-suave/25 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-24 -left-24 size-80 rounded-full bg-laranja-palido/20 blur-3xl" />
        <div className="relative z-10 grid grid-cols-1 items-center gap-8 lg:grid-cols-12">
          <div className="flex flex-col lg:col-span-8">
            <span className="mb-4 inline-flex w-fit items-center gap-2 rounded-full bg-azul-palido px-3 py-1 text-xs font-semibold tracking-wide text-tinta-suave">
              <GraduationCap className="size-4 fill-primaria text-primaria" aria-hidden />
              Comunidade académica de apoio ao candidato IPVC
            </span>
            <h1 className="text-[1.75rem] font-bold leading-tight tracking-tight text-tinta sm:text-4xl">
              Escolher curso é mais fácil com quem já lá anda.
            </h1>
            <p className="mt-4 max-w-2xl text-lg text-tinta-suave">
              Faz perguntas a alunos verificados do IPVC e lê o que outros já perguntaram. Partilha real de estudante
              para estudante.
            </p>

            <div className="mt-8 max-w-2xl">
              <form
                onSubmit={pesquisar}
                className="flex flex-col items-stretch gap-2 rounded-xl bg-azul-nevoa p-1.5 shadow-sm sm:flex-row sm:items-center"
              >
                <div className="flex flex-1 items-center gap-2.5 px-3 py-1">
                  <Search className="size-5 shrink-0 text-tinta-fraca" aria-hidden />
                  <input
                    type="search"
                    value={pesquisa}
                    onChange={(e) => setPesquisa(e.target.value)}
                    placeholder="Procura um curso, ex.: Engenharia Informática"
                    className="w-full bg-transparent text-tinta placeholder:text-tinta-fraca focus:outline-none"
                    aria-label="Procurar curso"
                  />
                </div>
                <button
                  type="submit"
                  className="flex items-center justify-center gap-2 rounded-xl bg-[#004ac6] px-6 py-3.5 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-[#003ea8]"
                >
                  Pesquisar
                  <ArrowRight className="size-[18px]" aria-hidden />
                </button>
              </form>
              <div className="mt-4 flex flex-wrap items-center gap-2 pt-1">
                <span className="text-[11px] font-bold uppercase tracking-wider text-tinta-fraca">Escolas:</span>
                {ORDEM_ESCOLAS.map((e) => (
                  <button
                    key={e}
                    type="button"
                    onClick={() => setEscola(escola === e ? null : e)}
                    aria-pressed={escola === e}
                    title={ESCOLAS[e]}
                    className={`rounded-lg px-3 py-1 text-xs font-semibold tracking-wide transition-colors ${
                      escola === e
                        ? "bg-azul-suave text-primaria"
                        : "bg-azul-palido text-tinta-suave hover:bg-azul-suave hover:text-primaria"
                    }`}
                  >
                    {e}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="flex flex-col gap-3 lg:col-span-4">
            <div className="space-y-4 rounded-xl bg-azul-nevoa p-5 shadow-sm">
              <div className="flex items-center justify-between">
                <span className="flex items-center gap-2 text-sm font-semibold text-tinta">
                  <Users className="size-5 text-primaria" aria-hidden />
                  Rede Ativa IPVC
                </span>
                <span className="rounded bg-verde-vivo px-2 py-0.5 text-[11px] font-bold tracking-wide text-verde-noite">
                  2026/27
                </span>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div className="rounded-lg bg-superficie p-3">
                  <span className="block text-xl font-semibold tracking-tight text-primaria">
                    {formatarNumero(numeros?.mentoresVerificados)}
                  </span>
                  <span className="text-[11px] font-bold uppercase leading-relaxed tracking-wide text-tinta-suave">
                    Mentores verificados
                  </span>
                </div>
                <div className="rounded-lg bg-superficie p-3">
                  <span className="block text-xl font-semibold tracking-tight text-laranja-escuro">
                    {formatarNumero(numeros?.perguntasEsclarecidas)}
                  </span>
                  <span className="text-[11px] font-bold uppercase leading-relaxed tracking-wide text-tinta-suave">
                    Dúvidas esclarecidas
                  </span>
                </div>
              </div>
              <div className="flex items-center justify-between pt-2 text-tinta-suave">
                <span className="flex items-center gap-1.5 text-sm">
                  <span className="size-2 rounded-full bg-verde-escuro" />
                  Tempo médio de resposta:
                </span>
                <span className="text-xs font-semibold text-tinta">
                  {numeros ? formatarDuracao(numeros.tempoMedioRespostaMinutos) : "–"}
                </span>
              </div>
            </div>
            <div className="relative h-36 overflow-hidden rounded-xl bg-gradient-to-br from-[#004ac6] to-[#2563eb] shadow-sm">
              <img
                src="/campus.jpg"
                alt=""
                className="size-full object-cover"
                onError={(e) => {
                  e.currentTarget.style.display = "none";
                }}
              />
              <div className="absolute inset-0 flex items-end bg-gradient-to-t from-[#131b2e]/70 via-transparent to-transparent p-3.5">
                <p className="text-xs font-medium tracking-wide text-white">6 Escolas distribuídas pelo Alto Minho</p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Sessões ao vivo */}
      <section className="mt-16 space-y-6">
        <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
          <div>
            <div className="mb-1 flex items-center gap-2">
              <span className="relative flex size-3">
                {sessoes.length > 0 && (
                  <span className="absolute inline-flex size-full animate-ping rounded-full bg-vermelho-vivo opacity-75" />
                )}
                <span className={`relative inline-flex size-3 rounded-full ${sessoes.length > 0 ? "bg-vermelho-vivo" : "bg-contorno"}`} />
              </span>
              <h2 className="text-3xl font-semibold tracking-tight text-tinta">A decorrer agora</h2>
            </div>
            <p className="text-tinta-suave">Entra e faz perguntas diretamente aos mentores na sessão ao vivo.</p>
          </div>
          <Link
            to="/sessoes"
            className="inline-flex items-center gap-1 self-start text-sm font-semibold text-primaria transition-colors hover:text-primaria-escura sm:self-auto"
          >
            Ver todas as sessões
            <ChevronRight className="size-[18px]" aria-hidden />
          </Link>
        </div>
        {sessoes.length > 0 ? (
          <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
            {sessoes.map((sessao) => (
              <CartaoSessao key={sessao._id} sessao={sessao} />
            ))}
          </div>
        ) : (
          <div className="flex flex-col items-start justify-between gap-4 rounded-xl border border-dashed border-contorno bg-superficie p-6 sm:flex-row sm:items-center">
            <div>
              <p className="font-semibold text-tinta">Não há sessões a decorrer neste momento.</p>
              <p className="text-sm text-tinta-suave">
                As sessões ao vivo com mentores estão em desenvolvimento. Entretanto, pergunta na página do curso.
              </p>
            </div>
            <Link to="/sessoes" className={classesBotao("secundario", "shrink-0")}>
              Saber mais
            </Link>
          </div>
        )}
      </section>

      {/* Cursos */}
      <section id="cursos" className="mt-16 scroll-mt-24">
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

      {/* Perguntas mais úteis */}
      <PerguntasUteis />

      {/* Como funciona */}
      <section id="como-funciona" className="mt-16 scroll-mt-24 rounded-3xl bg-superficie px-6 py-10 ring-1 ring-slate-200 sm:px-10">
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
          Não há conversas privadas: tudo é público, moderado e sem troca de contactos.
        </p>
      </section>

      {/* Mentores */}
      {!utilizador && (
        <section className="mt-12 flex flex-col items-start gap-4 rounded-3xl bg-gradient-to-r from-marca-700 to-blue-600 px-6 py-8 text-white sm:flex-row sm:items-center sm:justify-between sm:px-10">
          <div>
            <h2 className="text-xl font-semibold">És aluno do IPVC e queres ajudar futuros colegas?</h2>
            <p className="mt-1 text-marca-100">Regista-te com o teu email @ipvc.pt e responde às perguntas do teu curso.</p>
          </div>
          <Link to="/registo?papel=mentor" className={classesBotao("secundario", "shrink-0 text-blue-800")}>
            Quero ser mentor
          </Link>
        </section>
      )}
    </div>
  );
}
