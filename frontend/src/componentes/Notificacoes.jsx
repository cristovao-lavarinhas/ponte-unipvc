import { Link } from "react-router";
import { Bell, X } from "lucide-react";
import { textoNotificacao, useNotificacoes } from "../contexto/Notificacoes";

// Avisos temporários no canto do ecrã quando chega uma notificação em tempo real.
export default function Notificacoes() {
  const { avisos, fecharAviso, marcarLida } = useNotificacoes();

  return (
    <div
      className="pointer-events-none fixed bottom-4 right-4 z-50 flex w-[calc(100%-2rem)] max-w-sm flex-col gap-2"
      aria-live="polite"
    >
      {avisos.map((n) => (
        <div
          key={n._id}
          className="pointer-events-auto flex gap-3 rounded-xl border border-slate-200 bg-superficie p-4 shadow-lg"
        >
          <span className="mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-full bg-orange-100 text-orange-700">
            <Bell className="size-4" aria-hidden />
          </span>
          <div className="min-w-0 flex-1">
            <p className="text-sm font-semibold text-slate-900">{textoNotificacao(n)}</p>
            <Link
              to={`/perguntas/${n.pergunta._id}`}
              onClick={() => {
                fecharAviso(n._id);
                marcarLida(n._id);
              }}
              className="mt-0.5 line-clamp-2 text-sm text-blue-700 hover:underline"
            >
              {n.pergunta.titulo}
            </Link>
          </div>
          <button
            onClick={() => fecharAviso(n._id)}
            className="self-start rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
            aria-label="Fechar aviso"
          >
            <X className="size-4" />
          </button>
        </div>
      ))}
    </div>
  );
}
