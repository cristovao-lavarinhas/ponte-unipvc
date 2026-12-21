# Publicação no Render

A aplicação fica em três sítios, todos com plano gratuito:

| Parte | Onde | Endereço (se os nomes estiverem livres) |
|---|---|---|
| Base de dados | MongoDB Atlas (cluster M0) | — |
| API + Socket.IO | Render, Web Service `ponte-unipvc-api` | `https://ponte-unipvc-api.onrender.com` |
| Frontend | Render, Static Site `ponte-unipvc` | `https://ponte-unipvc.onrender.com` |

Os dois serviços do Render estão descritos em [`render.yaml`](../render.yaml) e são publicados a partir da branch `main`.

## 1. MongoDB Atlas

1. Criar um cluster **M0 (Free)**, de preferência na Europa (Frankfurt ou Paris, perto do Render).
2. **Database Access:** criar um utilizador com palavra-passe (só letras e números, para não ter de a codificar no URL).
3. **Network Access:** adicionar `0.0.0.0/0`. O plano gratuito do Render não tem IP fixo.
4. **Connect → Drivers:** copiar o endereço e acrescentar o nome da base de dados antes do `?`:
   `mongodb+srv://<utilizador>:<password>@<cluster>.mongodb.net/ponte-unipvc?retryWrites=true&w=majority`

## 2. Brevo (envio de emails)

O plano gratuito do Render bloqueia as portas de SMTP, por isso os emails são enviados pela API do Brevo (gratuito até 300 por dia).

1. Criar conta em brevo.com.
2. **Senders, Domains & Dedicated IPs → Senders:** adicionar o email que aparece como remetente e confirmá-lo pelo link que o Brevo envia.
3. **SMTP & API → API Keys:** criar uma chave (começa por `xkeysib-`).

## 3. Render

1. **New → Blueprint** e escolher o repositório `ponte-unipvc` (autorizar o acesso ao GitHub, se for pedido).
2. Preencher os valores pedidos:

| Variável | Serviço | Valor |
|---|---|---|
| `MONGODB_URI` | API | endereço do Atlas (passo 1) |
| `BREVO_API_KEY` | API | chave do Brevo (passo 2) |
| `EMAIL_REMETENTE` | API | `Ponte UNIPVC <email-verificado-no-brevo>` |
| `API_URL` | API | `https://ponte-unipvc-api.onrender.com` |
| `FRONTEND_URL` | API | `https://ponte-unipvc.onrender.com` |
| `CORS_ORIGIN` | API | `https://ponte-unipvc.onrender.com` |
| `VITE_API_URL` | Frontend | `https://ponte-unipvc-api.onrender.com` |

O `JWT_SECRET` é gerado pelo Render. `MOSTRAR_LINK_VERIFICACAO` fica a `false`. `MAX_MODERADORES_POR_CURSO` é opcional (10 por omissão).

3. Se o Render der outros endereços (por o nome já estar ocupado), corrigir as variáveis com os endereços reais e fazer **Manual Deploy** ao frontend: o `VITE_API_URL` só é lido durante o build.

Em cada deploy da API, o build corre `npm run seed`, que mantém os cursos iguais a `backend/seed/cursos.json` sem apagar nada.

## 4. Depois do primeiro deploy

O plano gratuito não tem consola no servidor, por isso estes comandos correm no computador, apontados para o Atlas (na pasta `backend`, em PowerShell):

```powershell
$env:MONGODB_URI = "<endereço do Atlas>"
npm run promover-moderador -- email@exemplo.pt   # moderador global; os alunos também se inscrevem sozinhos em /moderador
npm run seed:demo                                # opcional: dados de demonstração
Remove-Item Env:MONGODB_URI
```

## Limitações do plano gratuito

- A API adormece ao fim de 15 minutos sem pedidos; o primeiro pedido seguinte demora cerca de um minuto.
- O cluster M0 do Atlas tem 512 MB, o que chega para o protótipo.
