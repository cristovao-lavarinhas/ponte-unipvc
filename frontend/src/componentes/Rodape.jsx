import { Info } from "lucide-react";

export default function Rodape() {
  return (
    <footer className="mt-16 border-t border-slate-200 bg-superficie">
      <div className="mx-auto flex max-w-7xl flex-col gap-4 px-4 py-8 text-sm text-slate-500 sm:px-6 md:flex-row md:items-center md:justify-between lg:px-8">
        <div className="flex items-center gap-2.5">
          <img src="/logo.png" alt="" className="h-11 w-auto dark:hidden" />
          <img src="/logo-escuro.png" alt="" className="hidden h-11 w-auto dark:block" />
          <span className="font-semibold text-slate-800">Ponte UNIPVC</span>
          <span>· Projeto de Sistemas de Informação em Rede, 2026/27</span>
        </div>
        <p className="flex items-center gap-1.5">
          <Info className="size-4 shrink-0" aria-hidden />
          Plataforma criada por estudantes. Não substitui a informação oficial do IPVC.
        </p>
      </div>
    </footer>
  );
}
