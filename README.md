# Life Hub

App pessoal para organizar metas e objetivos até o fim do ano: metas com etapas, contagens regressivas, hábitos com sequência de dias, diário e vitórias.

Feito com React 19, TanStack Start e Tailwind 4. Não tem servidor, conta nem banco de dados: **tudo fica salvo no navegador** de quem usa.

## Seus dados

- Cada navegador tem os seus próprios dados (o celular e o notebook não se sincronizam sozinhos).
- Limpar os dados do navegador apaga tudo. Em **Configurações → Backup**, baixe um backup de vez em quando.
- Para levar para outro aparelho: baixe o backup em um e use **Restaurar backup** no outro.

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
