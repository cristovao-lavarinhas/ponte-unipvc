import { useEffect, useRef, useState } from "react";
import { Link } from "react-router";
import { Bell, BellOff, CheckCheck, MessageSquareReply, MessageSquarePlus } from "lucide-react";
import { textoNotificacao, useNotificacoes } from "../contexto/Notificacoes";
import { tempoRelativo } from "../utils/formatar";
import { classesBotao } from "./ui";

const ICONES = {
  "nova-resposta": MessageSquareReply,
  complemento: MessageSquareReply,
  "nova-pergunta": MessageSquarePlus,
};

// Sino no cabeçalho: número de avisos por ler e a lista dos mais recentes.
// São só avisos sobre conteúdos públicos; não há mensagens privadas na plataforma.
export default function SinoNotificacoes() {
  const { notificacoes, naoLidas, marcarLida, marcarTodas, carregar } = useNotificacoes();
  const [aberto, setAberto] = useState(false);
  const zona = useRef(null);

  // Fecha ao clicar fora ou com Escape.
  useEffect(() => {
    if (!aberto) return;
    const clique = (e) => zona.current && !zona.current.contains(e.target) && setAberto(false);
    const tecla = (e) => e.key === "Escape" && setAberto(false);
    document.addEventListener("mousedown", clique);
    document.addEventListener("keydown", tecla);
    return () => {
      document.removeEventListener("mousedown", clique);
      document.removeEventListener("keydown", tecla);
    };
  }, [aberto]);

  function alternar() {
    if (!aberto) carregar().catch(() => {});
    setAberto(!aberto);
  }

  return (
    <div className="relative" ref={zona}>
      <button
        type="button"
        onClick={alternar}
        className={classesBotao("fantasma", "relative px-2.5")}
        aria-expanded={aberto}
        aria-label={naoLidas > 0 ? `Notificações (${naoLidas} por ler)` : "Notificações"}
        title="Notificações"
      >
        <Bell className="size-5" aria-hidden />
        {naoLidas > 0 && (
          <span className="absolute right-1 top-1 flex min-w-4.5 items-center justify-center rounded-full bg-orange-500 px-1 text-[10px] font-bold leading-4.5 text-white">
            {naoLidas > 9 ? "9+" : naoLidas}
          </span>
        )}
      </button>

      {aberto && (
        <div className="fixed inset-x-4 top-[4.5rem] z-40 overflow-hidden rounded-2xl border border-slate-200 bg-superficie shadow-xl sm:absolute sm:inset-x-auto sm:right-0 sm:top-full sm:mt-2 sm:w-96">
          <div className="flex items-center justify-between gap-2 border-b border-slate-100 px-4 py-3">
            <p className="font-semibold text-slate-900">Notificações</p>
            {naoLidas > 0 && (
              <button
                type="button"
                onClick={marcarTodas}
                className="inline-flex items-center gap-1 text-xs font-semibold text-blue-700 hover:underline"
              >
                <CheckCheck className="size-4" aria-hidden />
                Marcar todas como lidas
              </button>
            )}
          </div>

          {notificacoes.length === 0 ? (
            <div className="flex flex-col items-center gap-2 px-6 py-10 text-center">
              <BellOff className="size-7 text-slate-300" aria-hidden />
              <p className="text-sm font-semibold text-slate-700">Ainda não tens notificações</p>
              <p className="text-xs text-slate-500">
                Quando alguém responder a uma pergunta que segues, avisamos-te aqui.
              </p>
            </div>
          ) : (
            <ul className="max-h-[min(28rem,70vh)] divide-y divide-slate-100 overflow-y-auto">
              {notificacoes.map((n) => {
                const Icone = ICONES[n.tipo] || Bell;
                return (
                  <li key={n._id}>
                    <Link
                      to={`/perguntas/${n.pergunta._id}`}
                      onClick={() => {
                        setAberto(false);
                        if (!n.lida) marcarLida(n._id);
                      }}
                      className={`flex gap-3 px-4 py-3 transition-colors hover:bg-slate-50 ${n.lida ? "" : "bg-blue-50/60"}`}
                    >
                      <span
                        className={`mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-full ${
                          n.lida ? "bg-slate-100 text-slate-500" : "bg-blue-100 text-blue-700"
                        }`}
                      >
                        <Icone className="size-4" aria-hidden />
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className={`block text-sm ${n.lida ? "text-slate-600" : "font-semibold text-slate-900"}`}>
                          {textoNotificacao(n)}
                        </span>
                        <span className="mt-0.5 block truncate text-sm text-slate-500">«{n.pergunta.titulo}»</span>
                        <span className="mt-1 block text-xs text-slate-400">{tempoRelativo(n.criadaEm)}</span>
                      </span>
                      {!n.lida && <span className="mt-2 size-2 shrink-0 rounded-full bg-orange-500" aria-label="Por ler" />}
                    </Link>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}
