import { useCallback, useEffect, useState } from "react";
import { Link, Navigate } from "react-router";
import { CircleCheck, EyeOff, Flag, ShieldCheck, ShieldOff, Undo2 } from "lucide-react";
import { api } from "../api/cliente";
import { useSessao } from "../contexto/Sessao";
import { useEvento } from "../api/tempoReal";
import { Botao, Carregando, Cartao, EstadoVazio, Etiqueta, MensagemErro, classesBotao } from "../componentes/ui";
import { NOMES_MOTIVOS, plural, tempoRelativo } from "../utils/formatar";
import { podeModerar, temEmailAluno } from "../utils/moderacao";

// Nos URLs da API usa-se o plural.
const CAMINHO_TIPO = { Pergunta: "perguntas", Resposta: "respostas" };
const NOMES_PAPEL = { candidato: "Candidato", mentor: "Mentor", moderador: "Moderador" };
const chave = (tipoAlvo, alvo) => `${tipoAlvo}:${alvo}`;

function ligacaoNoSite(tipoAlvo, conteudo) {
  if (tipoAlvo === "Pergunta") return `/perguntas/${conteudo._id}`;
  const pergunta = conteudo.pergunta?._id ?? conteudo.pergunta;
  return pergunta ? `/perguntas/${pergunta}` : null;
}

// Etiqueta do tipo de conteúdo e, para respostas, a pergunta a que pertencem.
function TipoConteudo({ tipoAlvo, conteudo }) {
  const complemento = tipoAlvo === "Resposta" && conteudo?.complementoDe;
  return (
    <div className="flex flex-wrap items-center gap-2">
      <Etiqueta cor={tipoAlvo === "Pergunta" ? "azul" : "cinza"}>
        {complemento ? "Complemento" : tipoAlvo}
      </Etiqueta>
      {conteudo?.curso?.nome && <span className="text-xs font-medium text-slate-500">{conteudo.curso.nome}</span>}
    </div>
  );
}

// Texto do conteúdo denunciado, tal como foi publicado.
function Conteudo({ tipoAlvo, conteudo }) {
  if (!conteudo) {
    return <p className="mt-3 text-sm italic text-slate-500">Este conteúdo já não existe.</p>;
  }
  return (
    <div className="mt-3">
      {tipoAlvo === "Pergunta" ? (
        <h2 className="font-semibold text-slate-900">{conteudo.titulo}</h2>
      ) : (
        conteudo.pergunta?.titulo && (
          <p className="text-xs text-slate-500">
            Resposta a <span className="font-medium text-slate-700">«{conteudo.pergunta.titulo}»</span>
          </p>
        )
      )}
      <p className="mt-1.5 whitespace-pre-line text-sm text-slate-700">{conteudo.texto}</p>
    </div>
  );
}

// O moderador vê o nome completo e o email do autor (decisão registada em decisoes.md).
function Autor({ autor, criadoEm }) {
  if (!autor) return null;
  return (
    <p className="mt-3 text-xs text-slate-500">
      Publicado por <span className="font-semibold text-slate-700">{autor.nome}</span> ({autor.email}) ·{" "}
      {NOMES_PAPEL[autor.papel] ?? autor.papel} · {tempoRelativo(criadoEm)}
    </p>
  );
}

function CartaoDenuncia({ item, onDecidido }) {
  const { tipoAlvo, alvo, conteudo, numDenuncias, motivos, denuncias, primeiraDenunciaEm } = item;
  const [aDecidir, setADecidir] = useState(null);
  const [erro, setErro] = useState(null);
  const ligacao = conteudo && ligacaoNoSite(tipoAlvo, conteudo);

  async function decidir(acao) {
    setADecidir(acao);
    setErro(null);
    try {
      await api(`/api/moderacao/${CAMINHO_TIPO[tipoAlvo]}/${alvo}/${acao}`, { metodo: "POST" });
      onDecidido(item, acao);
    } catch (err) {
      setErro(err.message);
      setADecidir(null);
    }
  }

  return (
    <Cartao className="p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <TipoConteudo tipoAlvo={tipoAlvo} conteudo={conteudo} />
        <span className="text-xs text-slate-500">Primeira denúncia {tempoRelativo(primeiraDenunciaEm)}</span>
      </div>

      <Conteudo tipoAlvo={tipoAlvo} conteudo={conteudo} />
      <Autor autor={conteudo?.autor} criadoEm={conteudo?.createdAt} />

      <div className="mt-4 rounded-xl bg-orange-50 p-3">
        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-orange-900">
            <Flag className="size-4" aria-hidden />
            {plural(numDenuncias, "denúncia", "denúncias")}
          </span>
          {Object.entries(motivos).map(([motivo, n]) => (
            <Etiqueta key={motivo} cor="laranja">
              {NOMES_MOTIVOS[motivo] ?? motivo}
              {n > 1 && ` ×${n}`}
            </Etiqueta>
          ))}
        </div>
        {denuncias.some((d) => d.descricao) && (
          <ul className="mt-2 space-y-1.5">
            {denuncias
              .filter((d) => d.descricao)
              .map((d) => (
                <li key={d._id} className="text-sm text-slate-700">
                  «{d.descricao}» <span className="text-xs text-slate-500">· {tempoRelativo(d.createdAt)}</span>
                </li>
              ))}
          </ul>
        )}
      </div>

      <div className="mt-4 flex flex-wrap items-center gap-2">
        <Botao
          variante="perigo"
          onClick={() => decidir("ocultar")}
          aCarregar={aDecidir === "ocultar"}
          disabled={Boolean(aDecidir) || !conteudo}
        >
          <EyeOff className="size-4" aria-hidden />
          Ocultar
        </Botao>
        <Botao
          variante="secundario"
          onClick={() => decidir("manter")}
          aCarregar={aDecidir === "manter"}
          disabled={Boolean(aDecidir) || !conteudo}
        >
          <ShieldCheck className="size-4" aria-hidden />
          Manter visível
        </Botao>
        {ligacao && (
          <Link to={ligacao} className="ml-auto text-sm font-semibold text-blue-700 hover:underline">
            Ver no site
          </Link>
        )}
      </div>
      {erro && (
        <div className="mt-3">
          <MensagemErro>{erro}</MensagemErro>
        </div>
      )}
    </Cartao>
  );
}

function CartaoOculto({ tipoAlvo, conteudo, onReposto }) {
  const [aRepor, setARepor] = useState(false);
  const [erro, setErro] = useState(null);

  async function repor() {
    setARepor(true);
    setErro(null);
    try {
      await api(`/api/moderacao/${CAMINHO_TIPO[tipoAlvo]}/${conteudo._id}/repor`, { metodo: "POST" });
      onReposto(tipoAlvo, conteudo._id);
    } catch (err) {
      setErro(err.message);
      setARepor(false);
    }
  }

  return (
    <Cartao className="p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <TipoConteudo tipoAlvo={tipoAlvo} conteudo={conteudo} />
        <span className="text-xs text-slate-500">
          Ocultado {conteudo.ocultadaPor?.nome ? `por ${conteudo.ocultadaPor.nome} ` : ""}
          {tempoRelativo(conteudo.ocultadaEm)}
        </span>
      </div>
      <Conteudo tipoAlvo={tipoAlvo} conteudo={conteudo} />
      <Autor autor={conteudo.autor} criadoEm={conteudo.createdAt} />
      <div className="mt-4">
        <Botao variante="secundario" onClick={repor} aCarregar={aRepor}>
          <Undo2 className="size-4" aria-hidden />
          Repor
        </Botao>
      </div>
      {erro && (
        <div className="mt-3">
          <MensagemErro>{erro}</MensagemErro>
        </div>
      )}
    </Cartao>
  );
}

function PainelModeracao({ cursoModerado }) {
  const [separador, setSeparador] = useState("fila");
  const [fila, setFila] = useState(null);
  const [ocultos, setOcultos] = useState(null);
  const [erro, setErro] = useState(null);
  const [aCarregarMais, setACarregarMais] = useState(false);
  const [aviso, setAviso] = useState(null);

  const carregarFila = useCallback(async () => {
    try {
      setFila(await api("/api/moderacao/fila"));
      setErro(null);
    } catch (err) {
      setErro(err.message);
    }
  }, []);

  const carregarOcultos = useCallback(async () => {
    try {
      const { perguntas, respostas } = await api("/api/moderacao/ocultos");
      // Perguntas e respostas numa só lista, as ocultadas mais recentemente primeiro.
      const lista = [
        ...perguntas.map((c) => ({ tipoAlvo: "Pergunta", conteudo: c })),
        ...respostas.map((c) => ({ tipoAlvo: "Resposta", conteudo: c })),
      ].sort((a, b) => new Date(b.conteudo.ocultadaEm) - new Date(a.conteudo.ocultadaEm));
      setOcultos(lista);
      setErro(null);
    } catch (err) {
      setErro(err.message);
    }
  }, []);

  useEffect(() => {
    carregarFila();
  }, [carregarFila]);

  useEffect(() => {
    if (separador === "ocultos") carregarOcultos();
  }, [separador, carregarOcultos]);

  async function carregarMais() {
    setACarregarMais(true);
    try {
      const seguinte = await api(`/api/moderacao/fila?pagina=${fila.pagina + 1}`);
      setFila((f) => {
        const vistos = new Set(f.itens.map((i) => chave(i.tipoAlvo, i.alvo)));
        return { ...seguinte, itens: [...f.itens, ...seguinte.itens.filter((i) => !vistos.has(chave(i.tipoAlvo, i.alvo)))] };
      });
    } catch (err) {
      setErro(err.message);
    } finally {
      setACarregarMais(false);
    }
  }

  // Tira um conteúdo da fila (decidido aqui ou por outro moderador).
  const retirarDaFila = useCallback((tipoAlvo, alvo) => {
    setFila((f) => {
      if (!f) return f;
      const itens = f.itens.filter((i) => chave(i.tipoAlvo, i.alvo) !== chave(tipoAlvo, alvo));
      return itens.length === f.itens.length ? f : { ...f, itens, total: f.total - 1 };
    });
  }, []);

  function aoDecidir(item, acao) {
    retirarDaFila(item.tipoAlvo, item.alvo);
    const nome = item.tipoAlvo === "Pergunta" ? "Pergunta" : "Resposta";
    setAviso(acao === "ocultar" ? `${nome} ocultada. Podes repô-la no separador "Ocultados".` : `${nome} mantida visível.`);
  }

  function aoRepor(tipoAlvo, id) {
    setOcultos((lista) => lista?.filter((o) => !(o.tipoAlvo === tipoAlvo && o.conteudo._id === id)));
    setAviso(`${tipoAlvo} reposta. Voltou a estar visível no site.`);
  }

  // Tempo real: novas denúncias atualizam a fila; decisões de outros moderadores retiram-na.
  useEvento("moderacao:nova-denuncia", () => carregarFila());
  useEvento("moderacao:resolvida", ({ tipoAlvo, alvo, decisao }) => {
    if (decisao !== "repor") retirarDaFila(tipoAlvo, alvo);
    if (ocultos) carregarOcultos();
  });

  const separadores = [
    { id: "fila", rotulo: "Denúncias pendentes", icone: Flag, contador: fila?.total },
    { id: "ocultos", rotulo: "Ocultados", icone: EyeOff },
  ];

  return (
    <div className="mx-auto max-w-4xl px-4 py-8 sm:px-6 lg:px-8">
      <h1 className="text-2xl font-bold tracking-tight text-slate-900">
        Moderação{cursoModerado ? ` · ${cursoModerado.nome}` : ""}
      </h1>
      <p className="mt-1 text-slate-500">
        {cursoModerado ? "Vês só as denúncias sobre este curso. " : ""}
        Decide sobre os conteúdos denunciados. Ocultar retira o conteúdo do site; é sempre possível repô-lo.
      </p>

      <div className="mt-6 flex gap-1 border-b border-slate-200" role="tablist">
        {separadores.map(({ id, rotulo, icone: Icone, contador }) => (
          <button
            key={id}
            role="tab"
            aria-selected={separador === id}
            onClick={() => {
              setSeparador(id);
              setAviso(null);
            }}
            className={`-mb-px inline-flex items-center gap-1.5 border-b-2 px-3 py-2.5 text-sm font-semibold transition ${
              separador === id ? "border-blue-600 text-blue-700" : "border-transparent text-slate-500 hover:text-slate-800"
            }`}
          >
            <Icone className="size-4" aria-hidden />
            {rotulo}
            {contador > 0 && (
              <span className="rounded-full bg-orange-500 px-1.5 py-0.5 text-xs leading-none text-white">{contador}</span>
            )}
          </button>
        ))}
      </div>

      <div className="mt-6 space-y-4">
        {aviso && (
          <div
            className="flex items-start gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2.5 text-sm text-emerald-800"
            role="status"
          >
            <CircleCheck className="mt-0.5 size-4 shrink-0" aria-hidden />
            <span>{aviso}</span>
          </div>
        )}
        <MensagemErro>{erro}</MensagemErro>

        {separador === "fila" &&
          (!fila ? (
            <Carregando texto="A carregar denúncias…" />
          ) : fila.itens.length === 0 ? (
            <EstadoVazio icone={ShieldCheck} titulo="Não há denúncias pendentes">
              As novas denúncias aparecem aqui automaticamente.
            </EstadoVazio>
          ) : (
            <>
              {fila.itens.map((item) => (
                <CartaoDenuncia key={chave(item.tipoAlvo, item.alvo)} item={item} onDecidido={aoDecidir} />
              ))}
              {fila.pagina < fila.totalPaginas && (
                <div className="text-center">
                  <Botao variante="secundario" onClick={carregarMais} aCarregar={aCarregarMais}>
                    Ver mais
                  </Botao>
                </div>
              )}
            </>
          ))}

        {separador === "ocultos" &&
          (!ocultos ? (
            <Carregando texto="A carregar conteúdos ocultados…" />
          ) : ocultos.length === 0 ? (
            <EstadoVazio icone={EyeOff} titulo="Não há conteúdos ocultados" />
          ) : (
            ocultos.map(({ tipoAlvo, conteudo }) => (
              <CartaoOculto
                key={chave(tipoAlvo, conteudo._id)}
                tipoAlvo={tipoAlvo}
                conteudo={conteudo}
                onReposto={aoRepor}
              />
            ))
          ))}
      </div>
    </div>
  );
}

// Só os moderadores têm acesso; os outros veem uma mensagem.
export default function Moderacao() {
  const { utilizador, carregando } = useSessao();

  if (carregando) return <Carregando />;
  if (!utilizador) return <Navigate to="/entrar?voltar=/moderacao" replace />;
  if (!podeModerar(utilizador)) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-16">
        <EstadoVazio icone={ShieldOff} titulo="Esta página é só para moderadores">
          {temEmailAluno(utilizador) ? (
            <Link to="/moderador" className={classesBotao("primario", "mt-2")}>
              Inscrever-me como moderador
            </Link>
          ) : (
            <Link to="/" className={classesBotao("secundario", "mt-2")}>
              Voltar à página inicial
            </Link>
          )}
        </EstadoVazio>
      </div>
    );
  }
  return <PainelModeracao cursoModerado={utilizador.moderaCurso} />;
}
