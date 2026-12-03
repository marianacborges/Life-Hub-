// Usado na publicação: liga a prévia de teste (<site>/teste/) ao site normal.
// O GitHub Pages só usa o 404.html da raiz. Para um link direto como /teste/planner abrir a
// versão de teste, o 404 da raiz manda para /teste/?p=/planner e a página de teste volta o
// endereço para /teste/planner antes do app carregar (o app nem percebe o desvio).
import fs from "node:fs";

const [rootDir, base] = process.argv.slice(2); // ex.: .output/public  /Life-Hub-/
const test = `${base}teste/`;
const inject = (file, js) => {
  const html = fs.readFileSync(file, "utf8");
  fs.writeFileSync(file, html.replace("<head>", `<head><script>${js}</script>`));
};

// 404 da raiz: endereço da prévia → abre a prévia guardando o caminho.
inject(
  `${rootDir}/404.html`,
  `(function(){var t=${JSON.stringify(test)},l=location;if(l.pathname.indexOf(t)===0){l.replace(t+"?p="+encodeURIComponent(l.pathname.slice(t.length)+l.search)+l.hash)}})()`,
);
// Páginas da prévia: devolve o caminho original antes do app ler o endereço.
for (const f of ["index.html", "404.html"])
  inject(
    `${rootDir}/teste/${f}`,
    `(function(){var t=${JSON.stringify(test)},q=new URLSearchParams(location.search).get("p");if(q!==null){history.replaceState(null,"",t+q.replace(/^\\//,"")+location.hash)}})()`,
  );
