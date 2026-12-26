# App de estudo de mandarim

Fonte da página `public/estudo-chines.html`, que o site publica em `<site>/estudo-chines.html`.

Para mudar algo, edite os arquivos de `src/`, rode o comando abaixo e envie a fonte junto com a página montada:

```sh
node estudo-mandarim/montar.cjs
```

- `src/`: tela, estilo e código. `quiz.json` tem as questões do HSK 1.
- `dados-roteiro.json`: lições, páginas dos livros, vídeos e títulos de imersão.
- `arte/` e `fontes/`: desenhos e letras, que vão dentro da página.

Não renomeie a página nem a chave `estudo-chines` do navegador, porque o progresso salvo depende delas. Os PDFs dos livros não entram no repositório: no site, a pessoa escolhe a pasta `livros` do próprio computador.
