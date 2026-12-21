import { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";
import { io } from "socket.io-client";
import { api, definirToken, SOCKET_URL } from "../api/cliente";

const CHAVE_TOKEN = "ponte.token";
const SessaoContexto = createContext(null);

function lerTokenGuardado() {
  try {
    return localStorage.getItem(CHAVE_TOKEN);
  } catch {
    return null;
  }
}

function guardarToken(token) {
  try {
    if (token) localStorage.setItem(CHAVE_TOKEN, token);
    else localStorage.removeItem(CHAVE_TOKEN);
  } catch {
    // Sem acesso ao armazenamento (ex.: modo privado): a sessão dura só esta página.
  }
}

// Sessão do utilizador (token + dados) e ligação Socket.IO associada.
export function SessaoProvider({ children }) {
  const [token, setToken] = useState(lerTokenGuardado);
  const [utilizador, setUtilizador] = useState(null);
  const [carregando, setCarregando] = useState(Boolean(token));
  const [socket, setSocket] = useState(null);
  const [ligado, setLigado] = useState(false);
  // Muda quando as permissões mudam (ex.: inscrição como moderador), para voltar a ligar o socket.
  const [versaoSocket, setVersaoSocket] = useState(0);
  const utilizadorRef = useRef(null);
  useEffect(() => {
    utilizadorRef.current = utilizador;
  }, [utilizador]);

  definirToken(token);

  // Ao abrir a página com um token guardado, confirma-o e obtém o utilizador.
  useEffect(() => {
    if (!token) {
      setUtilizador(null);
      setCarregando(false);
      return;
    }
    let ativo = true;
    api("/api/auth/eu")
      .then((u) => ativo && setUtilizador(u))
      .catch((err) => {
        if (ativo && err.status === 401) {
          guardarToken(null);
          setToken(null);
        }
      })
      .finally(() => ativo && setCarregando(false));
    return () => {
      ativo = false;
    };
  }, [token]);

  // Liga (ou volta a ligar) o Socket.IO sempre que a sessão muda.
  useEffect(() => {
    if (carregando) return;
    const opcoes = { auth: token ? { token } : {}, transports: ["websocket"] };
    const s = SOCKET_URL ? io(SOCKET_URL, opcoes) : io(opcoes);
    s.on("connect", () => setLigado(true));
    s.on("disconnect", () => setLigado(false));
    setSocket(s);
    return () => {
      s.disconnect();
      setSocket(null);
      setLigado(false);
    };
  }, [token, carregando, versaoSocket]);

  const iniciarSessao = useCallback((resposta) => {
    guardarToken(resposta.token);
    definirToken(resposta.token);
    setUtilizador(resposta.utilizador);
    setToken(resposta.token);
  }, []);

  const entrar = useCallback(
    async (email, password) => {
      const resposta = await api("/api/auth/login", { metodo: "POST", corpo: { email, password } });
      iniciarSessao(resposta);
      return resposta.utilizador;
    },
    [iniciarSessao]
  );

  const registar = useCallback(
    async (dados) => {
      const resposta = await api("/api/auth/registo", { metodo: "POST", corpo: dados });
      iniciarSessao(resposta);
      return resposta;
    },
    [iniciarSessao]
  );

  const sair = useCallback(() => {
    guardarToken(null);
    definirToken(null);
    setUtilizador(null);
    setToken(null);
  }, []);

  const recarregar = useCallback(async () => {
    if (!token) return;
    const novo = await api("/api/auth/eu");
    if (Boolean(utilizadorRef.current?.moderaCurso) !== Boolean(novo.moderaCurso)) {
      setVersaoSocket((v) => v + 1);
    }
    setUtilizador(novo);
  }, [token]);

  return (
    <SessaoContexto.Provider
      value={{ utilizador, token, carregando, socket, ligado, entrar, registar, sair, recarregar }}
    >
      {children}
    </SessaoContexto.Provider>
  );
}

export function useSessao() {
  return useContext(SessaoContexto);
}
