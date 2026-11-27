# Life Hub

App pessoal para organizar metas e objetivos até o fim do ano: metas com etapas, contagens regressivas, hábitos com sequência de dias, diário e vitórias.

Feito com React 19, TanStack Start, Tailwind 4 e Supabase (login com Google e dados).

## Rodar no computador

Requisitos: [Bun](https://bun.sh) (ou Node.js 22+).

```sh
bun install
cp .env.example .env   # e preencha
bun run dev            # http://localhost:3000
```

Outros comandos: `bun run test`, `bun run build`, `bun run start` (roda o build de `.output/`).

## Configurar o Supabase (uma vez)

1. Crie um projeto em [supabase.com](https://supabase.com).
2. No **SQL Editor**, rode o arquivo `supabase/setup.sql`.
3. Em **Authentication > Providers**, ative o **Google** com um Client ID e Secret criados no Google Cloud Console. Lá, cadastre como URI de redirecionamento autorizado `https://SEU_PROJECT_ID.supabase.co/auth/v1/callback`.
4. Em **Authentication > URL Configuration**, coloque o endereço do app em *Site URL* e adicione `http://localhost:3000/auth` e `https://SEU-DOMINIO/auth` em *Redirect URLs*.
5. Copie a URL e a chave publicável (Project Settings > API) para o `.env`.

## Publicar no GitHub Pages (grátis)

O site fica em **https://marianacborges.github.io/Life-Hub-/** e é atualizado sozinho a cada push na `main`.

1. No GitHub, abra **Settings > Pages** e, em *Source*, escolha **GitHub Actions**.
2. Abra **Settings > Secrets and variables > Actions > Variables** e crie duas variáveis com os dados do Supabase:
   - `VITE_SUPABASE_URL`
   - `VITE_SUPABASE_PUBLISHABLE_KEY`
3. No Supabase, em **Authentication > URL Configuration**, adicione `https://marianacborges.github.io/Life-Hub-/auth` em *Redirect URLs*.
4. Abra a aba **Actions**, escolha "Publicar no GitHub Pages" e clique em **Run workflow** (ou faça um push).

## Publicar com servidor

`bun run build` gera um servidor Node em `.output/`. Para Vercel, Netlify ou Cloudflare, defina `NITRO_PRESET` (por exemplo `vercel`) antes do build e cadastre no provedor as mesmas variáveis do `.env`.
