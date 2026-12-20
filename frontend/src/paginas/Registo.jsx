import { useState } from "react";
import { Link, Navigate, useSearchParams } from "react-router";
import { ArrowRight, BadgeCheck, MailCheck } from "lucide-react";
import { useSessao } from "../contexto/Sessao";
import { destinoSeguro } from "./Entrar";
import { Botao, Campo, Cartao, classesBotao, classesInput, MensagemErro } from "../componentes/ui";

function ConfirmarEmail({ email, link, enviado, voltar }) {
  return (
    <div className="text-center">
      <span className="mx-auto flex size-12 items-center justify-center rounded-full bg-blue-50 text-blue-700">
        <MailCheck className="size-6" aria-hidden />
      </span>
      <h1 className="mt-4 text-2xl font-bold tracking-tight">Confirma o teu email</h1>
      <p className="mt-2 text-slate-600">
        {enviado ? "Enviámos" : "Vamos enviar"} um link para <strong>{email}</strong>.{" "}
        Depois de confirmares, já podes fazer perguntas, votar e seguir as perguntas que te interessam.
      </p>
      <p className="mt-2 text-sm text-slate-500">
        Não chegou? Vê a pasta de spam ou pede um novo link no aviso laranja no topo da página.
      </p>
      {link && (
        <div className="mt-5 rounded-xl border border-dashed border-orange-300 bg-orange-50 p-4 text-left text-sm text-orange-900">
          <p className="font-semibold">Modo de desenvolvimento</p>
          <p className="mt-1">O envio de emails ainda não está ativo. Usa este link para confirmar:</p>
          <a href={link} className="mt-2 block break-all font-semibold text-blue-700 underline">
            Confirmar email
          </a>
        </div>
      )}
      <Link to={voltar} className={classesBotao("secundario", "mt-6")}>
        Continuar
      </Link>
    </div>
  );
}

// Com sessão iniciada não faz sentido criar outra conta por cima da atual.
export function SessaoJaIniciada({ utilizador, sair }) {
  return (
    <div className="text-center">
      <h1 className="text-2xl font-bold tracking-tight">Já tens sessão iniciada</h1>
      <p className="mt-2 text-slate-600">
        Estás a usar a conta <strong>{utilizador.email}</strong>. Para criar outra conta, termina primeiro a sessão.
      </p>
      <div className="mt-6 flex flex-wrap justify-center gap-3">
        <Link to="/" className={classesBotao("primario")}>
          Ir para a página inicial
        </Link>
        <button type="button" onClick={sair} className={classesBotao("secundario")}>
          Terminar sessão
        </button>
      </div>
    </div>
  );
}

export default function Registo() {
  const { registar, utilizador, sair } = useSessao();
  const [params] = useSearchParams();
  const [dados, setDados] = useState({ nome: "", email: "", password: "" });
  const [erro, setErro] = useState(null);
  const [aEnviar, setAEnviar] = useState(false);
  const [confirmar, setConfirmar] = useState(null);

  // Os mentores registam-se na página própria (com o código enviado ao email institucional).
  if (params.get("papel") === "mentor") return <Navigate to="/mentor" replace />;

  const alterar = (campo) => (e) => setDados((d) => ({ ...d, [campo]: e.target.value }));

  async function enviar(e) {
    e.preventDefault();
    setErro(null);
    setAEnviar(true);
    try {
      const corpo = { nome: dados.nome.trim(), email: dados.email.trim(), password: dados.password, papel: "candidato" };
      const resposta = await registar(corpo);
      // Todas as contas confirmam o email antes de participar.
      setConfirmar({ email: corpo.email, link: resposta.linkVerificacao, enviado: resposta.emailEnviado });
    } catch (err) {
      setErro(err.message);
    } finally {
      setAEnviar(false);
    }
  }

  return (
    <div className="mx-auto max-w-lg px-4 py-12">
      <Cartao className="p-6 sm:p-8">
        {confirmar ? (
          <ConfirmarEmail {...confirmar} voltar={destinoSeguro(params.get("voltar"))} />
        ) : utilizador ? (
          <SessaoJaIniciada utilizador={utilizador} sair={sair} />
        ) : (
          <>
            <h1 className="text-2xl font-bold tracking-tight">Criar conta</h1>
            <p className="mt-1 text-slate-500">Junta-te à comunidade da Ponte UNIPVC.</p>

            <Link
              to="/mentor"
              className="mt-6 flex items-center gap-3 rounded-xl border border-slate-200 p-3 transition hover:border-blue-300 hover:bg-blue-50"
            >
              <BadgeCheck className="size-5 shrink-0 text-blue-700" aria-hidden />
              <span className="min-w-0 flex-1">
                <span className="block text-sm font-semibold text-slate-900">És aluno do IPVC?</span>
                <span className="block text-xs text-slate-500">Torna-te mentor e responde às perguntas do teu curso.</span>
              </span>
              <ArrowRight className="size-4 shrink-0 text-slate-400" aria-hidden />
            </Link>

            <form onSubmit={enviar} className="mt-6 space-y-4">
              <Campo rotulo="Nome" ajuda="Nas tuas perguntas só aparece o primeiro nome.">
                <input required maxLength={80} autoComplete="name" value={dados.nome} onChange={alterar("nome")} className={classesInput} />
              </Campo>
              <Campo rotulo="Email" ajuda="Vais receber um link para confirmar que és tu.">
                <input
                  type="email"
                  required
                  autoComplete="email"
                  value={dados.email}
                  onChange={alterar("email")}
                  className={classesInput}
                />
              </Campo>
              <Campo rotulo="Password" ajuda="Pelo menos 8 caracteres.">
                <input
                  type="password"
                  required
                  minLength={8}
                  maxLength={72}
                  autoComplete="new-password"
                  value={dados.password}
                  onChange={alterar("password")}
                  className={classesInput}
                />
              </Campo>
              <MensagemErro>{erro}</MensagemErro>
              <Botao type="submit" aCarregar={aEnviar} className="w-full">
                Criar conta
              </Botao>
            </form>
            <p className="mt-6 text-center text-sm text-slate-500">
              Já tens conta?{" "}
              <Link to="/entrar" className="font-semibold text-blue-700 hover:underline">
                Entrar
              </Link>
            </p>
          </>
        )}
      </Cartao>
    </div>
  );
}
