import { useState } from "react";
import { Link, NavLink } from "react-router";
import { LogOut, MailWarning, ShieldCheck } from "lucide-react";
import { useSessao } from "../contexto/Sessao";
import { api } from "../api/cliente";
import { Avatar, classesBotao } from "./ui";
import SinoNotificacoes from "./SinoNotificacoes";
import { podeModerar, temEmailInstitucional } from "../utils/moderacao";
import BotaoTema from "./BotaoTema";

const NOMES_PAPEL = { candidato: "Candidato", mentor: "Mentor", moderador: "Moderador" };

function AvisoConfirmarEmail({ papel }) {
  const [estado, setEstado] = useState(null);

  async function reenviar() {
    setEstado("a enviar");
    try {
      const r = await api("/api/auth/reenviar-verificacao", { metodo: "POST" });
      setEstado(r.linkVerificacao ? { link: r.linkVerificacao } : r.emailEnviado ? "enviado" : { erro: r.mensagem });
    } catch (err) {
      setEstado({ erro: err.message });
    }
  }

  return (
    <div className="border-b border-orange-200 bg-orange-50">
      <div className="mx-auto flex max-w-7xl flex-wrap items-center gap-x-3 gap-y-1 px-4 py-2 text-sm text-orange-900 sm:px-6 lg:px-8">
        <MailWarning className="size-4 shrink-0" aria-hidden />
        <span>
          {papel === "mentor"
            ? "Confirma o teu email @ipvc.pt para poderes responder a perguntas."
            : "Confirma o teu email para poderes perguntar, votar e seguir perguntas."}{" "}
          Procura o link que te enviámos (vê também o spam).
        </span>
        {estado === null && (
          <button onClick={reenviar} className="font-semibold underline underline-offset-2">
            Reenviar link
          </button>
        )}
        {estado === "a enviar" && <span>A enviar…</span>}
        {estado === "enviado" && <span className="font-semibold">Link enviado.</span>}
        {estado?.link && (
          <a href={estado.link} className="font-semibold underline underline-offset-2">
            Abrir link de confirmação (modo de desenvolvimento)
          </a>
        )}
        {estado?.erro && <span className="font-semibold">{estado.erro}</span>}
      </div>
    </div>
  );
}

export default function Cabecalho() {
  const { utilizador, sair, carregando } = useSessao();
  const ligacao = ({ isActive }) =>
    `text-sm font-medium transition-colors ${isActive ? "text-blue-700" : "text-slate-600 hover:text-slate-900"}`;

  return (
    <header className="sticky top-0 z-30 border-b border-slate-200 bg-superficie/95 backdrop-blur">
      <div className="mx-auto flex h-16 max-w-7xl items-center gap-6 sm:h-20 px-4 sm:px-6 lg:px-8">
        <Link to="/" className="flex items-center gap-2.5">
          <img src="/logo.png" alt="" className="h-12 w-auto sm:h-16 dark:hidden" />
          <img src="/logo-escuro.png" alt="" className="hidden h-12 w-auto sm:h-16 dark:block" />
          {/* No telemóvel o logótipo chega; o nome ocupava o espaço dos botões. */}
          <span className="whitespace-nowrap text-lg font-bold tracking-tight text-slate-900 max-sm:sr-only">
            Ponte UNIPVC
          </span>
        </Link>

        <nav className="hidden items-center gap-5 md:flex" aria-label="Principal">
          <NavLink to="/" end className={ligacao}>
            Cursos
          </NavLink>
          <NavLink to="/sessoes" className={ligacao}>
            Sessões ao vivo
          </NavLink>
          <a href="/#como-funciona" className="text-sm font-medium text-slate-600 hover:text-slate-900">
            Como funciona
          </a>
          {podeModerar(utilizador) ? (
            <NavLink to="/moderacao" className={ligacao}>
              Moderação
            </NavLink>
          ) : (
            temEmailInstitucional(utilizador) && (
              <NavLink to="/moderador" className={ligacao}>
                Ser moderador
              </NavLink>
            )
          )}
        </nav>

        <div className="ml-auto flex items-center gap-2">
          <BotaoTema />
          {carregando ? null : utilizador ? (
            <>
              <SinoNotificacoes />
              <div className="hidden items-center gap-2.5 sm:flex">
                <Avatar nome={utilizador.nome} mentor={utilizador.papel === "mentor"} tamanho="sm" />
                <div className="leading-tight">
                  <p className="text-sm font-semibold text-slate-900">{utilizador.nome}</p>
                  <p className="text-xs text-slate-500">
                    {NOMES_PAPEL[utilizador.papel]}
                    {utilizador.curso ? ` · ${utilizador.curso.nome}` : ""}
                    {utilizador.moderaCurso ? " · Moderador" : ""}
                  </p>
                </div>
              </div>
              {podeModerar(utilizador) && (
                <Link to="/moderacao" className={classesBotao("fantasma", "px-3 md:hidden")} title="Moderação">
                  <ShieldCheck className="size-4" aria-hidden />
                  <span className="sr-only">Moderação</span>
                </Link>
              )}
              <button onClick={sair} className={classesBotao("fantasma", "px-3")} title="Terminar sessão">
                <LogOut className="size-4" aria-hidden />
                <span className="sr-only sm:not-sr-only">Sair</span>
              </button>
            </>
          ) : (
            <>
              <Link to="/entrar" className={classesBotao("fantasma", "px-3")}>
                Entrar
              </Link>
              <Link to="/mentor" className={classesBotao("destaque", "max-sm:hidden")}>
                Quero ser mentor
              </Link>
            </>
          )}
        </div>
      </div>
      {utilizador && !utilizador.emailVerificado && <AvisoConfirmarEmail papel={utilizador.papel} />}
    </header>
  );
}
