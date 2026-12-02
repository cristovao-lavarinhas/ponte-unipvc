import { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router";
import { BadgeCheck, GraduationCap, MailCheck } from "lucide-react";
import { api } from "../api/cliente";
import { useSessao } from "../contexto/Sessao";
import { destinoSeguro } from "./Entrar";
import { Botao, Campo, Cartao, classesBotao, classesInput, MensagemErro } from "../componentes/ui";

const TIPOS = [
  { id: "candidato", rotulo: "Vou candidatar-me", icone: GraduationCap, texto: "Quero fazer perguntas sobre os cursos" },
  { id: "mentor", rotulo: "Sou aluno do IPVC", icone: BadgeCheck, texto: "Quero responder como mentor" },
];

function ConfirmarEmail({ email, link, papel, enviado, voltar }) {
  return (
    <div className="text-center">
      <span className="mx-auto flex size-12 items-center justify-center rounded-full bg-blue-50 text-blue-700">
        <MailCheck className="size-6" aria-hidden />
      </span>
      <h1 className="mt-4 text-2xl font-bold tracking-tight">Confirma o teu email</h1>
      <p className="mt-2 text-slate-600">
        {enviado ? "Enviámos" : "Vamos enviar"} um link para <strong>{email}</strong>.{" "}
        {papel === "mentor"
          ? "Depois de confirmares, já podes responder às perguntas do teu curso."
          : "Depois de confirmares, já podes fazer perguntas, votar e seguir as perguntas que te interessam."}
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
function SessaoJaIniciada({ utilizador, sair }) {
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
  const [papel, setPapel] = useState(params.get("papel") === "mentor" ? "mentor" : "candidato");
  const [dados, setDados] = useState({ nome: "", email: "", password: "", curso: "", anoCurricular: "" });
  const [cursos, setCursos] = useState([]);
  const [erro, setErro] = useState(null);
  const [aEnviar, setAEnviar] = useState(false);
  const [confirmar, setConfirmar] = useState(null);

  useEffect(() => {
    api("/api/cursos").then(setCursos).catch(() => {});
  }, []);

  const alterar = (campo) => (e) => setDados((d) => ({ ...d, [campo]: e.target.value }));

  async function enviar(e) {
    e.preventDefault();
    setErro(null);
    setAEnviar(true);
    try {
      const corpo = { nome: dados.nome.trim(), email: dados.email.trim(), password: dados.password, papel };
      if (papel === "mentor") {
        corpo.curso = dados.curso;
        if (dados.anoCurricular) corpo.anoCurricular = Number(dados.anoCurricular);
      }
      const resposta = await registar(corpo);
      // Todas as contas confirmam o email antes de participar.
      setConfirmar({ email: corpo.email, link: resposta.linkVerificacao, papel, enviado: resposta.emailEnviado });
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

            <div className="mt-6 grid grid-cols-2 gap-3" role="radiogroup" aria-label="Tipo de conta">
              {TIPOS.map(({ id, rotulo, icone: Icone, texto }) => (
                <button
                  key={id}
                  type="button"
                  role="radio"
                  aria-checked={papel === id}
                  onClick={() => setPapel(id)}
                  className={`rounded-xl border p-3 text-left transition ${
                    papel === id ? "border-blue-600 bg-blue-50 ring-2 ring-blue-600/20" : "border-slate-200 hover:border-slate-300"
                  }`}
                >
                  <Icone className={`size-5 ${papel === id ? "text-blue-700" : "text-slate-400"}`} aria-hidden />
                  <p className="mt-2 text-sm font-semibold text-slate-900">{rotulo}</p>
                  <p className="text-xs text-slate-500">{texto}</p>
                </button>
              ))}
            </div>

            <form onSubmit={enviar} className="mt-6 space-y-4">
              <Campo
                rotulo="Nome"
                ajuda={papel === "candidato" ? "Nas tuas perguntas só aparece o primeiro nome." : undefined}
              >
                <input required maxLength={80} autoComplete="name" value={dados.nome} onChange={alterar("nome")} className={classesInput} />
              </Campo>
              <Campo
                rotulo={papel === "mentor" ? "Email institucional" : "Email"}
                ajuda={
                  papel === "mentor"
                    ? "Tem de terminar em @ipvc.pt. Vais receber um link de confirmação."
                    : "Vais receber um link para confirmar que és tu."
                }
              >
                <input
                  type="email"
                  required
                  autoComplete="email"
                  placeholder={papel === "mentor" ? "nome@ipvc.pt" : ""}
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
              {papel === "mentor" && (
                <div className="grid gap-4 sm:grid-cols-[1fr_8rem]">
                  <Campo rotulo="Curso que frequentas">
                    <select required value={dados.curso} onChange={alterar("curso")} className={classesInput}>
                      <option value="">Escolhe…</option>
                      {cursos.map((c) => (
                        <option key={c.slug} value={c.slug}>
                          {c.nome} ({c.escola})
                        </option>
                      ))}
                    </select>
                  </Campo>
                  <Campo rotulo="Ano">
                    <select value={dados.anoCurricular} onChange={alterar("anoCurricular")} className={classesInput}>
                      <option value="">–</option>
                      {[1, 2, 3, 4, 5].map((a) => (
                        <option key={a} value={a}>
                          {a}.º ano
                        </option>
                      ))}
                    </select>
                  </Campo>
                </div>
              )}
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
