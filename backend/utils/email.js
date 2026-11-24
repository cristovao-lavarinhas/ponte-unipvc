// Envio de emails. Por agora só escreve na consola do servidor;
// o envio real (Nodemailer, Resend, ...) entra aqui mais tarde sem mudar o resto do código.

// O link abre a página do frontend, que confirma o email através da API.
// Sem FRONTEND_URL, aponta diretamente para a API (útil para testar pelo Swagger).
function urlVerificacao(token) {
  if (process.env.FRONTEND_URL) {
    return `${process.env.FRONTEND_URL.replace(/\/$/, "")}/verificar-email?token=${token}`;
  }
  const base = process.env.API_URL || `http://localhost:${process.env.PORT || 4000}`;
  return `${base}/api/auth/verificar-email?token=${token}`;
}

async function enviarEmailVerificacao(utilizador, token) {
  const url = urlVerificacao(token);
  console.log(`[email] Verificação para ${utilizador.email}: ${url}`);
  return url;
}

module.exports = { enviarEmailVerificacao };
