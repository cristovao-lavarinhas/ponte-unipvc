import { useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router";
import { useSessao } from "../contexto/Sessao";
import { Botao, Campo, Cartao, classesInput, MensagemErro } from "../componentes/ui";

// Só aceita caminhos internos em ?voltar= (evita redirecionar para outros sites).
export function destinoSeguro(valor) {
  return valor && valor.startsWith("/") && !valor.startsWith("//") ? valor : "/";
}

export default function Entrar() {
  const { entrar } = useSessao();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [erro, setErro] = useState(null);
  const [aEnviar, setAEnviar] = useState(false);
  const voltar = destinoSeguro(params.get("voltar"));

  async function enviar(e) {
    e.preventDefault();
    setErro(null);
    setAEnviar(true);
    try {
      await entrar(email.trim(), password);
      navigate(voltar, { replace: true });
    } catch (err) {
      setErro(err.message);
    } finally {
      setAEnviar(false);
    }
  }

  return (
    <div className="mx-auto max-w-md px-4 py-12">
      <Cartao className="p-6 sm:p-8">
        <h1 className="text-2xl font-bold tracking-tight">Entrar</h1>
        <p className="mt-1 text-slate-500">Bem-vindo de volta à Ponte UNIPVC.</p>
        <form onSubmit={enviar} className="mt-6 space-y-4">
          <Campo rotulo="Email">
            <input
              type="email"
              autoComplete="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className={classesInput}
            />
          </Campo>
          <Campo rotulo="Password">
            <input
              type="password"
              autoComplete="current-password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className={classesInput}
            />
          </Campo>
          <MensagemErro>{erro}</MensagemErro>
          <Botao type="submit" aCarregar={aEnviar} className="w-full">
            Entrar
          </Botao>
        </form>
        <p className="mt-6 text-center text-sm text-slate-500">
          Ainda não tens conta?{" "}
          <Link to={`/registo?voltar=${encodeURIComponent(voltar)}`} className="font-semibold text-blue-700 hover:underline">
            Regista-te
          </Link>
        </p>
      </Cartao>
    </div>
  );
}
