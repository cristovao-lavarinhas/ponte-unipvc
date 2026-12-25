import { useEffect, useRef, useState } from "react";
import { Link } from "react-router";
import {
  ArrowLeft,
  ArrowRight,
  BadgeCheck,
  Check,
  CircleCheck,
  CircleCheckBig,
  GraduationCap,
  Info,
  Mail,
  MailPlus,
  MapPin,
  Megaphone,
  Quote,
  RefreshCw,
  ShieldCheck,
  SlidersHorizontal,
  UserCheck,
  UserRound,
} from "lucide-react";
import { api } from "../api/cliente";
import { useSessao } from "../contexto/Sessao";
import { Botao, Carregando, classesBotao, classesInput, MensagemErro } from "../componentes/ui";
import { SessaoJaIniciada } from "./Registo";

const PASSOS = ["Conta", "Verificação", "Perfil"];
const DIGITOS = 6;
const EMAIL_INSTITUCIONAL = /^[^\s@]+@(alunos\.)?ipvc\.pt$/i;

const ESCOLAS = [
  "ESTG • Viana",
  "ESE • Viana",
  "ESS • Viana",
  "ESA • Ponte de Lima",
  "ESCE • Valença",
  "ESDL • Melgaço",
];

const RAZOES = [
  {
    icone: BadgeCheck,
    cor: "text-primaria",
    titulo: "100% Confiança para os candidatos",
    texto:
      "Os futuros alunos sabem que estão a falar com quem vive a realidade dos laboratórios, cantinas e salas de aula hoje.",
  },
  {
    icone: UserCheck,
    cor: "text-laranja-escuro",
    titulo: "Apenas alunos reais respondem",
    texto:
      "A validação por email institucional impede spam, bots e avaliações manipuladas ou anónimas sem fundamento.",
  },
  {
    icone: SlidersHorizontal,
    cor: "text-tinta-suave",
    titulo: "Controlo total e privacidade",
    texto:
      "Podes pausar a tua disponibilidade ou apagar a tua conta e histórico de respostas a qualquer momento, sem complicações.",
  },
];

// Página "Quero ser mentor": conta → código de 6 dígitos no email institucional → curso e ano.
// A conta só é criada no fim, já com o email confirmado.

// ---------------------------------------------------------------------------
// Peças pequenas
// ---------------------------------------------------------------------------

function Progresso({ passo, irPara }) {
  return (
    <ol className="flex items-start">
      {PASSOS.map((nome, i) => {
        const numero = i + 1;
        const feito = numero < passo;
        const atual = numero === passo;
        const alinhamento = i === 0 ? "items-start" : i === PASSOS.length - 1 ? "items-end" : "items-center";
        return (
          <li key={nome} className={`flex items-start ${i < PASSOS.length - 1 ? "flex-1" : ""}`}>
            <div className={`flex flex-col ${alinhamento} gap-2`}>
              <button
                type="button"
                disabled={!feito || numero !== 1}
                onClick={() => irPara(numero)}
                aria-current={atual ? "step" : undefined}
                aria-label={`Passo ${numero}: ${nome}${feito ? " (concluído)" : ""}`}
                className={`flex size-8 items-center justify-center rounded-full text-sm font-bold transition ${
                  feito
                    ? "bg-primaria text-white hover:bg-primaria-escura dark:text-azul-noite"
                    : atual
                      ? "bg-azul-suave text-primaria ring-4 ring-azul-palido"
                      : "border border-contorno bg-superficie text-tinta-suave"
                }`}
              >
                {feito ? <Check className="size-4" strokeWidth={3} aria-hidden /> : numero}
              </button>
              <span
                className={`whitespace-nowrap text-xs ${
                  feito || atual ? "font-semibold text-primaria" : "font-medium text-tinta-suave"
                }`}
              >
                {numero}. {nome}
              </span>
            </div>
            {i < PASSOS.length - 1 && (
              <span
                aria-hidden
                className={`mx-3 mt-4 h-0.5 flex-1 rounded-full ${feito ? "bg-primaria" : "bg-azul-palido"}`}
              />
            )}
          </li>
        );
      })}
    </ol>
  );
}

function TituloSecao({ icone: Icone, titulo, children }) {
  return (
    <div>
      <h2 className="flex items-center gap-2 text-base font-bold text-tinta">
        <Icone className="size-5 text-primaria" aria-hidden />
        {titulo}
      </h2>
      {children && <p className="mt-1 text-xs leading-relaxed text-tinta-suave">{children}</p>}
    </div>
  );
}

function CampoEmail({ valor, onChange, readOnly, autoFocus }) {
  const valido = EMAIL_INSTITUCIONAL.test(valor.trim());
  return (
    <div>
      <label htmlFor="email-institucional" className="mb-2 block text-sm font-semibold text-tinta">
        Email institucional IPVC
      </label>
      <div
        className={`flex items-center gap-3 rounded-lg border bg-superficie px-3.5 py-2.5 focus-within:border-blue-600 focus-within:ring-3 focus-within:ring-blue-600/15 ${
          valido ? "border-contorno" : "border-slate-200"
        }`}
      >
        <Mail className="size-4 shrink-0 text-tinta-suave" aria-hidden />
        <input
          id="email-institucional"
          type="email"
          required
          autoComplete="email"
          autoFocus={autoFocus}
          placeholder="a12345@alunos.ipvc.pt"
          value={valor}
          readOnly={readOnly}
          onChange={onChange}
          className="min-w-0 flex-1 bg-transparent text-tinta placeholder:text-slate-400 focus:outline-none read-only:cursor-default"
        />
        {valido && (
          <span className="flex shrink-0 items-center gap-1 text-xs font-semibold text-verde-escuro">
            <CircleCheck className="size-3.5" aria-hidden />
            Válido
          </span>
        )}
      </div>
      <p className="mt-2 flex items-start gap-1.5 text-xs leading-relaxed text-tinta-suave">
        <Info className="mt-0.5 size-3.5 shrink-0" aria-hidden />
        <span>
          Apenas aceitamos emails institucionais oficiais com domínio{" "}
          <strong className="font-semibold text-tinta">@alunos.ipvc.pt</strong> para garantir que és estudante ativo.
        </span>
      </p>
    </div>
  );
}

// Seis caixas de um dígito: avança sozinho, recua com Backspace e aceita colar o código inteiro.
function CodigoSeisDigitos({ digitos, setDigitos, desativado }) {
  const caixas = useRef([]);

  function focar(i) {
    caixas.current[Math.max(0, Math.min(DIGITOS - 1, i))]?.focus();
  }

  function preencher(inicio, texto) {
    const novos = [...digitos];
    const numeros = texto.replace(/\D/g, "").slice(0, DIGITOS - inicio).split("");
    numeros.forEach((d, j) => (novos[inicio + j] = d));
    setDigitos(novos);
    focar(inicio + numeros.length);
  }

  return (
    <div className="flex gap-2 sm:gap-3" role="group" aria-label="Código de validação de 6 dígitos">
      {digitos.map((d, i) => (
        <input
          key={i}
          ref={(el) => (caixas.current[i] = el)}
          value={d}
          disabled={desativado}
          inputMode="numeric"
          autoComplete={i === 0 ? "one-time-code" : "off"}
          maxLength={DIGITOS}
          aria-label={`Dígito ${i + 1}`}
          onFocus={(e) => e.target.select()}
          onChange={(e) => {
            const valor = e.target.value.replace(/\D/g, "");
            if (!valor) {
              const novos = [...digitos];
              novos[i] = "";
              setDigitos(novos);
            } else if (valor.length === 2 && d) {
              // Escreveu por cima de um dígito: fica só o novo.
              preencher(i, valor[0] === d ? valor[1] : valor[0]);
            } else preencher(i, valor);
          }}
          onKeyDown={(e) => {
            if (e.key === "Backspace" && !d) {
              e.preventDefault();
              const novos = [...digitos];
              novos[i - 1] = "";
              if (i > 0) setDigitos(novos);
              focar(i - 1);
            } else if (e.key === "ArrowLeft") focar(i - 1);
            else if (e.key === "ArrowRight") focar(i + 1);
          }}
          onPaste={(e) => {
            e.preventDefault();
            preencher(i, e.clipboardData.getData("text"));
          }}
          className={`size-11 rounded-lg border text-center text-xl font-bold text-tinta transition focus:border-2 focus:border-primaria focus:bg-superficie focus:outline-none focus:ring-3 focus:ring-blue-600/15 disabled:opacity-60 sm:size-12 ${
            d ? "border-contorno bg-superficie shadow-sm" : "border-azul-suave bg-azul-palido"
          }`}
        />
      ))}
    </div>
  );
}

// Segundos que faltam até `ate`, atualizados a cada segundo.
function useSegundosAte(ate) {
  const [agora, setAgora] = useState(() => Date.now());
  useEffect(() => {
    if (!ate) return;
    const id = setInterval(() => setAgora(Date.now()), 1000);
    return () => clearInterval(id);
  }, [ate]);
  return ate ? Math.max(0, Math.round((new Date(ate).getTime() - agora) / 1000)) : 0;
}

function AvisoDesenvolvimento({ codigo }) {
  if (!codigo) return null;
  return (
    <p className="rounded-lg border border-dashed border-orange-300 bg-orange-50 px-3 py-2 text-xs text-orange-900">
      <strong>Protótipo:</strong> os emails não são enviados, por isso o código já está preenchido:{" "}
      <strong className="tracking-widest">{codigo}</strong>.
    </p>
  );
}

// ---------------------------------------------------------------------------
// Passos
// ---------------------------------------------------------------------------

function PassoConta({ dados, alterar, avancar }) {
  const [erro, setErro] = useState(null);
  const [aEnviar, setAEnviar] = useState(false);

  async function enviar(e) {
    e.preventDefault();
    setErro(null);
    if (!EMAIL_INSTITUCIONAL.test(dados.email.trim())) {
      setErro("Usa o teu email institucional @alunos.ipvc.pt.");
      return;
    }
    setAEnviar(true);
    try {
      const resposta = await api("/api/auth/mentor/codigo", { metodo: "POST", corpo: { email: dados.email.trim() } });
      avancar(resposta);
    } catch (err) {
      setErro(err.message);
    } finally {
      setAEnviar(false);
    }
  }

  return (
    <form onSubmit={enviar} className="space-y-5">
      <TituloSecao icone={UserRound} titulo="Cria a tua conta de mentor">
        Usa o teu nome verdadeiro: é assim que os candidatos te vão ver nas respostas.
      </TituloSecao>
      <div>
        <label htmlFor="nome" className="mb-2 block text-sm font-semibold text-tinta">
          Nome
        </label>
        <input
          id="nome"
          required
          maxLength={80}
          autoComplete="name"
          value={dados.nome}
          onChange={alterar("nome")}
          className={classesInput}
        />
      </div>
      <CampoEmail valor={dados.email} onChange={alterar("email")} />
      <div>
        <label htmlFor="password" className="mb-2 block text-sm font-semibold text-tinta">
          Password
        </label>
        <input
          id="password"
          type="password"
          required
          minLength={8}
          maxLength={72}
          autoComplete="new-password"
          value={dados.password}
          onChange={alterar("password")}
          className={classesInput}
        />
        <p className="mt-1.5 text-xs text-tinta-suave">Pelo menos 8 caracteres.</p>
      </div>
      <MensagemErro>{erro}</MensagemErro>
      <Botao type="submit" aCarregar={aEnviar} className="w-full py-3 shadow-md shadow-blue-600/20">
        Enviar código de verificação
        <ArrowRight className="size-4" aria-hidden />
      </Botao>
      <p className="text-center text-sm text-tinta-suave">
        Já tens conta?{" "}
        <Link to="/entrar" className="font-semibold text-primaria hover:underline">
          Entrar
        </Link>
      </p>
    </form>
  );
}

function PassoVerificacao({ dados, envio, setEnvio, avancar }) {
  // No protótipo a API devolve o código (os emails são fictícios): as caixas vêm preenchidas.
  const digitosDe = (resposta) =>
    /^\d{6}$/.test(resposta?.codigo ?? "") ? resposta.codigo.split("") : Array(DIGITOS).fill("");
  const [digitos, setDigitos] = useState(() => digitosDe(envio));
  const [regras, setRegras] = useState(false);
  const [rgpd, setRgpd] = useState(false);
  const [erro, setErro] = useState(null);
  const [aviso, setAviso] = useState(null);
  const [aEnviar, setAEnviar] = useState(false);
  const [aReenviar, setAReenviar] = useState(false);
  const segundos = useSegundosAte(envio.expira);
  const expirou = segundos === 0;
  const codigo = digitos.join("");

  async function reenviar() {
    setErro(null);
    setAviso(null);
    setAReenviar(true);
    try {
      const resposta = await api("/api/auth/mentor/codigo", { metodo: "POST", corpo: { email: dados.email.trim() } });
      setEnvio(resposta);
      setDigitos(digitosDe(resposta));
      setAviso("Enviámos um novo código. O anterior deixou de valer.");
    } catch (err) {
      setErro(err.message);
    } finally {
      setAReenviar(false);
    }
  }

  async function verificar(e) {
    e.preventDefault();
    setErro(null);
    setAviso(null);
    setAEnviar(true);
    try {
      const { tokenRegisto } = await api("/api/auth/mentor/verificar-codigo", {
        metodo: "POST",
        corpo: { email: dados.email.trim(), codigo },
      });
      avancar(tokenRegisto);
    } catch (err) {
      setErro(err.message);
    } finally {
      setAEnviar(false);
    }
  }

  const mm = String(Math.floor(segundos / 60)).padStart(2, "0");
  const ss = String(segundos % 60).padStart(2, "0");

  return (
    <form onSubmit={verificar} className="space-y-6">
      <TituloSecao icone={GraduationCap} titulo="Validação do teu estatuto de estudante">
        Para garantir a idoneidade das respostas na comunidade, confirmamos o teu vínculo institucional através do
        endereço institucional oficial.
      </TituloSecao>

      <CampoEmail valor={dados.email} readOnly />

      <div className="space-y-5 rounded-xl bg-azul-nevoa p-4 sm:p-5">
        <div className="flex gap-3 rounded-lg bg-azul-palido px-4 py-3 text-xs leading-relaxed text-tinta">
          <MailPlus className="mt-0.5 size-4 shrink-0 text-primaria" aria-hidden />
          <p>
            Enviámos um código de confirmação de 6 dígitos para{" "}
            <strong className="font-semibold text-primaria">{dados.email.trim()}</strong>. Verifica a tua caixa de
            correio ou pasta de spam.
          </p>
        </div>

        <AvisoDesenvolvimento codigo={envio.codigo} />

        <div>
          <p className="mb-3 text-sm font-semibold text-tinta">Código de validação de 6 dígitos</p>
          <CodigoSeisDigitos digitos={digitos} setDigitos={setDigitos} desativado={aEnviar} />
          <div className="mt-4 flex items-center justify-between text-xs">
            <button
              type="button"
              onClick={reenviar}
              disabled={aReenviar}
              className="flex items-center gap-1.5 font-semibold text-primaria hover:underline disabled:opacity-60"
            >
              <RefreshCw className={`size-3.5 ${aReenviar ? "animate-spin" : ""}`} aria-hidden />
              Reenviar agora
            </button>
            <span className={`font-semibold ${expirou ? "text-vermelho-vivo" : "text-tinta-suave"}`} aria-live="polite">
              {expirou ? "Código expirado" : `Expira em ${mm}:${ss}`}
            </span>
          </div>
        </div>
      </div>

      <div className="space-y-3">
        <label className="flex items-start gap-3 text-xs leading-relaxed text-tinta-suave">
          <input
            type="checkbox"
            checked={regras}
            onChange={(e) => setRegras(e.target.checked)}
            className="mt-0.5 size-4 shrink-0 accent-primaria"
          />
          <span>
            Li e aceito as{" "}
            <Link to="/#como-funciona" target="_blank" className="font-semibold text-primaria hover:underline">
              Regras da Comunidade
            </Link>{" "}
            da Ponte UNIPVC (respostas respeitosas, sem publicidade, partilha de material ilícito ou conduta
            inadequada).
          </span>
        </label>
        <label className="flex items-start gap-3 text-xs leading-relaxed text-tinta-suave">
          <input
            type="checkbox"
            checked={rgpd}
            onChange={(e) => setRgpd(e.target.checked)}
            className="mt-0.5 size-4 shrink-0 accent-primaria"
          />
          <span>
            Concordo com o tratamento de dados segundo o <strong className="font-semibold text-tinta">RGPD</strong> e
            autorizo a exibição pública da minha Escola, Curso e Ano Curricular no meu perfil de mentor verificado.
          </span>
        </label>
      </div>

      {aviso && (
        <p className="flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2.5 text-sm text-emerald-800">
          <CircleCheck className="size-4 shrink-0" aria-hidden />
          {aviso}
        </p>
      )}
      <MensagemErro>{erro}</MensagemErro>

      <div>
        <Botao
          type="submit"
          aCarregar={aEnviar}
          disabled={codigo.length < DIGITOS || !regras || !rgpd || expirou}
          className="w-full py-3 shadow-md shadow-blue-600/20"
        >
          Verificar e avançar para o perfil
          <ArrowRight className="size-4" aria-hidden />
        </Botao>
        <p className="mt-3 flex items-center justify-center gap-1.5 text-[11px] font-semibold text-tinta-suave">
          <CircleCheckBig className="size-3.5 text-verde-escuro" aria-hidden />
          Validação através de endereço de correio eletrónico institucional
        </p>
      </div>
    </form>
  );
}

function PassoPerfil({ dados, alterar, concluir }) {
  const [cursos, setCursos] = useState([]);
  const [erro, setErro] = useState(null);
  const [aEnviar, setAEnviar] = useState(false);

  useEffect(() => {
    api("/api/cursos").then(setCursos).catch(() => {});
  }, []);

  const curso = cursos.find((c) => c.slug === dados.curso);

  async function enviar(e) {
    e.preventDefault();
    setErro(null);
    setAEnviar(true);
    try {
      await concluir();
    } catch (err) {
      setErro(err.message);
      setAEnviar(false);
    }
  }

  return (
    <form onSubmit={enviar} className="space-y-5">
      <TituloSecao icone={BadgeCheck} titulo="Completa o teu perfil de mentor">
        Email confirmado. Indica o curso que frequentas: só vais responder às perguntas desse curso.
      </TituloSecao>
      <div className="grid gap-4 sm:grid-cols-[1fr_9rem]">
        <div>
          <label htmlFor="curso" className="mb-2 block text-sm font-semibold text-tinta">
            Curso que frequentas
          </label>
          <select id="curso" required value={dados.curso} onChange={alterar("curso")} className={classesInput}>
            <option value="">Escolhe…</option>
            {cursos.map((c) => (
              <option key={c.slug} value={c.slug}>
                {c.nome} ({c.escola})
              </option>
            ))}
          </select>
        </div>
        <div>
          <label htmlFor="ano" className="mb-2 block text-sm font-semibold text-tinta">
            Ano curricular
          </label>
          <select id="ano" required value={dados.anoCurricular} onChange={alterar("anoCurricular")} className={classesInput}>
            <option value="">–</option>
            {[1, 2, 3, 4, 5].map((a) => (
              <option key={a} value={a}>
                {a}.º ano
              </option>
            ))}
          </select>
        </div>
      </div>

      {curso && dados.anoCurricular && (
        <div className="flex items-center gap-3 rounded-xl bg-azul-nevoa p-4">
          <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-azul-suave text-sm font-bold text-primaria">
            {dados.nome.trim().split(/\s+/).map((p) => p[0]).slice(0, 2).join("").toUpperCase()}
          </span>
          <div className="min-w-0 text-sm">
            <p className="flex items-center gap-1.5 font-semibold text-tinta">
              {dados.nome.trim()}
              <BadgeCheck className="size-4 text-primaria" aria-label="Mentor verificado" />
            </p>
            <p className="truncate text-xs text-tinta-suave">
              {dados.anoCurricular}.º ano · {curso.nome} · {curso.escola}-IPVC
            </p>
          </div>
          <span className="ml-auto shrink-0 text-[11px] font-semibold uppercase tracking-wide text-tinta-fraca">
            Pré-visualização
          </span>
        </div>
      )}

      <MensagemErro>{erro}</MensagemErro>
      <Botao type="submit" aCarregar={aEnviar} className="w-full py-3 shadow-md shadow-blue-600/20">
        Concluir registo de mentor
        <ArrowRight className="size-4" aria-hidden />
      </Botao>
    </form>
  );
}

function Concluido({ utilizador }) {
  return (
    <div className="py-6 text-center">
      <span className="mx-auto flex size-14 items-center justify-center rounded-full bg-emerald-50 text-emerald-600">
        <CircleCheckBig className="size-7" aria-hidden />
      </span>
      <h2 className="mt-4 text-xl font-bold text-tinta">Bem-vindo à comunidade de mentores!</h2>
      <p className="mx-auto mt-2 max-w-sm text-sm text-tinta-suave">
        A tua conta está verificada. Já podes responder às perguntas dos candidatos sobre o teu curso.
      </p>
      <div className="mt-6 flex flex-wrap justify-center gap-3">
        {utilizador?.curso?.slug && (
          <Link to={`/cursos/${utilizador.curso.slug}`} className={classesBotao("primario")}>
            Ver perguntas do meu curso
          </Link>
        )}
        <Link to="/" className={classesBotao("secundario")}>
          Ir para a página inicial
        </Link>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Coluna lateral
// ---------------------------------------------------------------------------

function PorqueVerificamos() {
  return (
    <aside className="space-y-5">
      <div className="relative overflow-hidden rounded-2xl bg-azul-nevoa p-6 sm:p-7">
        <span aria-hidden className="absolute -right-12 -top-12 size-36 rounded-full bg-azul-palido" />
        <div className="relative">
          <h2 className="flex items-center gap-3 text-lg font-bold text-tinta">
            <span className="flex size-9 items-center justify-center rounded-lg bg-superficie shadow-sm">
              <ShieldCheck className="size-5 text-primaria" aria-hidden />
            </span>
            Porque verificamos todos os mentores?
          </h2>
          <p className="mt-3 text-sm leading-relaxed text-tinta-suave">
            O valor fundamental da Ponte reside na autenticidade das partilhas. Mantemos a rede fidedigna e autêntica.
          </p>

          <ul className="mt-6 space-y-6">
            {RAZOES.map(({ icone: Icone, cor, titulo, texto }) => (
              <li key={titulo} className="flex gap-4">
                <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-superficie shadow-sm">
                  <Icone className={`size-4.5 ${cor}`} aria-hidden />
                </span>
                <div>
                  <p className="font-semibold text-tinta">{titulo}</p>
                  <p className="mt-1 text-sm leading-relaxed text-tinta-suave">{texto}</p>
                </div>
              </li>
            ))}
          </ul>

          <figure className="relative mt-7 rounded-xl bg-superficie p-5 shadow-sm">
            <Quote className="absolute right-4 top-3 size-6 fill-laranja-palido text-laranja-palido" aria-hidden />
            <blockquote className="pr-6 text-sm italic leading-relaxed text-tinta">
              O valor fundamental da Ponte reside na autenticidade das partilhas. Mantemos a rede fidedigna e autêntica.
            </blockquote>
            <figcaption className="mt-4 flex items-center gap-3">
              <span className="flex size-9 items-center justify-center rounded-full bg-laranja-palido text-xs font-bold text-laranja-noite">
                ST
              </span>
              <span>
                <span className="block text-xs font-bold text-tinta">Sara T.</span>
                <span className="block text-[11px] font-medium text-tinta-suave">2.º ano de Licenciatura • ESE-IPVC</span>
              </span>
            </figcaption>
          </figure>

          <p className="mt-6 flex items-start gap-2 text-[11px] font-semibold leading-snug text-tinta">
            <Megaphone className="size-4 shrink-0 text-laranja-escuro" aria-hidden />
            A Ponte UNIPVC é uma iniciativa independente gerida por e para estudantes universitários.
          </p>
        </div>
      </div>

      <div className="rounded-2xl border border-slate-200 bg-superficie p-5 shadow-sm">
        <h2 className="flex items-center gap-2 text-sm font-semibold text-tinta">
          <MapPin className="size-4 text-primaria" aria-hidden />
          Comunidade ativa em todas as 6 Escolas
        </h2>
        <ul className="mt-4 flex flex-wrap gap-2">
          {ESCOLAS.map((e) => (
            <li key={e} className="rounded-md bg-azul-palido px-2.5 py-1 text-xs font-semibold text-tinta">
              {e}
            </li>
          ))}
        </ul>
      </div>
    </aside>
  );
}

// ---------------------------------------------------------------------------
// Página
// ---------------------------------------------------------------------------

export default function TornarMentor() {
  const { utilizador, carregando, registar, sair } = useSessao();
  const [passo, setPasso] = useState(1);
  const [dados, setDados] = useState({ nome: "", email: "", password: "", curso: "", anoCurricular: "" });
  const [envio, setEnvio] = useState(null);
  const [tokenRegisto, setTokenRegisto] = useState(null);
  const [concluido, setConcluido] = useState(false);

  const alterar = (campo) => (e) => setDados((d) => ({ ...d, [campo]: e.target.value }));

  async function concluir() {
    await registar({
      nome: dados.nome.trim(),
      email: dados.email.trim(),
      password: dados.password,
      papel: "mentor",
      curso: dados.curso,
      anoCurricular: Number(dados.anoCurricular),
      tokenRegisto,
    });
    setConcluido(true);
  }

  let conteudo;
  if (concluido) conteudo = <Concluido utilizador={utilizador} />;
  else if (carregando) conteudo = <Carregando />;
  else if (utilizador) conteudo = <SessaoJaIniciada utilizador={utilizador} sair={sair} />;
  else if (passo === 1)
    conteudo = (
      <PassoConta
        dados={dados}
        alterar={alterar}
        avancar={(resposta) => {
          setEnvio(resposta);
          setTokenRegisto(null);
          setPasso(2);
        }}
      />
    );
  else if (passo === 2)
    conteudo = (
      <PassoVerificacao
        dados={dados}
        envio={envio}
        setEnvio={setEnvio}
        avancar={(token) => {
          setTokenRegisto(token);
          setPasso(3);
        }}
      />
    );
  else conteudo = <PassoPerfil dados={dados} alterar={alterar} concluir={concluir} />;

  const mostrarFormulario = !concluido && !carregando && !utilizador;

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
      <nav aria-label="Navegação estrutural" className="flex items-center gap-2 text-xs font-medium text-tinta">
        <Link to="/" className="flex items-center gap-1.5 text-tinta-suave hover:text-primaria">
          <ArrowLeft className="size-3.5" aria-hidden />
          Voltar ao início
        </Link>
        <span aria-hidden className="text-tinta-fraca">
          •
        </span>
        <span aria-current="page">Processo de Adesão de Mentores</span>
      </nav>

      <div className="mt-6 grid items-start gap-6 lg:grid-cols-[minmax(0,1.45fr)_minmax(0,1fr)]">
        <section className="rounded-2xl border border-slate-200 bg-superficie p-6 shadow-sm sm:p-7">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-azul-palido px-3 py-1 text-[11px] font-semibold text-primaria">
            <ShieldCheck className="size-3.5" aria-hidden />
            Acreditação Académica Obrigatória
          </span>
          <h1 className="mt-4 text-2xl font-bold tracking-tight text-tinta sm:text-[1.7rem]">
            Torna-te Mentor da Ponte UNIPVC
          </h1>
          <p className="mt-2 leading-relaxed text-tinta-suave">
            Ajuda futuros estudantes a tomarem decisões informadas sobre o teu curso e partilha a tua experiência real
            no politécnico.
          </p>

          {mostrarFormulario && (
            <div className="mt-7 border-b border-azul-palido pb-7">
              <Progresso passo={passo} irPara={setPasso} />
            </div>
          )}

          <div className="mt-7">{conteudo}</div>
        </section>

        <PorqueVerificamos />
      </div>
    </div>
  );
}
