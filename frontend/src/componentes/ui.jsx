import { BadgeCheck, LoaderCircle, TriangleAlert } from "lucide-react";
import { iniciais } from "../utils/formatar";

const VARIANTES = {
  primario:
    "bg-blue-600 text-white hover:bg-marca-700 active:bg-marca-800 disabled:bg-blue-300 shadow-sm",
  secundario:
    "bg-superficie text-slate-900 border border-slate-200 hover:bg-slate-50 hover:border-slate-300 disabled:text-slate-400",
  destaque:
    "bg-superficie text-orange-800 border border-orange-300 hover:bg-orange-50 disabled:text-slate-400",
  perigo: "bg-superficie text-red-700 border border-red-300 hover:bg-red-50 hover:border-red-400 disabled:text-red-300",
  fantasma: "text-slate-600 hover:bg-slate-100 hover:text-slate-900 disabled:text-slate-300",
};

export function classesBotao(variante = "primario", extra = "") {
  return `inline-flex items-center justify-center gap-2 rounded-lg px-4 py-2.5 text-sm font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-300 focus-visible:ring-offset-2 disabled:cursor-not-allowed ${VARIANTES[variante]} ${extra}`;
}

export function Botao({ variante = "primario", className = "", aCarregar, disabled, children, ...props }) {
  return (
    <button {...props} className={classesBotao(variante, className)} disabled={aCarregar || disabled}>
      {aCarregar && <LoaderCircle className="size-4 animate-spin" aria-hidden />}
      {children}
    </button>
  );
}

export function Cartao({ className = "", children, ...props }) {
  return (
    <div className={`rounded-2xl border border-slate-200 bg-superficie shadow-sm ${className}`} {...props}>
      {children}
    </div>
  );
}

export function Etiqueta({ cor = "cinza", children, className = "" }) {
  const cores = {
    cinza: "bg-slate-100 text-slate-700",
    azul: "bg-blue-50 text-blue-700 border border-blue-200",
    verde: "bg-emerald-50 text-emerald-700 border border-emerald-200",
    laranja: "bg-orange-50 text-orange-800 border border-orange-200",
  };
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-semibold ${cores[cor]} ${className}`}
    >
      {children}
    </span>
  );
}

export function MentorVerificado() {
  return (
    <Etiqueta cor="azul">
      <BadgeCheck className="size-3.5" aria-hidden />
      Mentor verificado
    </Etiqueta>
  );
}

export function Avatar({ nome, mentor = false, tamanho = "md" }) {
  const tamanhos = { sm: "size-8 text-xs", md: "size-10 text-sm" };
  const cores = mentor ? "bg-blue-100 text-blue-800" : "bg-slate-100 text-slate-600";
  return (
    <span
      className={`inline-flex shrink-0 items-center justify-center rounded-full font-semibold ${tamanhos[tamanho]} ${cores}`}
      aria-hidden
    >
      {iniciais(nome)}
    </span>
  );
}

export function Carregando({ texto = "A carregar…" }) {
  return (
    <div className="flex items-center justify-center gap-2 py-16 text-slate-500" role="status">
      <LoaderCircle className="size-5 animate-spin" aria-hidden />
      {texto}
    </div>
  );
}

export function MensagemErro({ children }) {
  if (!children) return null;
  return (
    <div
      className="flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 px-3 py-2.5 text-sm text-red-800"
      role="alert"
    >
      <TriangleAlert className="mt-0.5 size-4 shrink-0" aria-hidden />
      <span>{children}</span>
    </div>
  );
}

export function EstadoVazio({ icone: Icone, titulo, children }) {
  return (
    <div className="flex flex-col items-center gap-2 rounded-2xl border border-dashed border-slate-300 bg-superficie px-6 py-12 text-center">
      {Icone && <Icone className="size-8 text-slate-400" aria-hidden />}
      <p className="font-semibold text-slate-800">{titulo}</p>
      {children && <div className="max-w-md text-sm text-slate-500">{children}</div>}
    </div>
  );
}

export function Campo({ rotulo, ajuda, children }) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-sm font-semibold text-slate-800">{rotulo}</span>
      {children}
      {ajuda && <span className="mt-1 block text-xs text-slate-500">{ajuda}</span>}
    </label>
  );
}

export const classesInput =
  "block w-full rounded-lg border border-slate-200 bg-superficie px-3 py-2.5 text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none focus:ring-3 focus:ring-blue-600/15";
