// Mesma regra do backend (DOMINIO_ALUNOS): só alunos se inscrevem como moderadores.
const EMAIL_ALUNO = /@alunos\.ipvc\.pt$/i;

export function temEmailAluno(utilizador) {
  return Boolean(utilizador && EMAIL_ALUNO.test(utilizador.email));
}

// Moderadores promovidos pelo script (papel) ou inscritos num curso (moderaCurso).
export function podeModerar(utilizador) {
  return Boolean(utilizador && (utilizador.papel === "moderador" || utilizador.moderaCurso));
}
