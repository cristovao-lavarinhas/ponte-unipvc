import { useState } from "react";
import { useNavigate } from "react-router";
import { ThumbsUp } from "lucide-react";
import { api } from "../api/cliente";
import { useSessao } from "../contexto/Sessao";

// Botão "Útil" para perguntas e respostas. `caminho` é /api/perguntas/:id ou /api/respostas/:id.
export default function BotaoVoto({ caminho, votos, votada, autorId, onAlterado, compacto = false }) {
  const { utilizador } = useSessao();
  const navigate = useNavigate();
  const [aEnviar, setAEnviar] = useState(false);
  const proprio = utilizador && String(utilizador._id) === String(autorId);
  const porConfirmar = utilizador && !utilizador.emailVerificado;

  async function alternar() {
    if (!utilizador) return navigate(`/entrar?voltar=${encodeURIComponent(location.pathname)}`);
    setAEnviar(true);
    try {
      const r = await api(`${caminho}/voto`, { metodo: votada ? "DELETE" : "POST" });
      onAlterado(r);
    } catch (err) {
      if (err.status === 409) onAlterado({ votos, votada: true });
    } finally {
      setAEnviar(false);
    }
  }

  const titulo = proprio
    ? "Não podes votar no que escreveste"
    : porConfirmar
      ? "Confirma o teu email para poderes votar"
      : votada
        ? "Retirar voto"
        : "Marcar como útil";
  const ativo = votada ? "border-blue-200 bg-blue-50 text-blue-700" : "border-slate-200 bg-superficie text-slate-600 hover:border-slate-300 hover:bg-slate-50";

  if (compacto) {
    return (
      <button
        onClick={alternar}
        disabled={aEnviar || proprio || porConfirmar}
        title={titulo}
        aria-pressed={Boolean(votada)}
        className={`flex w-12 shrink-0 flex-col items-center gap-0.5 rounded-xl border py-2 text-xs font-bold transition-colors disabled:cursor-not-allowed disabled:opacity-60 ${ativo}`}
      >
        <ThumbsUp className={`size-4 ${votada ? "fill-current" : ""}`} aria-hidden />
        {votos}
      </button>
    );
  }

  return (
    <button
      onClick={alternar}
      disabled={aEnviar || proprio || porConfirmar}
      title={titulo}
      aria-pressed={Boolean(votada)}
      className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-sm font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-60 ${ativo}`}
    >
      <ThumbsUp className={`size-4 ${votada ? "fill-current" : ""}`} aria-hidden />
      Útil
      <span className="rounded-full bg-superficie/70 px-1.5 text-xs">{votos}</span>
    </button>
  );
}
