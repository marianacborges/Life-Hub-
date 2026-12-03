# Life Hub

App pessoal para organizar metas e objetivos até o fim do ano: planner (visão anual, mensal, semanal e diária com compromissos e rastreador de hábitos), metas com etapas, contagens regressivas, hábitos com sequência de dias, diário e vitórias.

Feito com React 19, TanStack Start e Tailwind 4. **Tudo fica salvo no navegador** (funciona sem internet) e, entrando com uma conta, é sincronizado em tempo real pelo Supabase.

## Seus dados

- Cada navegador tem os seus próprios dados. Para manter celular e computador iguais, entre com a mesma conta em **Configurações → Sincronização** (abaixo).
- Limpar os dados do navegador apaga tudo. Em **Configurações → Backup**, baixe um backup de vez em quando.
- Para levar para outro aparelho: baixe o backup em um e use **Restaurar backup** no outro.

## Sincronização em tempo real (Supabase)

O que você digita num aparelho aparece nos outros em poucos segundos, sem recarregar.

- Projeto Supabase **life-hub** (região São Paulo). Tabela `life_hub_state`: uma linha por conta com todos os dados; as regras do banco (RLS) só deixam cada conta ler e gravar a própria linha, e o Realtime avisa os outros aparelhos.
- O endereço e a chave pública do projeto ficam em `src/lib/cloud-sync.ts` (podem ser trocados por `VITE_SUPABASE_URL` e `VITE_SUPABASE_PUBLISHABLE_KEY`). A chave pública é feita para ficar no site; **nunca** coloque a chave `service_role` no app.
- O app salva primeiro no aparelho e envia logo depois. Sem internet, guarda e envia quando a conexão voltar. Mudanças feitas em dois aparelhos ao mesmo tempo são juntadas item a item.
- Para o link de confirmação do e-mail voltar para o site: no Supabase, em **Authentication → URL Configuration**, use `https://marianacborges.github.io/Life-Hub-/` como *Site URL* e adicione `https://marianacborges.github.io/Life-Hub-/**` em *Redirect URLs*.
- Depois de criar a sua conta, dá para fechar o cadastro de novas pessoas em **Authentication → Sign In / Providers → Allow new users to sign up**.

## Publicar no GitHub Pages (grátis)

O site fica em **https://marianacborges.github.io/Life-Hub-/** e é atualizado sozinho a cada push na `main`.

1. No GitHub, abra **Settings > Pages** e, em *Source*, escolha **GitHub Actions**.
2. Abra a aba **Actions**, escolha "Publicar no GitHub Pages" e clique em **Run workflow** (ou faça um push).

## Rodar no computador

Requisitos: [Bun](https://bun.sh) (ou Node.js 22+).

```sh
bun install
bun run dev            # http://localhost:3000
```

Outros comandos: `bun run test` e `bun run build`.
