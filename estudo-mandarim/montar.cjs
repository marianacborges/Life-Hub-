// Monta public/estudo-chines.html, um arquivo só, a partir desta pasta: node estudo-mandarim/montar.cjs
const fs=require('fs'),g=require('path').join(__dirname,'src')+'/';
const up=__dirname+'/dados-roteiro.json';
const r=f=>fs.readFileSync(g+f,'utf8');
// o idioma aparece como "mandarim"; nacionalidade e cultura (nomes, comida, Ano-Novo) continuam "chinês"
const mandarim=t=>t.replace('"pt":"língua chinesa"','"pt":"mandarim"').replace(/(?<!nome )(?<!caractere )(?<!Ano-Novo )chinês/g,'mandarim').replace(/Chinês do dia/g,'Mandarim do dia');
const dados=mandarim(JSON.stringify(JSON.parse(fs.readFileSync(up,'utf8')))).replace(/</g,'\\u003c');
let h=r('modelo.html');
for(const[k,v]of[['/*CSS*/',r('estilo.css')],['/*DADOS*/',dados],['/*QUIZ*/',r('quiz.json').trim()],['/*JS*/',r('app.js').split('/*LIVROS*/').join(r('livros.js')).split('/*INTERATIVO*/').join(r('interativo.js')).split('/*FLASHCARDS*/').join(r('flashcards.js')).split('/*RESTANTE*/').join(r('restante.js')).split('/*LIGACAO*/').join(r('ligacao.js')).split('/*SINCRONIA*/').join(r('sincronia.js')).split('/*PAUSAS*/').join(r('pausas.js')).split('/*SEQUENCIA*/').join(r('sequencia.js').trim())]])h=h.split(k).join(v);
const b64=f=>fs.readFileSync(f).toString('base64');h=h.replace('/*FONTE*/',b64(__dirname+'/fontes/archivo-black-latin-400-normal.woff2'));
h=h.replace('/*FONTE2*/',b64(__dirname+'/fontes/gloock-latin-400-normal.woff2'));
for(const n of['galho','torii','lanterna','palacio','pagode','lua','flor','sol'])h=h.split(`url(/*${n}*/)`).join(`url(data:image/png;base64,${b64(__dirname+'/arte/'+n+'.png')})`);
h=h.split('url(/*renda*/)').join(`url(${require('./renda.cjs')})`);h=h.replace('/*ICONE*/','data:image/png;base64,'+b64(__dirname+'/arte/icone.png'));
const saida=require('path').join(__dirname,'../public/estudo-chines.html');fs.writeFileSync(saida,h);console.log(saida,h.length);
