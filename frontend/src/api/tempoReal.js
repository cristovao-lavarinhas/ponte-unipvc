import { useEffect, useRef } from "react";
import { useSessao } from "../contexto/Sessao";

// Entra numa sala (curso ou pergunta) enquanto o componente estiver no ecrã.
// Volta a entrar automaticamente se a ligação cair e for reposta.
export function useSala(tipo, valor) {
  const { socket } = useSessao();

  useEffect(() => {
    if (!socket || !valor) return;
    const entrar = () => socket.emit(`${tipo}:entrar`, valor);
    entrar();
    socket.on("connect", entrar);
    return () => {
      socket.off("connect", entrar);
      socket.emit(`${tipo}:sair`, valor);
    };
  }, [socket, tipo, valor]);
}

// Ouve um evento do servidor. O handler pode mudar entre renders sem voltar a subscrever.
export function useEvento(nome, handler) {
  const { socket } = useSessao();
  const ref = useRef(handler);
  ref.current = handler;

  useEffect(() => {
    if (!socket) return;
    const ouvir = (dados) => ref.current(dados);
    socket.on(nome, ouvir);
    return () => socket.off(nome, ouvir);
  }, [socket, nome]);
}
