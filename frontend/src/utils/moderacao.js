// Mesma regra do backend (DOMINIO_INSTITUCIONAL).
const EMAIL_INSTITUCIONAL = /@(alunos\.)?ipvc\.pt$/i;

export function temEmailInstitucional(utilizador) {
  return Boolean(utilizador && EMAIL_INSTITUCIONAL.test(utilizador.email));
}

// Moderadores promovidos pelo script (papel) ou inscritos num curso (moderaCurso).
export function podeModerar(utilizador) {
  return Boolean(utilizador && (utilizador.papel === "moderador" || utilizador.moderaCurso));
}
