import { useCallback, useEffect, useRef, useState } from "react";
import { Link, useLocation, useParams } from "react-router";
import {
  ArrowLeft,
  ArrowRight,
  BadgeCheck,
  Clock,
  Info,
  MessageSquare,
  MessageSquarePlus,
  Sparkles,
  CircleHelp,
} from "lucide-react";
import { api } from "../api/cliente";
import { useEvento, useSala } from "../api/tempoReal";
import { useSessao } from "../contexto/Sessao";
import { ESCOLAS, plural, tempoRelativo } from "../utils/formatar";
import BotaoVoto from "../componentes/BotaoVoto";
import {
  Avatar,
  Botao,
  Cartao,
  Carregando,
  classesBotao,
  classesInput,
  EstadoVazio,
  Etiqueta,
  MensagemErro,
} from "../componentes/ui";

const SEPARADORES = [
  { id: "votos", rotulo: "Mais úteis", icone: Sparkles, query: "ordem=votos" },
  { id: "recentes", rotulo: "Recentes", icone: Clock, query: "ordem=recentes" },
  { id: "sem-resposta", rotulo: "Sem resposta", icone: CircleHelp, query: "ordem=recentes&semResposta=true" },
];

function IndicadorDireto() {
  const { ligado } = useSessao();
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-semibold ${
        ligado ? "bg-emerald-50 text-emerald-700" : "bg-slate-100 text-slate-500"
      }`}
      title={ligado ? "As novas perguntas e respostas aparecem sem recarregar a página" : "Sem ligação em tempo real"}
    >
      <span className={`size-2 rounded-full ${ligado ? "animate-pulse bg-emerald-500" : "bg-slate-400"}`} />
      {ligado ? "Atualização em direto" : "Sem ligação em direto"}
    </span>
  );
}

function FormPergunta({ slug, onCriada, onCancelar }) {
  const [titulo, setTitulo] = useState("");
  const [texto, setTexto] = useState("");
  const [erro, setErro] = useState(null);
  const [aEnviar, setAEnviar] = useState(false);

  async function enviar(e) {
    e.preventDefault();
    setErro(null);
    setAEnviar(true);
    try {
      const pergunta = await api(`/api/cursos/${slug}/perguntas`, {
        metodo: "POST",
        corpo: { titulo: titulo.trim(), ...(texto.trim() ? { texto: texto.trim() } : {}) },
      });
      onCriada(pergunta);
    } catch (err) {
      setErro(err.message);
    } finally {
      setAEnviar(false);
    }
  }

  return (
    <form onSubmit={enviar} className="space-y-3 border-t border-slate-100 p-4 sm:p-5">
      <div>
        <input
          value={titulo}
          onChange={(e) => setTitulo(e.target.value)}
          placeholder="A tua pergunta (ex.: O primeiro ano tem muitas horas de laboratório?)"
          maxLength={150}
          required
          className={`${classesInput} font-semibold`}
          aria-label="Título da pergunta"
        />
        <p className="mt-1 text-right text-xs text-slate-400">{titulo.length}/150</p>
      </div>
      <textarea
        value={texto}
        onChange={(e) => setTexto(e.target.value)}
        placeholder="Explica melhor a tua dúvida (opcional)"
        maxLength={2000}
        rows={4}
        className={classesInput}
        aria-label="Detalhes da pergunta"
      />
      <p className="text-xs text-slate-500">
        A pergunta é pública. Não incluas o teu contacto nem outros dados pessoais.
      </p>
      <MensagemErro>{erro}</MensagemErro>
      <div className="flex gap-2">
        <Botao type="submit" aCarregar={aEnviar}>
          Publicar pergunta
        </Botao>
        <Botao type="button" variante="fantasma" onClick={onCancelar}>
          Cancelar
        </Botao>
      </div>
    </form>
  );
}

function CartaoPergunta({ pergunta, onAlterada }) {
  const autor = pergunta.autor;
  return (
    <Cartao className={`flex gap-4 p-4 sm:p-5 ${pergunta.nova ? "acabou-de-chegar" : ""}`}>
      <BotaoVoto
        compacto
        caminho={`/api/perguntas/${pergunta._id}`}
        votos={pergunta.votos}
        votada={pergunta.votada}
        autorId={autor?._id}
        onAlterado={(r) => onAlterada({ _id: pergunta._id, ...r })}
      />
      <div className="min-w-0 flex-1">
        <p className="flex flex-wrap items-center gap-x-2 text-xs text-slate-500">
          <span className="font-medium text-slate-700">{autor?.nome}</span>
          {autor?.papel === "mentor" && <BadgeCheck className="size-3.5 text-blue-600" aria-label="Mentor" />}
          <span aria-hidden>·</span>
          <span>{tempoRelativo(pergunta.createdAt)}</span>
          {pergunta.nova && <Etiqueta cor="laranja">Nova</Etiqueta>}
        </p>
        <Link to={`/perguntas/${pergunta._id}`} className="mt-1 block">
          <h3 className="text-lg font-semibold leading-snug text-slate-900 hover:text-blue-700">{pergunta.titulo}</h3>
        </Link>
        {pergunta.texto && <p className="mt-1 line-clamp-2 text-sm text-slate-600">{pergunta.texto}</p>}
        <div className="mt-3 flex items-center justify-between gap-4 text-sm">
          <span
            className={`inline-flex items-center gap-1.5 font-semibold ${
              pergunta.numRespostas > 0 ? "text-orange-700" : "text-slate-400"
            }`}
          >
            <MessageSquare className="size-4" aria-hidden />
            {pergunta.numRespostas > 0 ? plural(pergunta.numRespostas, "resposta", "respostas") : "Ainda sem resposta"}
          </span>
          <Link
            to={`/perguntas/${pergunta._id}`}
            className="inline-flex items-center gap-1 font-semibold text-blue-700 hover:underline"
          >
            Ver discussão
            <ArrowRight className="size-4" aria-hidden />
          </Link>
        </div>
      </div>
    </Cartao>
  );
}

export default function Curso() {
  const { slug } = useParams();
  const { utilizador } = useSessao();
  const location = useLocation();
  const [curso, setCurso] = useState(null);
  const [erro, setErro] = useState(null);
  const [separador, setSeparador] = useState("votos");
  const [lista, setLista] = useState(null);
  const [aCarregarMais, setACarregarMais] = useState(false);
  const [aPerguntar, setAPerguntar] = useState(false);

  useSala("curso", slug);

  const carregarCurso = useCallback(() => {
    api(`/api/cursos/${slug}`)
      .then(setCurso)
      .catch((err) => setErro(err.status === 404 ? "Este curso não existe." : err.message));
  }, [slug]);

  const carregarPerguntas = useCallback(
    async (pagina = 1) => {
      const { query } = SEPARADORES.find((s) => s.id === separador);
      const dados = await api(`/api/cursos/${slug}/perguntas?${query}&pagina=${pagina}`);
      setLista((atual) =>
        pagina === 1 ? dados : { ...dados, perguntas: [...(atual?.perguntas || []), ...dados.perguntas] }
      );
    },
    [slug, separador]
  );

  useEffect(carregarCurso, [carregarCurso]);

  useEffect(() => {
    setLista(null);
    carregarPerguntas().catch((err) => setErro(err.message));
  }, [carregarPerguntas]);

  const atualizarPergunta = useCallback((alteracao) => {
    setLista((l) => {
      if (!l) return l;
      let perguntas = l.perguntas.map((p) => (p._id === alteracao._id ? { ...p, ...alteracao } : p));
      // No separador "Sem resposta", uma pergunta que recebe resposta sai da lista.
      if (separador === "sem-resposta") perguntas = perguntas.filter((p) => p.numRespostas === 0);
      return { ...l, perguntas, total: l.total - (l.perguntas.length - perguntas.length) };
    });
  }, [separador]);

  // A pergunta de quem a escreveu chega duas vezes (resposta da API e evento em tempo real).
  const jaAdicionadas = useRef(new Set());

  function adicionarPergunta(pergunta) {
    if (jaAdicionadas.current.has(pergunta._id)) return;
    jaAdicionadas.current.add(pergunta._id);
    setLista((l) => {
      if (!l || l.perguntas.some((p) => p._id === pergunta._id)) return l;
      return { ...l, perguntas: [{ ...pergunta, nova: true }, ...l.perguntas], total: l.total + 1 };
    });
    setCurso((c) => c && { ...c, estatisticas: { ...c.estatisticas, perguntas: c.estatisticas.perguntas + 1 } });
  }

  // Tempo real
  useEvento("pergunta:nova", adicionarPergunta);
  useEvento("pergunta:atualizada", atualizarPergunta);
  useEvento("pergunta:removida", ({ _id }) => {
    setLista((l) => {
      if (!l || !l.perguntas.some((p) => p._id === _id)) return l;
      return { ...l, perguntas: l.perguntas.filter((p) => p._id !== _id), total: l.total - 1 };
    });
    setCurso((c) => c && { ...c, estatisticas: { ...c.estatisticas, perguntas: Math.max(0, c.estatisticas.perguntas - 1) } });
  });
  useEvento("conteudo:reposto", ({ tipoAlvo }) => {
    if (tipoAlvo === "Pergunta") carregarPerguntas().catch(() => {});
  });

  async function carregarMais() {
    setACarregarMais(true);
    try {
      await carregarPerguntas(lista.pagina + 1);
    } finally {
      setACarregarMais(false);
    }
  }

  if (erro && !curso) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-16">
        <EstadoVazio icone={CircleHelp} titulo={erro}>
          <Link to="/" className="font-semibold text-blue-700 hover:underline">
            Voltar aos cursos
          </Link>
        </EstadoVazio>
      </div>
    );
  }
  if (!curso) return <Carregando />;

  const podePerguntar = Boolean(utilizador);

  return (
    <>
      <section className="border-b border-slate-200 bg-gradient-to-b from-blue-50 to-slate-50">
        <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
          <nav className="flex items-center gap-2 text-sm text-slate-500" aria-label="Navegação estrutural">
            <Link to="/" className="inline-flex items-center gap-1 font-medium hover:text-slate-900">
              <ArrowLeft className="size-4" aria-hidden />
              Todos os cursos
            </Link>
            <span>/</span>
            <span>{curso.escola}</span>
            <span>/</span>
            <span className="font-medium text-slate-800">{curso.nome}</span>
          </nav>
          <div className="mt-4 flex flex-wrap items-center gap-2">
            <Etiqueta cor="azul">{curso.grau}</Etiqueta>
            <Etiqueta>{plural(curso.estatisticas.perguntas, "pergunta", "perguntas")}</Etiqueta>
            {curso.estatisticas.mentores > 0 && (
              <Etiqueta cor="verde">{plural(curso.estatisticas.mentores, "mentor disponível", "mentores disponíveis")}</Etiqueta>
            )}
            <IndicadorDireto />
          </div>
          <h1 className="mt-3 text-3xl font-bold tracking-tight sm:text-4xl">{curso.nome}</h1>
          <p className="mt-1 text-lg text-slate-600">
            {ESCOLAS[curso.escola]} ({curso.escola}) · IPVC
          </p>
        </div>
      </section>

      <div className="mx-auto grid max-w-7xl gap-6 px-4 py-8 sm:px-6 lg:grid-cols-[1fr_20rem] lg:px-8">
        <div className="min-w-0 space-y-4">
          <Cartao>
            <div className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between sm:p-5">
              <p className="text-slate-600">Tens uma dúvida sobre {curso.nome}? Pergunta a quem lá anda.</p>
              {podePerguntar ? (
                !aPerguntar && (
                  <Botao onClick={() => setAPerguntar(true)} className="shrink-0">
                    <MessageSquarePlus className="size-4" aria-hidden />
                    Fazer uma pergunta
                  </Botao>
                )
              ) : (
                <Link
                  to={`/entrar?voltar=${encodeURIComponent(location.pathname)}`}
                  className={classesBotao("primario", "shrink-0")}
                >
                  <MessageSquarePlus className="size-4" aria-hidden />
                  Entrar para perguntar
                </Link>
              )}
            </div>
            {aPerguntar && (
              <FormPergunta
                slug={slug}
                onCancelar={() => setAPerguntar(false)}
                onCriada={(p) => {
                  setAPerguntar(false);
                  adicionarPergunta(p);
                }}
              />
            )}
          </Cartao>

          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200">
            <div className="flex gap-1" role="tablist">
              {SEPARADORES.map(({ id, rotulo, icone: Icone }) => (
                <button
                  key={id}
                  role="tab"
                  aria-selected={separador === id}
                  onClick={() => setSeparador(id)}
                  className={`-mb-px inline-flex items-center gap-1.5 border-b-2 px-3 py-2.5 text-sm font-semibold transition ${
                    separador === id
                      ? "border-blue-600 text-blue-700"
                      : "border-transparent text-slate-500 hover:text-slate-800"
                  }`}
                >
                  <Icone className="size-4" aria-hidden />
                  {rotulo}
                </button>
              ))}
            </div>
            {lista && <span className="pb-2 text-xs text-slate-500">{plural(lista.total, "pergunta", "perguntas")}</span>}
          </div>

          {!lista ? (
            <Carregando texto="A carregar perguntas…" />
          ) : lista.perguntas.length === 0 ? (
            <EstadoVazio
              icone={separador === "sem-resposta" ? BadgeCheck : MessageSquarePlus}
              titulo={separador === "sem-resposta" ? "Todas as perguntas têm resposta" : "Ainda não há perguntas"}
            >
              {separador === "sem-resposta" ? "Bom trabalho, mentores!" : "Sê a primeira pessoa a perguntar sobre este curso."}
            </EstadoVazio>
          ) : (
            <div className="space-y-3">
              {lista.perguntas.map((p) => (
                <CartaoPergunta key={p._id} pergunta={p} onAlterada={atualizarPergunta} />
              ))}
              {lista.pagina < lista.totalPaginas && (
                <div className="pt-2 text-center">
                  <Botao variante="secundario" onClick={carregarMais} aCarregar={aCarregarMais}>
                    Ver mais perguntas
                  </Botao>
                </div>
              )}
            </div>
          )}
        </div>

        <aside className="space-y-4">
          <Cartao className="p-5">
            <h2 className="flex items-center gap-2 font-semibold">
              <BadgeCheck className="size-5 text-blue-700" aria-hidden />
              Mentores deste curso
            </h2>
            {curso.mentores.length === 0 ? (
              <p className="mt-3 text-sm text-slate-500">Ainda não há mentores verificados neste curso.</p>
            ) : (
              <ul className="mt-4 space-y-3">
                {curso.mentores.map((m) => (
                  <li key={m._id} className="flex items-center gap-3">
                    <Avatar nome={m.nome} mentor />
                    <div>
                      <p className="text-sm font-semibold text-slate-900">{m.nome}</p>
                      {m.anoCurricular && <p className="text-xs text-slate-500">{m.anoCurricular}.º ano</p>}
                    </div>
                  </li>
                ))}
              </ul>
            )}
            {!utilizador && (
              <Link
                to="/registo?papel=mentor"
                className="mt-4 block rounded-lg bg-orange-50 px-3 py-2 text-center text-sm font-semibold text-orange-800 hover:bg-orange-100"
              >
                És aluno deste curso? Torna-te mentor
              </Link>
            )}
          </Cartao>

          <div className="flex gap-3 rounded-2xl border border-blue-100 bg-blue-50 p-4 text-sm text-slate-700">
            <Info className="mt-0.5 size-4 shrink-0 text-blue-700" aria-hidden />
            <p>
              As respostas refletem a experiência pessoal dos estudantes. Para prazos, vagas e planos de estudo,
              consulta sempre a informação oficial do IPVC.
            </p>
          </div>
        </aside>
      </div>
    </>
  );
}
