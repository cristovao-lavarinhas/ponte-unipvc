# Tempo real (Socket.IO)

O Socket.IO corre no mesmo servidor e na mesma porta da API REST. Não há salas de chat: o tempo real serve para atualizar as páginas sem recarregar, para as notificações e para a fila de moderação.

## Ligar

```js
import { io } from "socket.io-client";

// Anónimo (só para receber atualizações das páginas)
const socket = io("http://localhost:4000");

// Com sessão: o mesmo JWT do login
const socket = io("http://localhost:4000", { auth: { token } });
```

Com um token inválido ou expirado, a ligação é recusada (`connect_error` com a mensagem "Sessão inválida ou expirada").

## Salas automáticas

Ao ligar com sessão, o servidor coloca o socket nestas salas:

| Conta | Sala | Recebe |
|---|---|---|
| Qualquer conta | a do próprio utilizador | notificações de novas respostas às perguntas que segue |
| Mentor com email confirmado | a dos mentores do seu curso | notificações de novas perguntas no curso |
| Moderador | a da moderação | alterações da fila de moderação |

O papel e a confirmação do email são lidos quando o socket liga. Um mentor que confirma o email com a página aberta só começa a receber as notificações de novas perguntas depois de voltar a ligar.

## Eventos que o cliente envia

Todos aceitam um callback de confirmação, que recebe `{ ok: true }` ou `{ ok: false, erro }`.

| Evento | Argumento | Para quê |
|---|---|---|
| `curso:entrar` | slug do curso | Página do curso: receber novas perguntas e alterações |
| `curso:sair` | slug do curso | Sair da página do curso |
| `pergunta:entrar` | id da pergunta | Página da pergunta: receber novas respostas e alterações |
| `pergunta:sair` | id da pergunta | Sair da página da pergunta |

```js
socket.emit("curso:entrar", "engenharia-informatica", (r) => console.log(r)); // { ok: true }
```

## Eventos que o servidor envia

### Página do curso (`curso:entrar`)

| Evento | Dados | Quando |
|---|---|---|
| `pergunta:nova` | pergunta (como em `GET /api/cursos/:slug/perguntas`, sem `votada`/`seguida`) | Nova pergunta no curso |
| `pergunta:atualizada` | `{ _id, votos }` ou `{ _id, numRespostas }` | Voto, nova resposta principal, resposta ocultada ou reposta |
| `pergunta:removida` | `{ _id }` | Pergunta ocultada por um moderador |
| `conteudo:reposto` | `{ tipoAlvo: "Pergunta", _id }` | Pergunta reposta. O cliente volta a pedir a lista à API |

### Página da pergunta (`pergunta:entrar`)

| Evento | Dados | Quando |
|---|---|---|
| `resposta:nova` | resposta (como em `GET /api/perguntas/:id`, sem `votada`). Se `complementoDe` estiver preenchido, é um complemento | Nova resposta ou complemento |
| `resposta:atualizada` | `{ _id, votos }` | Voto numa resposta |
| `resposta:removida` | `{ _id }` | Resposta ocultada (os complementos dela também deixam de aparecer) |
| `pergunta:atualizada` | `{ _id, votos }` ou `{ _id, numRespostas }` | Igual à página do curso |
| `pergunta:removida` | `{ _id }` | Pergunta ocultada |
| `conteudo:reposto` | `{ tipoAlvo: "Resposta", _id, pergunta }` | Resposta reposta. O cliente volta a pedir a pergunta à API |

### Notificações (evento `notificacao`)

```js
// A quem segue a pergunta (nunca ao autor da resposta)
{ _id, tipo: "nova-resposta" | "complemento", lida: false,
  pergunta: { _id, titulo }, curso: { nome, slug },
  resposta: { _id }, autor: { nome }, criadaEm }

// Aos mentores com email confirmado do curso (nunca a quem perguntou)
{ _id, tipo: "nova-pergunta", lida: false,
  pergunta: { _id, titulo }, curso: { nome, slug }, autor: { nome }, criadaEm }
```

Os avisos ficam guardados na base de dados, por isso quem não estava ligado vê-os depois em
`GET /api/notificacoes` (o sino no cabeçalho). O `_id` é o mesmo da API, para marcar como lido com
`POST /api/notificacoes/:id/lida`. Os avisos apagam-se ao fim de 90 dias.

### Moderação (só moderadores)

| Evento | Dados | Quando |
|---|---|---|
| `moderacao:nova-denuncia` | `{ tipoAlvo, alvo, motivo, criadaEm }` | Nova denúncia |
| `moderacao:resolvida` | `{ tipoAlvo, alvo, decisao, estado, denunciasResolvidas }` | Um moderador ocultou, manteve ou repôs um conteúdo (`decisao`: `ocultar`, `manter` ou `repor`) |

O frontend pode atualizar a fila com estes dados ou voltar a pedir `GET /api/moderacao/fila`.

Os moderadores globais (promovidos pelo script) recebem os eventos de todo o site. Os alunos inscritos
como moderadores de um curso só recebem os eventos sobre conteúdos desse curso.

## Deploy

No Render, a API e o Socket.IO ficam no mesmo serviço, porque a Vercel não mantém ligações WebSocket abertas. Em produção, definir `CORS_ORIGIN` com o domínio do frontend na Vercel. A mesma variável aplica-se à API e ao Socket.IO.
