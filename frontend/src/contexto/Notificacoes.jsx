import { createContext, useCallback, useContext, useEffect, useState } from "react";
import { api } from "../api/cliente";
import { useEvento } from "../api/tempoReal";
import { useSessao } from "./Sessao";

const NotificacoesContexto = createContext(null);
const DURACAO_AVISO_MS = 10000;

// Texto de um aviso, usado no sino e nos avisos no canto do ecrã.
export function textoNotificacao(n) {
  const autor = n.autor?.nome || "Um mentor";
  if (n.tipo === "nova-pergunta") return `Nova pergunta em ${n.curso?.nome ?? "no teu curso"}`;
  if (n.tipo === "complemento") return `${autor} complementou uma resposta numa pergunta que segues`;
  return `${autor} respondeu a uma pergunta que segues`;
}

// Avisos guardados (sino) e avisos temporários no canto do ecrã, para quem tem sessão iniciada.
export function NotificacoesProvider({ children }) {
  const { utilizador } = useSessao();
  const [notificacoes, setNotificacoes] = useState([]);
  const [naoLidas, setNaoLidas] = useState(0);
  const [avisos, setAvisos] = useState([]);

  const carregar = useCallback(async () => {
    const r = await api("/api/notificacoes");
    setNotificacoes(r.notificacoes);
    setNaoLidas(r.naoLidas);
  }, []);

  useEffect(() => {
    setNotificacoes([]);
    setNaoLidas(0);
    setAvisos([]);
    if (utilizador?._id) carregar().catch(() => {});
  }, [utilizador?._id, carregar]);

  const fecharAviso = useCallback((id) => setAvisos((a) => a.filter((x) => x._id !== id)), []);

  useEvento("notificacao", (n) => {
    setNotificacoes((lista) => [n, ...lista.filter((x) => x._id !== n._id)]);
    setNaoLidas((total) => total + 1);
    setAvisos((a) => [...a.slice(-3), n]);
    setTimeout(() => fecharAviso(n._id), DURACAO_AVISO_MS);
  });

  const marcarLida = useCallback(async (id) => {
    setNotificacoes((lista) => lista.map((n) => (n._id === id ? { ...n, lida: true } : n)));
    try {
      // O servidor devolve o número certo de avisos por ler.
      const r = await api(`/api/notificacoes/${id}/lida`, { metodo: "POST" });
      setNaoLidas(r.naoLidas);
    } catch {
      // Se falhar, o próximo carregamento corrige o contador.
    }
  }, []);

  const marcarTodas = useCallback(async () => {
    setNotificacoes((lista) => lista.map((n) => ({ ...n, lida: true })));
    setNaoLidas(0);
    await api("/api/notificacoes/lidas", { metodo: "POST" }).catch(() => {});
  }, []);

  return (
    <NotificacoesContexto.Provider
      value={{ notificacoes, naoLidas, avisos, carregar, marcarLida, marcarTodas, fecharAviso }}
    >
      {children}
    </NotificacoesContexto.Provider>
  );
}

export function useNotificacoes() {
  return useContext(NotificacoesContexto);
}
