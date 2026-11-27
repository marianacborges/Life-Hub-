# Life Hub

App pessoal para organizar metas e objetivos até o fim do ano: metas com etapas, contagens regressivas, hábitos com sequência de dias, diário, vitórias e um coach de IA.

Feito com React 19, TanStack Start, Tailwind 4, Supabase (login com Google e dados) e a API do Claude (coach).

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

## Publicar

`bun run build` gera um servidor Node em `.output/`. Para Vercel, Netlify ou Cloudflare, defina a variável `NITRO_PRESET` (por exemplo `vercel`) antes do build. Cadastre no provedor as mesmas variáveis do `.env`.
