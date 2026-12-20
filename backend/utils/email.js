// Envio de emails. Há duas formas, por esta ordem:
//   1. API HTTPS do Brevo (BREVO_API_KEY): funciona em qualquer alojamento, incluindo o plano
//      gratuito do Render, que bloqueia as portas de SMTP (25, 465 e 587).
//   2. SMTP (SMTP_HOST): Gmail, Outlook, servidor do IPVC, ... (no Render, só em planos pagos).
// Sem nenhuma das duas, os emails não são enviados: o link aparece só na consola do servidor,
// o que chega para desenvolvimento.
const nodemailer = require("nodemailer");

const API_BREVO = "https://api.brevo.com/v3/smtp/email";
const LIMITE_ENVIO_MS = 10000;

let transporte;

function obterTransporte() {
  if (!process.env.SMTP_HOST) return null;
  if (!transporte) {
    const porta = Number(process.env.SMTP_PORT) || 587;
    transporte = nodemailer.createTransport({
      host: process.env.SMTP_HOST,
      port: porta,
      secure: porta === 465,
      auth: process.env.SMTP_USER ? { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS } : undefined,
      // Uma porta bloqueada costuma ficar pendurada em vez de falhar logo.
      connectionTimeout: LIMITE_ENVIO_MS,
      greetingTimeout: LIMITE_ENVIO_MS,
    });
  }
  return transporte;
}

// "Ponte UNIPVC <nao-responder@exemplo.pt>" → { name, email }
function remetente() {
  const valor = (process.env.EMAIL_REMETENTE || process.env.SMTP_USER || "").trim();
  const partes = valor.match(/^\s*"?([^"<]*?)"?\s*<([^>]+)>\s*$/);
  return partes ? { name: partes[1] || "Ponte UNIPVC", email: partes[2] } : { name: "Ponte UNIPVC", email: valor };
}

async function enviarPorBrevo({ to, subject, text, html }) {
  const resposta = await fetch(API_BREVO, {
    method: "POST",
    headers: { "api-key": process.env.BREVO_API_KEY, "content-type": "application/json", accept: "application/json" },
    body: JSON.stringify({ sender: remetente(), to: [{ email: to }], subject, textContent: text, htmlContent: html }),
    signal: AbortSignal.timeout(LIMITE_ENVIO_MS),
  });
  if (!resposta.ok) {
    const corpo = await resposta.text().catch(() => "");
    throw new Error(`Brevo respondeu ${resposta.status}: ${corpo.slice(0, 200)}`);
  }
}

// Envia uma mensagem pela forma configurada. Devolve true se foi enviada, false se não há
// envio configurado. Lança erro se o envio falhar.
async function enviar(mensagem) {
  if (process.env.BREVO_API_KEY) {
    await enviarPorBrevo(mensagem);
    return true;
  }
  const smtp = obterTransporte();
  if (!smtp) return false;
  const { name, email } = remetente();
  await smtp.sendMail({ from: { name, address: email }, ...mensagem });
  return true;
}

// O link abre a página do frontend, que confirma o email através da API.
// Sem FRONTEND_URL, aponta diretamente para a API (útil para testar pelo Swagger).
function urlVerificacao(token) {
  if (process.env.FRONTEND_URL) {
    return `${process.env.FRONTEND_URL.replace(/\/$/, "")}/verificar-email?token=${token}`;
  }
  const base = process.env.API_URL || `http://localhost:${process.env.PORT || 4000}`;
  return `${base}/api/auth/verificar-email?token=${token}`;
}

function escapar(texto) {
  return String(texto).replace(
    /[&<>"']/g,
    (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]
  );
}

function mensagemVerificacao(utilizador, url) {
  const primeiroNome = String(utilizador.nome).split(/\s+/)[0];
  const motivo =
    utilizador.papel === "mentor"
      ? "Depois de confirmares, já podes responder às perguntas do teu curso."
      : "Depois de confirmares, já podes fazer perguntas, votar e seguir as perguntas que te interessam.";
  return {
    subject: "Confirma o teu email na Ponte UNIPVC",
    text: [
      `Olá ${primeiroNome},`,
      "",
      "Obrigado por te registares na Ponte UNIPVC. Para confirmar o teu email, abre este link:",
      url,
      "",
      motivo,
      "O link é válido durante 24 horas. Se não criaste esta conta, ignora este email.",
    ].join("\n"),
    html: `<div style="font-family:Arial,Helvetica,sans-serif;max-width:520px;margin:auto;color:#131b2e">
  <h2 style="color:#004ac6;margin-bottom:8px">Ponte UNIPVC</h2>
  <p>Olá ${escapar(primeiroNome)},</p>
  <p>Obrigado por te registares na Ponte UNIPVC. Para confirmar o teu email, carrega no botão:</p>
  <p style="margin:24px 0">
    <a href="${url}" style="background:#004ac6;color:#fff;padding:12px 20px;border-radius:10px;text-decoration:none;font-weight:bold">Confirmar email</a>
  </p>
  <p>${motivo}</p>
  <p style="color:#737686;font-size:13px">O link é válido durante 24 horas. Se não criaste esta conta, ignora este email.<br>
  Se o botão não funcionar, copia este endereço para o browser:<br>${url}</p>
</div>`,
  };
}

// Envia o link de confirmação. Devolve { url, enviado }.
// Uma falha no envio não impede o registo: a pessoa pode pedir um novo link.
async function enviarEmailVerificacao(utilizador, token) {
  const url = urlVerificacao(token);
  try {
    const enviado = await enviar({ to: utilizador.email, ...mensagemVerificacao(utilizador, url) });
    if (!enviado) console.log(`[email] (envio não configurado) Verificação para ${utilizador.email}: ${url}`);
    return { url, enviado };
  } catch (err) {
    console.error(`[email] Falhou o envio para ${utilizador.email}: ${err.message}`);
    return { url, enviado: false };
  }
}

function mensagemCodigo(codigo) {
  return {
    subject: `${codigo} é o teu código de mentor na Ponte UNIPVC`,
    text: [
      "Olá,",
      "",
      "Para confirmar que és estudante do IPVC e continuar o registo como mentor, usa este código:",
      "",
      codigo,
      "",
      "O código é válido durante 10 minutos. Se não pediste este código, ignora este email.",
    ].join("\n"),
    html: `<div style="font-family:Arial,Helvetica,sans-serif;max-width:520px;margin:auto;color:#131b2e">
  <h2 style="color:#004ac6;margin-bottom:8px">Ponte UNIPVC</h2>
  <p>Olá,</p>
  <p>Para confirmar que és estudante do IPVC e continuar o registo como mentor, usa este código:</p>
  <p style="margin:24px 0;font-size:32px;font-weight:bold;letter-spacing:8px;color:#004ac6">${codigo}</p>
  <p style="color:#737686;font-size:13px">O código é válido durante 10 minutos. Se não pediste este código, ignora este email.</p>
</div>`,
  };
}

// Envia o código de 6 dígitos do registo de mentores. Devolve { enviado }.
async function enviarCodigoMentor(email, codigo) {
  try {
    const enviado = await enviar({ to: email, ...mensagemCodigo(codigo) });
    if (!enviado) console.log(`[email] (envio não configurado) Código de mentor para ${email}: ${codigo}`);
    return { enviado };
  } catch (err) {
    console.error(`[email] Falhou o envio para ${email}: ${err.message}`);
    return { enviado: false };
  }
}

module.exports = { enviarEmailVerificacao, enviarCodigoMentor };
