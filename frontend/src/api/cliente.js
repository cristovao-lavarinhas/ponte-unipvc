// Cliente da API REST. Em desenvolvimento usa o proxy do Vite (URL relativo);
// em produção, VITE_API_URL aponta para o backend no Render.
export const API_URL = import.meta.env.VITE_API_URL || "";

// Endereço do Socket.IO: o mesmo backend; em desenvolvimento, o backend local.
// eslint-disable-next-line no-undef
export const SOCKET_URL = API_URL || (import.meta.env.DEV ? __SOCKET_LOCAL__ : "");

let tokenAtual = null;

export function definirToken(token) {
  tokenAtual = token;
}

export class ErroApi extends Error {
  constructor(status, dados) {
    const detalhes = dados?.detalhes;
    super(detalhes?.length ? detalhes.join(". ") : dados?.erro || "Ocorreu um erro inesperado");
    this.status = status;
  }
}

export async function api(caminho, { metodo = "GET", corpo } = {}) {
  let resposta;
  try {
    resposta = await fetch(API_URL + caminho, {
      method: metodo,
      headers: {
        ...(corpo !== undefined ? { "Content-Type": "application/json" } : {}),
        ...(tokenAtual ? { Authorization: `Bearer ${tokenAtual}` } : {}),
      },
      body: corpo !== undefined ? JSON.stringify(corpo) : undefined,
    });
  } catch {
    throw new ErroApi(0, { erro: "Não foi possível contactar o servidor. Verifica a ligação." });
  }

  const dados = await resposta.json().catch(() => null);
  if (!resposta.ok) throw new ErroApi(resposta.status, dados);
  return dados;
}
