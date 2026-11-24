import { useCallback, useState } from "react";
import { Link } from "react-router";
import { Bell, X } from "lucide-react";
import { useEvento } from "../api/tempoReal";

const DURACAO_MS = 10000;
let proximoId = 0;

function texto(n) {
  if (n.tipo === "nova-pergunta") return `Nova pergunta em ${n.curso.nome}`;
  if (n.complemento) return `${n.autor.nome} complementou uma resposta`;
  return `${n.autor.nome} respondeu a uma pergunta que segues`;
}

// Notificações em tempo real, mostradas como avisos no canto do ecrã.
export default function Notificacoes() {
  const [avisos, setAvisos] = useState([]);

  const fechar = useCallback((id) => setAvisos((a) => a.filter((x) => x.id !== id)), []);

  useEvento("notificacao", (n) => {
    const id = ++proximoId;
    setAvisos((a) => [...a.slice(-3), { id, ...n }]);
    setTimeout(() => fechar(id), DURACAO_MS);
  });

  return (
    <div
      className="pointer-events-none fixed bottom-4 right-4 z-50 flex w-[calc(100%-2rem)] max-w-sm flex-col gap-2"
      aria-live="polite"
    >
      {avisos.map((n) => (
        <div
          key={n.id}
          className="pointer-events-auto flex gap-3 rounded-xl border border-slate-200 bg-white p-4 shadow-lg"
        >
          <span className="mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-full bg-orange-100 text-orange-700">
            <Bell className="size-4" aria-hidden />
          </span>
          <div className="min-w-0 flex-1">
            <p className="text-sm font-semibold text-slate-900">{texto(n)}</p>
            <Link
              to={`/perguntas/${n.pergunta._id}`}
              onClick={() => fechar(n.id)}
              className="mt-0.5 line-clamp-2 text-sm text-blue-700 hover:underline"
            >
              {n.pergunta.titulo}
            </Link>
          </div>
          <button
            onClick={() => fechar(n.id)}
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
