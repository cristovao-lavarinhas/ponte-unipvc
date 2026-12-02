import { useCallback, useEffect, useState } from "react";
import { Link, useLocation, useParams } from "react-router";
import {
  Bell,
  BellOff,
  ChevronRight,
  CircleCheck,
  CircleHelp,
  Hourglass,
  MessageSquarePlus,
  PenLine,
  ShieldAlert,
} from "lucide-react";
import { api } from "../api/cliente";
import { useEvento, useSala } from "../api/tempoReal";
import { useSessao } from "../contexto/Sessao";
import { NOMES_TEMAS, plural, tempoRelativo } from "../utils/formatar";
import BotaoVoto from "../componentes/BotaoVoto";
import { BotaoDenunciar, PainelDenuncia, useDenuncia } from "../componentes/Denunciar";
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
  MentorVerificado,
} from "../componentes/ui";

function FormResposta({ perguntaId, complementoDe, onCriada, onCancelar }) {
  const [texto, setTexto] = useState("");
  const [erro, setErro] = useState(null);
  const [aEnviar, setAEnviar] = useState(false);

  async function enviar(e) {
    e.preventDefault();
    setErro(null);
    setAEnviar(true);
    try {
      const resposta = await api(`/api/perguntas/${perguntaId}/respostas`, {
        metodo: "POST",
        corpo: { texto: texto.trim(), ...(complementoDe ? { complementoDe } : {}) },
      });
      setTexto("");
      onCriada(resposta);
    } catch (err) {
      setErro(err.message);
    } finally {
      setAEnviar(false);
    }
  }

  return (
    <form onSubmit={enviar} className="space-y-3">
      <textarea
        value={texto}
        onChange={(e) => setTexto(e.target.value)}
        required
        maxLength={3000}
        rows={complementoDe ? 3 : 5}
        placeholder={
          complementoDe
            ? "Acrescenta a tua experiência a esta resposta…"
            : "Conta como é na prática: organização do tempo, dicas, o que gostavas de ter sabido…"
        }
        className={classesInput}
        aria-label={complementoDe ? "Texto do complemento" : "Texto da resposta"}
      />
      <MensagemErro>{erro}</MensagemErro>
      <div className="flex flex-wrap items-center gap-2">
        <Botao type="submit" aCarregar={aEnviar}>
          {complementoDe ? "Publicar complemento" : "Publicar resposta"}
        </Botao>
        {onCancelar && (
          <Botao type="button" variante="fantasma" onClick={onCancelar}>
            Cancelar
          </Botao>
        )}
        <span className="text-xs text-slate-500">{texto.length}/3000</span>
      </div>
    </form>
  );
}

function CartaoResposta({ resposta, perguntaId, podeResponder, podeDenunciar, onCriada, onVoto, complemento }) {
  const [aComplementar, setAComplementar] = useState(false);
  const denuncia = useDenuncia();
  const autor = resposta.autor;
  const denunciavel = podeDenunciar(autor);

  return (
    <div
      className={`${
        complemento ? "rounded-xl border border-slate-200 bg-slate-50 p-4" : "rounded-2xl border border-slate-200 bg-superficie p-5 shadow-sm"
      } ${resposta.nova ? "acabou-de-chegar" : ""}`}
    >
      <div className="flex items-start gap-3">
        <Avatar nome={autor?.nome} mentor={autor?.papel === "mentor"} tamanho={complemento ? "sm" : "md"} />
        <div className="min-w-0">
          <p className="flex flex-wrap items-center gap-2">
            <span className="font-semibold text-slate-900">{autor?.nome}</span>
            {autor?.papel === "mentor" && <MentorVerificado />}
            {complemento && <Etiqueta>Complemento</Etiqueta>}
            {resposta.nova && <Etiqueta cor="laranja">Nova</Etiqueta>}
          </p>
          <p className="text-xs text-slate-500">
            {autor?.anoCurricular ? `${autor.anoCurricular}.º ano · ` : ""}
            {tempoRelativo(resposta.createdAt)}
          </p>
        </div>
      </div>

      <p className="mt-3 whitespace-pre-line text-slate-800">{resposta.texto}</p>

      <div className="mt-4 flex flex-wrap items-center gap-3">
        <BotaoVoto
          caminho={`/api/respostas/${resposta._id}`}
          votos={resposta.votos}
          votada={resposta.votada}
          autorId={autor?._id}
          onAlterado={(r) => onVoto({ _id: resposta._id, ...r })}
        />
        {!complemento && podeResponder && !aComplementar && (
          <button
            onClick={() => setAComplementar(true)}
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-blue-700 hover:underline"
          >
            <PenLine className="size-4" aria-hidden />
            Complementar resposta
          </button>
        )}
        {denunciavel && (
          <span className="ml-auto">
            <BotaoDenunciar denuncia={denuncia} />
          </span>
        )}
      </div>

      {denunciavel && (
        <PainelDenuncia
          denuncia={denuncia}
          caminho={`/api/respostas/${resposta._id}`}
          alvo={complemento ? "este complemento" : "esta resposta"}
        />
      )}

      {aComplementar && (
        <div className="mt-4">
          <FormResposta
            perguntaId={perguntaId}
            complementoDe={resposta._id}
            onCancelar={() => setAComplementar(false)}
            onCriada={(r) => {
              setAComplementar(false);
              onCriada(r);
            }}
          />
        </div>
      )}

      {resposta.complementos?.length > 0 && (
        <div className="mt-4 space-y-3 border-l-2 border-blue-100 pl-4">
          {resposta.complementos.map((c) => (
            <CartaoResposta
              key={c._id}
              complemento
              resposta={c}
              perguntaId={perguntaId}
              podeResponder={false}
              podeDenunciar={podeDenunciar}
              onCriada={onCriada}
              onVoto={onVoto}
            />
          ))}
        </div>
      )}
    </div>
  );
}

// Aplica uma alteração a uma resposta, esteja ela no topo ou dentro dos complementos.
function alterarResposta(respostas, id, alterar) {
  return respostas.map((r) =>
    r._id === id ? alterar(r) : { ...r, complementos: r.complementos.map((c) => (c._id === id ? alterar(c) : c)) }
  );
}

export default function Pergunta() {
  const { id } = useParams();
  const location = useLocation();
  const { utilizador } = useSessao();
  const [pergunta, setPergunta] = useState(null);
  const [erro, setErro] = useState(null);
  const [removida, setRemovida] = useState(false);
  const [aSeguir, setASeguir] = useState(false);
  const denunciaPergunta = useDenuncia();

  useSala("pergunta", id);

  const carregar = useCallback(() => {
    setErro(null);
    setRemovida(false);
    return api(`/api/perguntas/${id}`)
      .then(setPergunta)
      .catch((err) => setErro(err.status === 404 || err.status === 400 ? "Esta pergunta não existe ou foi removida." : err.message));
  }, [id]);

  // Recarrega também quando a sessão muda (para saber se já votou / segue).
  useEffect(() => {
    carregar();
  }, [carregar, utilizador?._id]);

  const adicionarResposta = useCallback((r) => {
    setPergunta((p) => {
      if (!p) return p;
      const existe = p.respostas.some((x) => x._id === r._id || x.complementos.some((c) => c._id === r._id));
      if (existe) return p;
      const nova = { ...r, nova: true };
      if (r.complementoDe) {
        return {
          ...p,
          respostas: p.respostas.map((x) =>
            x._id === r.complementoDe ? { ...x, complementos: [...x.complementos, nova] } : x
          ),
        };
      }
      return { ...p, respostas: [...p.respostas, { ...nova, complementos: [] }] };
    });
  }, []);

  const atualizarResposta = useCallback(
    (alteracao) =>
      setPergunta((p) => p && { ...p, respostas: alterarResposta(p.respostas, alteracao._id, (r) => ({ ...r, ...alteracao })) }),
    []
  );

  // Tempo real
  useEvento("resposta:nova", adicionarResposta);
  useEvento("resposta:atualizada", atualizarResposta);
  useEvento("resposta:removida", ({ _id }) =>
    setPergunta(
      (p) =>
        p && {
          ...p,
          respostas: p.respostas
            .filter((r) => r._id !== _id)
            .map((r) => ({ ...r, complementos: r.complementos.filter((c) => c._id !== _id) })),
        }
    )
  );
  useEvento("pergunta:atualizada", (alteracao) => {
    if (alteracao._id === id) setPergunta((p) => p && { ...p, ...alteracao });
  });
  useEvento("pergunta:removida", ({ _id }) => _id === id && setRemovida(true));
  useEvento("conteudo:reposto", () => carregar());

  async function alternarSeguir() {
    setASeguir(true);
    try {
      const r = await api(`/api/perguntas/${id}/seguir`, { metodo: pergunta.seguida ? "DELETE" : "POST" });
      setPergunta((p) => ({ ...p, seguida: r.seguida }));
    } finally {
      setASeguir(false);
    }
  }

  if (removida) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-16">
        <EstadoVazio icone={ShieldAlert} titulo="Esta pergunta foi removida pela moderação">
          <Link to="/" className="font-semibold text-blue-700 hover:underline">
            Voltar aos cursos
          </Link>
        </EstadoVazio>
      </div>
    );
  }
  if (erro) {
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
  if (!pergunta) return <Carregando />;

  const curso = pergunta.curso;
  const eMentorDoCurso =
    utilizador?.papel === "mentor" && String(utilizador.curso?._id ?? utilizador.curso) === String(curso._id);
  const podeResponder = eMentorDoCurso && utilizador.emailVerificado;
  const podeDenunciar = (autor) =>
    Boolean(utilizador?.emailVerificado) && String(autor?._id) !== String(utilizador._id);
  const respondida = pergunta.numRespostas > 0;

  return (
    <div className="mx-auto max-w-4xl px-4 py-6 sm:px-6 lg:px-8">
      <nav className="flex flex-wrap items-center gap-1 text-sm text-slate-500" aria-label="Navegação estrutural">
        <Link to="/" className="hover:text-slate-900">
          Cursos
        </Link>
        <ChevronRight className="size-4" aria-hidden />
        <Link to={`/cursos/${curso.slug}`} className="font-medium text-slate-700 hover:text-slate-900">
          {curso.nome}
        </Link>
        <ChevronRight className="size-4" aria-hidden />
        <span className="line-clamp-1 max-w-xs">{pergunta.titulo}</span>
      </nav>

      <Cartao className="mt-4 p-5 sm:p-7">
        <div className="flex flex-wrap items-center gap-2">
          <Etiqueta>{curso.escola}</Etiqueta>
          {pergunta.tema && pergunta.tema !== "outro" && <Etiqueta cor="azul">{NOMES_TEMAS[pergunta.tema]}</Etiqueta>}
          {respondida ? (
            <Etiqueta cor="verde">
              <CircleCheck className="size-3.5" aria-hidden />
              Respondida por mentores
            </Etiqueta>
          ) : (
            <Etiqueta cor="laranja">
              <Hourglass className="size-3.5" aria-hidden />
              À espera de resposta
            </Etiqueta>
          )}
        </div>
        <h1 className="mt-4 text-2xl font-bold tracking-tight sm:text-3xl">{pergunta.titulo}</h1>
        <div className="mt-4 flex items-center gap-3">
          <Avatar nome={pergunta.autor?.nome} mentor={pergunta.autor?.papel === "mentor"} />
          <div>
            <p className="font-semibold text-slate-900">{pergunta.autor?.nome}</p>
            <p className="text-sm text-slate-500">
              {tempoRelativo(pergunta.createdAt)} · {plural(pergunta.numRespostas, "resposta", "respostas")}
            </p>
          </div>
        </div>
        {pergunta.texto && <p className="mt-5 whitespace-pre-line text-lg text-slate-700">{pergunta.texto}</p>}

        <div className="mt-6 flex flex-wrap items-center gap-2 border-t border-slate-100 pt-4">
          <BotaoVoto
            caminho={`/api/perguntas/${id}`}
            votos={pergunta.votos}
            votada={pergunta.votada}
            autorId={pergunta.autor?._id}
            onAlterado={(r) => setPergunta((p) => ({ ...p, ...r }))}
          />
          {utilizador ? (
            <Botao
              variante="secundario"
              className="py-1.5"
              onClick={alternarSeguir}
              aCarregar={aSeguir}
              disabled={!utilizador.emailVerificado}
              title={utilizador.emailVerificado ? undefined : "Confirma o teu email para poderes seguir perguntas"}
            >
              {pergunta.seguida ? <BellOff className="size-4" aria-hidden /> : <Bell className="size-4" aria-hidden />}
              {pergunta.seguida ? "Deixar de seguir" : "Seguir pergunta"}
            </Botao>
          ) : (
            <Link
              to={`/entrar?voltar=${encodeURIComponent(location.pathname)}`}
              className={classesBotao("secundario", "py-1.5")}
            >
              <Bell className="size-4" aria-hidden />
              Entrar para seguir
            </Link>
          )}
          {podeDenunciar(pergunta.autor) && (
            <span className="ml-auto">
              <BotaoDenunciar denuncia={denunciaPergunta} />
            </span>
          )}
        </div>
        {podeDenunciar(pergunta.autor) && (
          <PainelDenuncia denuncia={denunciaPergunta} caminho={`/api/perguntas/${id}`} alvo="esta pergunta" />
        )}
      </Cartao>

      <section className="mt-8">
        <h2 className="flex items-center gap-2 text-xl font-semibold">
          {plural(pergunta.numRespostas, "resposta", "respostas")}
          <span className="text-sm font-normal text-slate-500">· ordenadas pelas mais úteis</span>
        </h2>

        <div className="mt-4 space-y-4">
          {pergunta.respostas.length === 0 ? (
            <EstadoVazio icone={Hourglass} titulo="Ainda ninguém respondeu">
              Os mentores de {curso.nome} são avisados de novas perguntas. Segue a pergunta para saberes quando
              chegar uma resposta.
            </EstadoVazio>
          ) : (
            pergunta.respostas.map((r) => (
              <CartaoResposta
                key={r._id}
                resposta={r}
                perguntaId={id}
                podeResponder={podeResponder}
                podeDenunciar={podeDenunciar}
                onCriada={adicionarResposta}
                onVoto={atualizarResposta}
              />
            ))
          )}
        </div>
      </section>

      <section className="mt-8">
        {podeResponder ? (
          <Cartao className="p-5 sm:p-6">
            <h2 className="flex items-center gap-2 text-lg font-semibold">
              <MessageSquarePlus className="size-5 text-blue-700" aria-hidden />
              Responder como mentor
            </h2>
            <p className="mb-4 mt-1 text-sm text-slate-500">
              Partilha a tua experiência real em {curso.nome}. A resposta fica pública e visível para todos.
            </p>
            <FormResposta perguntaId={id} onCriada={adicionarResposta} />
          </Cartao>
        ) : eMentorDoCurso ? (
          <p className="rounded-xl bg-orange-50 p-4 text-sm text-orange-900">
            Confirma o teu email @ipvc.pt (aviso no topo da página) para poderes responder.
          </p>
        ) : (
          <p className="rounded-xl bg-slate-100 p-4 text-sm text-slate-600">
            Só os mentores verificados de {curso.nome} podem responder.{" "}
            {!utilizador && (
              <Link to="/registo?papel=mentor" className="font-semibold text-blue-700 hover:underline">
                És aluno deste curso? Torna-te mentor.
              </Link>
            )}
          </p>
        )}
      </section>
    </div>
  );
}
