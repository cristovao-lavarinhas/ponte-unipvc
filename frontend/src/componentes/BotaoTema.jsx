import { useEffect, useState } from "react";
import { Moon, Sun } from "lucide-react";
import { classesBotao } from "./ui";

// Guarda a escolha do utilizador. Sem escolha, segue o tema do sistema operativo.
// O tema inicial é aplicado no index.html, antes de a página aparecer.
const CHAVE = "ponte.tema";

function escolhaGuardada() {
  try {
    return localStorage.getItem(CHAVE);
  } catch {
    return null;
  }
}

export default function BotaoTema() {
  const [escuro, setEscuro] = useState(() => document.documentElement.classList.contains("dark"));

  useEffect(() => {
    document.documentElement.classList.toggle("dark", escuro);
  }, [escuro]);

  useEffect(() => {
    const sistema = window.matchMedia("(prefers-color-scheme: dark)");
    const mudou = (e) => {
      if (!escolhaGuardada()) setEscuro(e.matches);
    };
    sistema.addEventListener("change", mudou);
    return () => sistema.removeEventListener("change", mudou);
  }, []);

  function alternar() {
    const novo = !escuro;
    setEscuro(novo);
    try {
      localStorage.setItem(CHAVE, novo ? "escuro" : "claro");
    } catch {
      // sem armazenamento (navegação privada): a escolha vale só nesta visita
    }
  }

  const rotulo = escuro ? "Mudar para o modo claro" : "Mudar para o modo escuro";
  const Icone = escuro ? Sun : Moon;
  return (
    <button type="button" onClick={alternar} className={classesBotao("fantasma", "px-2.5")} aria-label={rotulo} title={rotulo}>
      <Icone className="size-5" aria-hidden />
    </button>
  );
}
