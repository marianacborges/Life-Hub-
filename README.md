# Life Hub

App pessoal para organizar metas e objetivos até o fim do ano: planner (visão anual, mensal, semanal e diária com compromissos e rastreador de hábitos), metas com etapas, contagens regressivas, hábitos com sequência de dias, diário e vitórias.

Feito com React 19, TanStack Start e Tailwind 4. Não tem servidor nem banco de dados: **tudo fica salvo no navegador** e, se você quiser, sincronizado pelo seu Google Drive.

## Seus dados

- Cada navegador tem os seus próprios dados. Para manter celular e computador iguais, ligue a sincronização pelo Google Drive (abaixo).
- Limpar os dados do navegador apaga tudo. Em **Configurações → Backup**, baixe um backup de vez em quando.
- Para levar para outro aparelho: baixe o backup em um e use **Restaurar backup** no outro.

## Sincronização pelo Google Drive (opcional)

Mantém celular e computador iguais. Os dados ficam num arquivo da pasta oculta do **seu** Google Drive (só o Life Hub enxerga). Configuração única:

1. Em [console.cloud.google.com](https://console.cloud.google.com), crie um projeto (ex.: "Life Hub").
2. Em **APIs e serviços → Biblioteca**, ative a **Google Drive API**.
3. Em **Google Auth Platform** (tela de consentimento OAuth), clique em *Começar*: nome "Life Hub", seu e-mail, público **Externo**. Depois, em **Público-alvo → Usuários de teste**, adicione o seu Gmail.
4. Em **Clientes → Criar cliente**: tipo **Aplicativo da Web**; em *Origens JavaScript autorizadas* adicione `https://marianacborges.github.io` (e `http://localhost:3000` para testar no computador). Copie o **ID do cliente**.
5. No GitHub: **Settings → Secrets and variables → Actions → Variables → New repository variable**, nome `VITE_GOOGLE_CLIENT_ID`, valor = o ID do cliente. (Para rodar no computador, coloque a mesma linha num arquivo `.env`.)
6. Em **Actions → Publicar no GitHub Pages → Run workflow**.
7. No site, em cada aparelho: **Configurações → Sincronização → Conectar ao Google Drive**, com a mesma conta Google. O Google avisa que o app não foi verificado (é o seu próprio app): toque em *Continuar*.

O login do Google dura cerca de 1 hora; depois disso aparece **Reconectar Drive** no topo, e um toque resolve. Edições feitas nos dois aparelhos são juntadas item a item; se a mesma coisa for mudada nos dois, vale a mais recente.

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
