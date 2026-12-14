// Envio de emails por SMTP (Gmail, Brevo, Outlook, servidor do IPVC, ...).
// Sem SMTP_HOST definido, os emails não são enviados: o link aparece só na consola do servidor,
// o que chega para desenvolvimento.
const nodemailer = require("nodemailer");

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
    });
  }
  return transporte;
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
  const smtp = obterTransporte();

  if (!smtp) {
    console.log(`[email] (sem SMTP configurado) Verificação para ${utilizador.email}: ${url}`);
    return { url, enviado: false };
  }

  try {
    await smtp.sendMail({
      from: process.env.EMAIL_REMETENTE || process.env.SMTP_USER,
      to: utilizador.email,
      ...mensagemVerificacao(utilizador, url),
    });
    return { url, enviado: true };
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
  const smtp = obterTransporte();

  if (!smtp) {
    console.log(`[email] (sem SMTP configurado) Código de mentor para ${email}: ${codigo}`);
    return { enviado: false };
  }

  try {
    await smtp.sendMail({
      from: process.env.EMAIL_REMETENTE || process.env.SMTP_USER,
      to: email,
      ...mensagemCodigo(codigo),
    });
    return { enviado: true };
  } catch (err) {
    console.error(`[email] Falhou o envio para ${email}: ${err.message}`);
    return { enviado: false };
  }
}

module.exports = { enviarEmailVerificacao, enviarCodigoMentor };
