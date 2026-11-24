import { useEffect, useRef, useState } from "react";
import { Link, useSearchParams } from "react-router";
import { CircleCheck, CircleX } from "lucide-react";
import { api } from "../api/cliente";
import { useSessao } from "../contexto/Sessao";
import { Cartao, Carregando, classesBotao } from "../componentes/ui";

// Página aberta pelo link de confirmação enviado aos mentores.
export default function VerificarEmail() {
  const [params] = useSearchParams();
  const { recarregar, utilizador } = useSessao();
  const [estado, setEstado] = useState("a verificar");
  const pedido = useRef(false);

  useEffect(() => {
    // O link só pode ser usado uma vez: evita o segundo pedido do modo estrito do React.
    if (pedido.current) return;
    pedido.current = true;
    api(`/api/auth/verificar-email?token=${encodeURIComponent(params.get("token") || "")}`)
      .then((r) => {
        setEstado({ ok: r.mensagem });
        recarregar().catch(() => {});
      })
      .catch((err) => setEstado({ erro: err.message }));
  }, [params, recarregar]);

  if (estado === "a verificar") return <Carregando texto="A confirmar o email…" />;

  // O link só funciona uma vez. Se a página for recarregada depois de confirmar,
  // não se mostra erro a quem já tem o email confirmado.
  const resultado =
    estado.erro && utilizador?.emailVerificado
      ? { ok: "O teu email já está confirmado. Já podes responder a perguntas." }
      : estado;

  return (
    <div className="mx-auto max-w-md px-4 py-12">
      <Cartao className="p-8 text-center">
        {resultado.ok ? (
          <CircleCheck className="mx-auto size-12 text-emerald-600" aria-hidden />
        ) : (
          <CircleX className="mx-auto size-12 text-red-600" aria-hidden />
        )}
        <h1 className="mt-4 text-xl font-bold">{resultado.ok ? "Email confirmado" : "Não foi possível confirmar"}</h1>
        <p className="mt-2 text-slate-600">{resultado.ok || resultado.erro}</p>
        <Link to="/" className={classesBotao("primario", "mt-6")}>
          Ir para a página inicial
        </Link>
      </Cartao>
    </div>
  );
}
