# Ponte UNIPVC

Plataforma onde os **candidatos ao ensino superior** fazem perguntas sobre os cursos do Instituto Politécnico de Viana do Castelo (IPVC) e recebem respostas de **alunos atuais verificados** (mentores) pelo email institucional.

Projeto da unidade curricular de Sistemas de Informação em Rede (SIR), 2026/27. Grupo G18.

| | |
|---|---|
| **Protótipo publicado** | https://ponte-unipvc-5dj7.onrender.com |
| **API** | https://ponte-unipvc-api-5dj7.onrender.com |
| **Documentação da API (Swagger)** | https://ponte-unipvc-api-5dj7.onrender.com/api/docs |

> O alojamento é o plano gratuito do Render: a API adormece ao fim de 15 minutos sem pedidos. **O primeiro acesso pode demorar cerca de 1 minuto.** Se aparecer "Não foi possível contactar o servidor", espera um pouco e recarrega a página.

## Como testar

### 1. Sem conta

Abre o protótipo e escolhe um curso. Podes ver as perguntas, as respostas dos mentores, os temas, as perguntas mais úteis da semana e os números da comunidade.

### 2. Com as contas de demonstração

Os emails usados no protótipo são fictícios, por isso não recebem a confirmação de email nem o código de 6 dígitos. Para testar as funcionalidades que exigem conta confirmada, usa estas contas (password de todas: `demo1234`):

| Conta | Email | O que permite testar |
|---|---|---|
| Candidato | `ana@demo.ponte` | Perguntar, votar, seguir perguntas, receber avisos, denunciar |
| Candidato | `bruno@demo.ponte` | Igual (útil para ver o tempo real entre duas janelas) |
| Mentor (Engenharia Informática) | `demo.rui@ipvc.pt` | Responder e complementar respostas no seu curso |
| Mentor (Enfermagem) | `demo.ines@ipvc.pt` | Responder no seu curso (e ver que não pode responder noutros) |
| Moderador | `moderador@demo.ponte` | Painel de moderação: fila de denúncias, ocultar, manter e repor |

Todos os nomes, contas e conteúdos de demonstração são inventados.

### 3. Percurso sugerido

1. Entra como **Ana**, abre *Engenharia Informática* e faz uma pergunta.
2. Numa janela privada, entra como **Rui** (mentor) e responde. A resposta aparece na janela da Ana sem recarregar, e ela recebe um aviso no sino.
3. Como Ana, vota na resposta e denuncia um conteúdo.
4. Entra como **moderador** e decide a denúncia em *Moderação*.

### 4. Registo de contas novas

- **Candidato:** *Entrar → Criar conta*. A conta fica criada, mas até confirmar o email só pode ler.
- **Mentor:** *Quero ser mentor*. Exige um email `@alunos.ipvc.pt` ou `@ipvc.pt` e um código de 6 dígitos enviado para esse email.
- **Moderador:** *Ser moderador*. Qualquer aluno com o email `@alunos.ipvc.pt` confirmado inscreve-se e fica logo moderador do seu curso, sem aprovação. O limite é de 10 moderadores por curso.

Com emails fictícios estes registos não se conseguem concluir. Para isso servem as contas de demonstração.

## Funcionalidades

- **Cursos** do IPVC organizados por escola, com pesquisa, número de perguntas e de mentores, e ligação à página oficial do curso.
- **Perguntas** por curso, organizadas por tema (aulas, carga de trabalho, saídas profissionais, vida na cidade, propinas e bolsas, praxe e integração).
- **Respostas de mentores verificados**: só alunos com email institucional confirmado respondem, e só no seu curso. Outros mentores podem acrescentar complementos.
- **Votos** em perguntas e respostas, e destaque das perguntas mais úteis da semana.
- **Seguir perguntas** e **avisos** (sino) quando há respostas novas.
- **Tempo real** (Socket.IO): novas perguntas, respostas, votos e decisões de moderação aparecem sem recarregar a página.
- **Denúncias e moderação**: fila de denúncias agrupada por conteúdo, com as decisões ocultar, manter e repor. Os moderadores inscritos só moderam o seu curso.
- **Segurança**: passwords com bcrypt, sessões com JWT, limite de tentativas no login e nos códigos, código de 6 dígitos com expiração (10 minutos) e máximo de 5 tentativas, permissões por papel.
- **Tema claro e escuro**, adaptado a telemóvel.
- **API REST documentada** em OpenAPI/Swagger.

## Limitações conhecidas

- **Emails fictícios:** a confirmação de email e o código de mentor não chegam a ninguém. Usa as contas de demonstração.
- **Sessões ao vivo:** a página existe, mas a funcionalidade ainda está em desenvolvimento.
- **Lista de cursos incompleta:** só tem 7 cursos confirmados. Falta completá-la a partir da lista oficial do concurso 2026/27.
- **Arranque lento:** a API adormece no plano gratuito do Render (ver acima).
- **Sem recuperação de password, edição de perfil nem eliminação de conta** nesta versão.
- **Plataforma criada por estudantes:** não substitui a informação oficial do IPVC.

## Tecnologias

| Parte | Tecnologia |
|---|---|
| Frontend | React 19, React Router, Vite, Tailwind CSS |
| Backend | Node.js, Express 5, Socket.IO |
| Base de dados | MongoDB Atlas (Mongoose) |
| Emails | API do Brevo |
| Alojamento | Render (API como Web Service, frontend como Static Site) |
| Testes | `node:test` (testes de integração da API) |

## Correr localmente

Requisitos: Node.js 24 e MongoDB (local ou Atlas).

```bash
# API (porta 4000)
cd backend
cp .env.example .env        # preencher MONGODB_URI e JWT_SECRET
npm install
npm run seed                # cursos
npm run seed:demo           # opcional: contas e conteúdos de demonstração
npm run dev

# Frontend (porta 5173), noutro terminal
cd frontend
npm install
npm run dev
```

Em desenvolvimento, com `MOSTRAR_LINK_VERIFICACAO=true`, o link de confirmação e o código de 6 dígitos aparecem no ecrã em vez de seguirem por email.

Testes da API: `cd backend && npm test` (usa uma base de dados própria, `ponte-unipvc-teste`, que é apagada em cada execução).

## Documentação

- [Publicação no Render](docs/publicacao-render.md)
- [Eventos em tempo real](backend/docs/tempo-real.md)
- [API (Swagger)](https://ponte-unipvc-api-5dj7.onrender.com/api/docs)

## Grupo G18

- NOME COMPLETO (representante)
- NOME COMPLETO
- NOME COMPLETO
