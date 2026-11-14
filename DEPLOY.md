# Deploy do OSV (Render)

Três peças: banco PostgreSQL, API (Docker: Fastify, Prisma e Chromium para o PDF) e frontend estático.
Tudo é criado de uma vez pelo `render.yaml` (Blueprint).

## 1. Antes de começar
- Código no GitHub, com `render.yaml` na raiz da branch `main`.
- Conta no Render com cartão cadastrado. **Não use os planos free para a turma**: o banco free expira e é
  apagado, e a API free dorme após alguns minutos parada (a primeira requisição leva cerca de 1 minuto).
- Chave do Gemini (`GEMINI_API_KEY`). Para a Etapa 4, com dados de alunos, use a API paga do Google.
- Um segredo SMTP para os e-mails de convite e recuperação de senha (opcional para testar).

## 2. Criar tudo
1. Render → **New** → **Blueprint** → escolha o repositório → **Apply**.
2. O Render pede os valores das variáveis `sync: false`. Preencha o que já souber; as duas URLs você só
   conhece depois do primeiro deploy (passo 3):

| Serviço | Variável | Valor |
|---|---|---|
| osv-backend | `GEMINI_API_KEY` | sua chave (só no painel do Render, nunca em arquivo) |
| osv-backend | `APP_URL`, `FRONTEND_URL` | endereço público do frontend, sem barra no final |
| osv-backend | `SMTP_HOST`, `SMTP_USER`, `SMTP_PASS`, `MAIL_FROM` | dados do seu provedor de e-mail |
| osv-frontend | `VITE_API_URL` | endereço público da API, sem barra no final |

`DATABASE_URL` e `JWT_SECRET` são criados pelo próprio Blueprint.

## 3. Ligar as pontas
Depois que os dois serviços existirem, copie os endereços (`https://osv-backend.onrender.com`,
`https://osv-frontend.onrender.com`; podem ter sufixo se o nome já estiver em uso) e:
1. em **osv-backend → Environment**: `APP_URL` e `FRONTEND_URL` = endereço do frontend;
2. em **osv-frontend → Environment**: `VITE_API_URL` = endereço da API;
3. **Manual Deploy** nos dois (o `VITE_API_URL` é embutido no build do frontend, então ele precisa rebuildar).

As migrações do banco rodam sozinhas quando a API inicia (`docker-entrypoint.sh`).

## 4. Deploy automático
O Render publica a API e o frontend sozinhos a cada push na `main` (`autoDeploy`). Se o serviço já existia
antes do Blueprint, confira em **Settings → Build & Deploy → Auto-Deploy = On**.
O workflow `.github/workflows/render-backend.yml` só confere se a API compila e se o schema do Prisma é
válido; ele não precisa de nenhum secret do GitHub.

## 5. Conferir
- `https://<api>/health` deve responder `{"status":"ok"}`.
- Abra o frontend, crie uma conta, crie um projeto, salve, peça ajuda ao tutor e **exporte um PDF**.
  A exportação do PDF abre o Chromium dentro da API: se falhar por falta de memória, suba o plano da API.
- Em caso de erro, veja os logs do osv-backend no painel.

## O que a API exige (e não sobe sem)
- `JWT_SECRET`: obrigatório; em produção não aceita os valores de exemplo.
- `DATABASE_URL`: obrigatório (o Prisma recusa sem ele).
- `APP_URL` (ou `CORS_ORIGIN`): origem liberada no CORS. Sem isso a API aceita qualquer origem.
- `LLM_PROVIDER=gemini` e `GEMINI_API_KEY`: sem `LLM_PROVIDER` o tutor tenta o Claude por padrão.

## Rodar localmente
```bash
cp .env.example .env     # preencha JWT_SECRET e as chaves
docker compose up --build
```
Frontend em http://localhost:5173 e API em http://localhost:3000. As migrações rodam ao subir a API.
Para rodar comandos do Prisma fora do Docker, passe a variável:
`DATABASE_URL=postgresql://osv:osv@localhost:5432/osv npx prisma migrate deploy`.

## Alternativas
- **Railway**: parecido com o Render (Docker + Postgres), com preço por uso.
- **Fly.io**: tem região em São Paulo (menor latência), mas exige mais configuração.
- **AWS**: serviria, mas é exagero para uma turma; os arquivos `main.tf` e `docker-compose.floci.yml` na
  raiz são experimentos e não fazem parte do deploy.
