// Origens autorizadas (frontend). Em produção definir CORS_ORIGIN com o domínio da Vercel;
// aceita vários separados por vírgulas. Sem CORS_ORIGIN aceita qualquer origem (desenvolvimento).
function origensPermitidas() {
  const valor = (process.env.CORS_ORIGIN || "").trim();
  if (!valor || valor === "*") return "*";
  return valor.split(",").map((o) => o.trim()).filter(Boolean);
}

module.exports = { origensPermitidas };
