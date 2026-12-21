import { useEffect, useState } from "react";
import { Link, Navigate } from "react-router";
import { MailWarning, ShieldCheck, ShieldOff, UsersRound } from "lucide-react";
import { api } from "../api/cliente";
import { useSessao } from "../contexto/Sessao";
import {
  Botao,
  Campo,
  Carregando,
  Cartao,
  EstadoVazio,
  MensagemErro,
  classesBotao,
  classesInput,
} from "../componentes/ui";
import { podeModerar, temEmailAluno } from "../utils/moderacao";

// Página "Ser moderador": qualquer aluno com o email @alunos.ipvc.pt confirmado inscreve-se
// num curso e fica logo moderador desse curso. O único limite é o número de lugares por curso.

function Moldura({ children }) {
  return (
    <div className="mx-auto max-w-2xl px-4 py-12 sm:px-6">
      <div className="mb-6 flex items-center gap-3">
        <ShieldCheck className="size-7 text-blue-700" aria-hidden />
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">Ser moderador</h1>
      </div>
      {children}
    </div>
  );
}

function TextoVagas({ vagas }) {
  if (!vagas) return null;
  if (vagas.vagas === 0) {
    return <p className="text-sm font-semibold text-orange-800">Este curso já tem {vagas.limite} moderadores. Não há lugares livres.</p>;
  }
  return (
    <p className="text-sm text-slate-600">
      {vagas.ocupadas} de {vagas.limite} lugares ocupados ·{" "}
      <span className="font-semibold text-slate-900">
        {vagas.vagas === 1 ? "1 lugar livre" : `${vagas.vagas} lugares livres`}
      </span>
    </p>
  );
}

function JaModera({ curso, aoSair }) {
  const [confirmar, setConfirmar] = useState(false);
  const [aSair, setASair] = useState(false);
  const [erro, setErro] = useState(null);

  async function sair() {
    setErro(null);
    setASair(true);
    try {
      await api(`/api/cursos/${curso.slug}/moderadores/eu`, { metodo: "DELETE" });
      await aoSair();
    } catch (err) {
      setErro(err.message);
      setASair(false);
    }
  }

  return (
    <Cartao className="space-y-4 p-6">
      <p className="text-slate-700">
        És moderador de <span className="font-semibold text-slate-900">{curso.nome}</span>.
      </p>
      <div className="flex flex-wrap gap-2">
        <Link to="/moderacao" className={classesBotao("primario")}>
          Abrir o painel de moderação
        </Link>
        {confirmar ? (
          <>
            <Botao variante="perigo" aCarregar={aSair} onClick={sair}>
              Sim, deixar de moderar
            </Botao>
            <Botao variante="fantasma" onClick={() => setConfirmar(false)} disabled={aSair}>
              Cancelar
            </Botao>
          </>
        ) : (
          <Botao variante="secundario" onClick={() => setConfirmar(true)}>
            Deixar de moderar
          </Botao>
        )}
      </div>
      {confirmar && (
        <p className="text-sm text-slate-500">O teu lugar fica livre e outro aluno pode ocupá-lo.</p>
      )}
      <MensagemErro>{erro}</MensagemErro>
    </Cartao>
  );
}

function Inscricao({ utilizador, aoInscrever }) {
  // Um mentor só pode moderar o seu curso; os outros alunos escolhem.
  const cursoFixo = utilizador.papel === "mentor" ? utilizador.curso : null;
  const [cursos, setCursos] = useState([]);
  const [slug, setSlug] = useState(cursoFixo?.slug ?? "");
  const [vagas, setVagas] = useState(null);
  const [erro, setErro] = useState(null);
  const [aEnviar, setAEnviar] = useState(false);

  useEffect(() => {
    if (!cursoFixo) api("/api/cursos").then(setCursos).catch(() => {});
  }, [cursoFixo]);

  useEffect(() => {
    setVagas(null);
    if (!slug) return;
    let ativo = true;
    api(`/api/cursos/${slug}/moderadores`)
      .then((v) => ativo && setVagas(v))
      .catch((err) => ativo && setErro(err.message));
    return () => {
      ativo = false;
    };
  }, [slug]);

  async function inscrever(e) {
    e.preventDefault();
    setErro(null);
    setAEnviar(true);
    try {
      await api(`/api/cursos/${slug}/moderadores`, { metodo: "POST" });
      await aoInscrever();
    } catch (err) {
      setErro(err.message);
      setAEnviar(false);
      // Atualiza as vagas: o curso pode ter enchido entretanto.
      api(`/api/cursos/${slug}/moderadores`).then(setVagas).catch(() => {});
    }
  }

  return (
    <Cartao className="p-6">
      <form onSubmit={inscrever} className="space-y-5">
        <p className="text-slate-700">
          Os moderadores revêem as denúncias sobre o seu curso e ocultam conteúdos que não cumprem as
          regras. A inscrição é imediata: não precisa de aprovação.
        </p>

        {cursoFixo ? (
          <p className="text-sm text-slate-700">
            Curso: <span className="font-semibold text-slate-900">{cursoFixo.nome}</span>
            <span className="block text-xs text-slate-500">Como mentor, moderas o curso que frequentas.</span>
          </p>
        ) : (
          <Campo rotulo="Curso que frequentas">
            <select className={classesInput} value={slug} onChange={(e) => setSlug(e.target.value)} required>
              <option value="">Escolhe o curso…</option>
              {cursos.map((c) => (
                <option key={c.slug} value={c.slug}>
                  {c.nome} ({c.escola})
                </option>
              ))}
            </select>
          </Campo>
        )}

        <TextoVagas vagas={vagas} />
        <MensagemErro>{erro}</MensagemErro>

        <Botao type="submit" aCarregar={aEnviar} disabled={!slug || !vagas || vagas.vagas === 0}>
          <ShieldCheck className="size-4" aria-hidden />
          Inscrever-me como moderador
        </Botao>
      </form>
    </Cartao>
  );
}

export default function TornarModerador() {
  const { utilizador, carregando, recarregar } = useSessao();

  if (carregando) return <Carregando />;
  if (!utilizador) return <Navigate to="/entrar?voltar=/moderador" replace />;

  if (utilizador.moderaCurso) {
    return (
      <Moldura>
        <JaModera curso={utilizador.moderaCurso} aoSair={recarregar} />
      </Moldura>
    );
  }

  if (podeModerar(utilizador)) {
    return (
      <Moldura>
        <EstadoVazio icone={ShieldCheck} titulo="Já és moderador">
          <Link to="/moderacao" className={classesBotao("primario", "mt-2")}>
            Abrir o painel de moderação
          </Link>
        </EstadoVazio>
      </Moldura>
    );
  }

  if (!temEmailAluno(utilizador)) {
    return (
      <Moldura>
        <EstadoVazio icone={ShieldOff} titulo="Só para alunos do IPVC">
          Só os alunos podem ser moderadores. Precisas de uma conta com o email @alunos.ipvc.pt.
        </EstadoVazio>
      </Moldura>
    );
  }

  if (!utilizador.emailVerificado) {
    return (
      <Moldura>
        <EstadoVazio icone={MailWarning} titulo="Confirma primeiro o teu email">
          Abre o link que enviámos para {utilizador.email} e volta a esta página.
        </EstadoVazio>
      </Moldura>
    );
  }

  return (
    <Moldura>
      <Inscricao utilizador={utilizador} aoInscrever={recarregar} />
      <p className="mt-4 flex items-center gap-2 text-sm text-slate-500">
        <UsersRound className="size-4" aria-hidden />
        Cada curso tem um número limitado de moderadores. Podes sair quando quiseres e libertar o lugar.
      </p>
    </Moldura>
  );
}
