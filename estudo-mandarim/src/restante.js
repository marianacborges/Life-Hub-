/* ================= provas, prática, imersão e progresso ================= */
const FRACOS = {audicao: 'Audição', leitura: 'Leitura', escrita: 'Escrita'};
const dataBr = d => String(d).split('-').reverse().join('/');
const inteiro = (v, min, max) => Math.min(max, Math.max(min, parseInt(v, 10) || 0));
const abas = (base, itens, agora) => `<nav class="abas" aria-label="Partes desta página">${itens.map(([v, n]) => `<a href="#/${base}${v ? '/' + v : ''}" data-k="aba-${v}" ${v === agora ? 'aria-current="page"' : ''}>${n}</a>`).join('')}</nav>`;
const nivelAtual = () => POR_ID.get(S.atual).nivel;

/* ---------- provas ---------- */
const pastaProvas = n => nivelDe(n).materiais.find(x => /Mock Test/.test(x.nome));
const numerosProva = n => nivelDe(n).licoes.map(l => l.mockDepois).filter(Boolean);
const provasEmOrdem = () => [...S.provas].sort((a, b) => a.data < b.data ? -1 : a.data > b.data ? 1 : 0);
const passouProva = p => p.nota >= notaMin(p.nivel);
function pontoFraco() {
  const com = S.provas.filter(p => FRACOS[p.fraco]), n = {};
  for (const p of com) n[p.fraco] = (n[p.fraco] || 0) + 1;
  const max = Math.max(0, ...Object.values(n));
  return {total: com.length, max, quais: Object.keys(FRACOS).filter(k => n[k] === max && max)};
}
let formP = null;   // valores do formulário enquanto o nível muda
function telaProvas() {
  const r = rota();
  if (r.sub) {
    const p = S.provas.find(x => x.id === r.sub), v = formP || p || {data: diaLocal(), nivel: nivelAtual(), numero: null, nota: '', fraco: null, obs: ''};
    return `<div class="pagina"><h1 tabindex="-1">${p ? 'Editar prova' : 'Registrar prova'}</h1>${formProva(v, {livre: true, id: p?.id})}</div>`;
  }
  formP = null;
  const ps = provasEmOrdem().reverse(), f = pontoFraco(), n = nivelAtual();
  return `<div class="pagina"><h1 tabindex="-1">Provas simuladas</h1>
  <div class="bts"><a class="bt forte" href="#/provas/nova" data-k="pr-nova">Registrar prova</a>${linkMat(pastaProvas(n), `Abrir as provas do HSK ${n}`)}</div>
  ${f.max ? `<section class="bloco destaque"><h2>Ponto fraco mais frequente: ${f.quais.map(q => FRACOS[q].toLowerCase()).join(' e ')}</h2>
    <p>${f.quais.length > 1 ? `${plural(f.max, 'prova', 'provas')} para cada um, de ${f.total} com ponto fraco anotado.` : `Apareceu em ${f.max} de ${plural(f.total, 'prova com ponto fraco anotado', 'provas com ponto fraco anotado')}.`}</p>
    <div class="bts">${f.quais.map(q => q === 'audicao' ? '<a class="bt" href="#/pratica">Praticar audição</a>' : q === 'leitura' ? '<a class="bt" href="#/pratica/materiais">Ver materiais de leitura</a>' : '<a class="bt" href="#/pratica/materiais">Ver folhas de caracteres</a>').join('')}</div></section>` : ''}
  <section class="bloco"><h2>Histórico</h2>${ps.length ? `<ul class="linhas">${ps.map(p => `<li><div><p><b>HSK ${p.nivel}${p.numero ? `, prova ${p.numero}` : ''}</b> <span class="fraco">em ${esc(dataBr(p.data))}</span></p>
      <p><span class="nota">${p.nota}</span> de ${notaMax(p.nivel)}. ${passouProva(p) ? '<span class="situ">✓ Passou</span>' : `<span class="fraco">Para passar: ${notaMin(p.nivel)}</span>`}</p>
      ${FRACOS[p.fraco] ? `<p class="fraco">Ponto fraco: ${FRACOS[p.fraco].toLowerCase()}</p>` : ''}${p.obs ? `<p class="obs">${mix(p.obs)}</p>` : ''}</div>
      <div class="bts"><a class="bt leve" href="#/provas/${esc(p.id)}" aria-label="Editar a prova de ${esc(dataBr(p.data))}">Editar</a><button class="bt leve" data-a="prova-apagar" data-id="${esc(p.id)}" aria-label="Apagar a prova de ${esc(dataBr(p.data))}">Apagar</button></div></li>`).join('')}</ul>`
    : '<p class="fraco">Nenhuma prova registrada. No HSK 1, a primeira entra na fila depois da lição 5.</p>'}</section></div>`;
}
function telaProva(n, num) {
  return `<div class="pagina"><h1 tabindex="-1">${num ? `Prova simulada ${num} do HSK ${n}` : `Prova final do HSK ${n}`}</h1>
  <p>Abra a pasta de provas, faça ${num ? `a prova ${num}` : 'uma prova que ainda não fez'} e registre o resultado aqui.</p>
  <div class="bts">${linkMat(pastaProvas(n), 'Abrir a pasta de provas')}</div>${formProva({data: diaLocal(), nivel: n, numero: num, nota: '', fraco: null, obs: ''}, {})}</div>`;
}
function formProva(v, {livre, id}) {
  const n = v.nivel, fr = Object.entries(FRACOS).filter(([k]) => k !== 'escrita' || n > 2);
  return `<form class="form" data-form="prova" data-n="${n}" data-num="${v.numero || ''}" data-id="${esc(id || '')}" data-livre="${livre ? 1 : ''}">
    ${livre ? `<div class="dupla"><label class="campo">Nível<select name="nivel" data-c="prova-nivel" data-k="fp-nivel">${D.niveis.map(x => `<option value="${x.nivel}" ${x.nivel === n ? 'selected' : ''}>HSK ${x.nivel}</option>`).join('')}</select></label>
      <label class="campo">Prova<select name="numero"><option value="">Outra prova</option>${numerosProva(n).map(x => `<option value="${x}" ${x === v.numero ? 'selected' : ''}>Prova ${x}</option>`).join('')}</select></label></div>` : ''}
    <label class="campo">Data<input type="date" name="data" value="${esc(v.data)}" min="2000-01-01" max="${diaLocal()}" required></label>
    <label class="campo">Nota (0 a ${notaMax(n)})<input type="number" name="nota" min="0" max="${notaMax(n)}" inputmode="numeric" value="${esc(v.nota)}" required></label><p class="fraco">Para passar, são ${notaMin(n)} pontos ou mais.</p>
    <label class="campo">Ponto fraco<select name="fraco"><option value="">Não sei dizer</option>${fr.map(([k, t]) => `<option value="${k}" ${k === v.fraco ? 'selected' : ''}>${t}</option>`).join('')}</select></label>
    <label class="campo">Observação<textarea name="obs">${esc(v.obs)}</textarea></label>
    <div class="bts"><button class="bt forte">${id ? 'Salvar alterações' : 'Registrar prova'}</button><a class="bt" href="#/${livre ? 'provas' : 'hoje'}">Cancelar</a></div></form>`;
}
function lerProva(f) {
  const x = f.dataset;
  return {data: f.data.value, nivel: x.livre ? +f.nivel.value : +x.n, numero: +(x.livre ? f.numero.value : x.num) || null, nota: f.nota.value, fraco: f.fraco.value || null, obs: f.obs.value.trim()};
}
const diaDaProva = p => p.dia || diaLocal(new Date(+String(p.id).slice(1)));   // dia em que foi registrada
function contarProva(dia, v) {
  if (v > 0) { const d = S.dias[dia] ||= {habito: [], passos: []}; d.prova = (d.prova || 0) + 1; }
  else if (S.dias[dia]?.prova) { if (!--S.dias[dia].prova) delete S.dias[dia].prova; limparDia(dia); }
}
function gravarProva(f) {
  const v = lerProva(f), i = S.provas.findIndex(p => p.id === f.dataset.id); v.nota = +v.nota; formP = null;
  if (i >= 0) {
    const antes = S.provas[i]; S.provas[i] = {...antes, ...v}; salvar();
    recado('Prova alterada.', () => { const j = S.provas.findIndex(p => p.id === antes.id); if (j >= 0) S.provas[j] = antes; salvar(); render(); });
  } else {
    const p = {id: `p${Date.now()}`, dia: diaLocal(), ...v}; S.provas.push(p); contarProva(p.dia, 1); salvar();
    recado(`Prova registrada: ${p.nota} de ${notaMax(p.nivel)}. ${passouProva(p) ? 'Você passou.' : ''}`, () => { S.provas = S.provas.filter(y => y.id !== p.id); contarProva(p.dia, -1); salvar(); render(); });
  }
  irPara(f.dataset.livre ? '#/provas' : '#/hoje');
}

/* ---------- prática e materiais ---------- */
let nivelP = null;
const YT = {audicao: ['Audição', 'Ouça uma vez sem legenda. Depois repita com legenda e anote o que não entendeu.'], fala: ['Fala', '']};
function nomeMaterial(m) {
  let x = m.nome.match(/^HSK (\S+) (Standard Course Book|Workbook)( Audio| Answers)?$/);
  if (x) { const q = x[2] === 'Workbook' ? 'caderno' : 'livro'; return `${x[3] === ' Audio' ? `Áudios do ${q}` : x[3] ? `Gabarito do ${q}` : q === 'livro' ? 'Livro HSK' : 'Caderno HSK'} ${x[1]}`; }
  if ((x = m.nome.match(/^NEW HSK3\.0 (\d) BOOK & AUDIO$/))) return `Novo HSK 3.0, nível ${x[1]}: livro e áudios`;
  if (/Mock Test/.test(m.nome)) return 'Provas simuladas e anteriores';
  if (/Study Guide$/.test(m.nome)) return 'Guia de estudo do vocabulário';
  if (/Vocabulary List$/.test(m.nome)) return 'Lista de vocabulário';
  if (/Characters Practice Sheet$/.test(m.nome)) return 'Folha de caracteres para imprimir';
  return m.nome;
}
function telaPratica() {
  const aba = rota().sub || '', n = nivelP || nivelAtual();
  const seletor = `<div class="seg niveis" role="group" aria-label="Nível">${D.niveis.map(x => `<button class="bt" data-a="pratica-nivel" data-n="${x.nivel}" data-k="pn-${x.nivel}" aria-pressed="${x.nivel === n}">HSK ${x.nivel}</button>`).join('')}</div>`;
  let c;
  if (aba === 'materiais') {
    const nv = nivelDe(n), todos = [...nv.materiais, ...nv.caracteres], usados = new Set();
    const pega = f => todos.filter(m => !usados.has(m) && f(m.nome) && usados.add(m));
    const locais = [...new Set(nv.licoes.flatMap(l => [l.livro.arquivo, l.caderno.arquivo]))];
    const grupos = [['Áudios', pega(t => /(Book|Workbook) Audio$/.test(t))], ['Gabaritos', pega(t => /Answers$/.test(t))], ['Caracteres', pega(t => /Characters/.test(t))], ['Livros pelo link', pega(t => /(Course Book|Workbook|BOOK & AUDIO)$/.test(t))], ['Provas e vocabulário', pega(() => true)]];
    const achados = locais.filter(temArq);
    c = `${WEB && !podeEscolher ? '' : `<section class="bloco"><h2>Livros da sua pasta</h2><p class="fraco">${WEB ? achados.length ? 'Abrem do seu computador e não vão para a internet.' : 'Escolha a pasta para abrir os PDFs do seu computador.' : 'Abrem quando a pasta livros está ao lado desta página.'}</p>${achados.length ? '' : `<div class="bts">${botaoPasta(false)}</div>`}<ul class="links">${achados.map(a => `<li><a href="${pdfUrl(a, 1)}" target="_blank">${/Workbook/.test(a) ? 'Caderno' : 'Livro'} HSK ${esc(a.split('-')[1])}</a></li>`).join('')}</ul></section>`}
      ${grupos.filter(g => g[1].length).map(([t, ms]) => `<section class="bloco"><h2>${t}</h2><ul class="links">${ms.map(m => `<li>${linkMat(m, esc(nomeMaterial(m)), '')}</li>`).join('')}</ul></section>`).join('')}
      <section class="bloco"><h2>Sites de leitura</h2><p class="fraco">Os sites são em mandarim e servem para qualquer nível.</p><ul class="links">${D.sitesDeLeitura.map(s => `<li>${linkMat(s, esc(new URL(s.url).hostname.replace(/^www\./, '')), '')}</li>`).join('')}</ul></section>`;
  } else {
    const k = aba || 'audicao', vs = D[k].filter(v => v.niveis.includes(n));
    c = `${k === 'fala' ? `<section class="bloco destaque"><h2>Como praticar: shadowing</h2><ol class="metodo"><li>Ouça tudo uma vez, sem parar.</li><li>Volte e repita cada frase logo depois da pessoa. Imite o ritmo e os tons, não só as palavras.</li><li>Grave a sua voz no celular ou no computador.</li><li>Compare com o original e repita só os trechos diferentes.</li></ol></section>` : `<p>${YT.audicao[1]}</p>`}
      <section class="bloco"><h2>${plural(vs.length, 'vídeo', 'vídeos')} para o HSK ${n}</h2><ul class="linhas">${vs.map(v => `<li><div><p><a href="${esc(v.url)}" target="_blank" rel="noopener">${mix(v.nome)}</a></p><p class="fraco">${esc(v.canal)}</p></div><span class="dur">${esc(v.duracao)}<span class="sr"> de duração</span></span></li>`).join('')}</ul></section>`;
  }
  return `<div class="pagina"><h1 tabindex="-1">Prática e materiais</h1>${abas('pratica', [['', 'Audição'], ['fala', 'Fala'], ['materiais', 'Materiais']], aba)}${seletor}${c}</div>`;
}

/* ---------- imersão ---------- */
const GENEROS = {Historical: 'Histórico', History: 'História', Mystery: 'Mistério', 'Crime/Mystery': 'Crime|Mistério', Classics: 'Clássicos', School: 'Escola', Youth: 'Juventude', 'Childhood Sweethearts': 'Amor de infância', Modern: 'Moderno', Family: 'Família', 'Dongbei Renaissance': 'Renascimento de Dongbei', 'Ethnic Minority Author': 'Autoria de minoria étnica', War: 'Guerra', 'Coming of Age': 'Amadurecimento', 'Coming of age': 'Amadurecimento', 'Coming-of-Age': 'Amadurecimento', Friendship: 'Amizade', Contemporary: 'Contemporâneo', Feminism: 'Feminismo', Academic: 'Acadêmico', Politics: 'Política', Political: 'Política', Sociology: 'Sociologia', Economics: 'Economia', Law: 'Direito', Memoir: 'Memórias', Travel: 'Viagem', Interview: 'Entrevista', Autobiography: 'Autobiografia', Education: 'Educação', Journalism: 'Jornalismo', Jounalism: 'Jornalismo', Comedy: 'Comédia', Fantasy: 'Fantasia', 'Martial Arts': 'Artes marciais', Transmigration: 'Transmigração', GL: 'GL (romance entre mulheres)', BL: 'BL (romance entre homens)', 'Slice of Life': 'Cotidiano', Action: 'Ação', Adventure: 'Aventura', 'Time Travel': 'Viagem no tempo', Psychological: 'Psicológico', 'Thriller/Horror': 'Suspense|Terror', Supernatural: 'Sobrenatural', 'Sci-Fi': 'Ficção científica', 'Time Loop': 'Loop temporal', Literature: 'Literatura', Geography: 'Geografia', News: 'Notícias', General: 'Geral', Thriller: 'Suspense', Superhero: 'Super-herói', Emotional: 'Emocional', Tragedy: 'Tragédia', 'Dark Romance': 'Romance sombrio', Horror: 'Terror', Business: 'Negócios', Life: 'Vida', Revenge: 'Vingança', Sport: 'Esporte', 'Talk Show': 'Programa de entrevistas', 'Culture / Art / Society': 'Cultura, arte e sociedade', Knowledge: 'Conhecimento', Gaming: 'Jogos'};
const generosDe = h => [...new Set((h.generos || []).flatMap(g => (GENEROS[g] || g).split('|')))];
const SITS = {quero: 'Quero ver', vendo: 'Vendo', terminado: 'Terminado'};
const semAcento = t => String(t).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
const PASSO_HUB = 30;
let im = {q: '', tipo: '', gen: '', n: PASSO_HUB, sorteado: null};
const naLista = k => S.hub[k];
function filtrados(gen = im.gen) {
  const q = semAcento(im.q.trim());
  return [...HUB].filter(([, h]) => (!im.tipo || h.tipo === im.tipo) && (!gen || generosDe(h).includes(gen)) && (!q || semAcento(`${h.titulo} ${h.tituloChines || ''}`).includes(q))).map(x => x[0]);
}
const nomeHub = h => `${h.tituloChines ? `<p class="zh">${mix(h.tituloChines)}</p>` : ''}<p>${h.tituloChines ? mix(h.titulo) : `<b>${mix(h.titulo)}</b>`}</p>`;
const tipoHub = h => `<p class="fraco peq">${esc(h.tipo)}${generosDe(h).length ? `: ${esc(generosDe(h).join(', '))}` : ''}</p>`;
const botaoQuero = (k, i) => { const x = naLista(k); return x && x.sit !== 'quero' ? `<a class="bt leve" href="#/imersao/lista">✓ ${SITS[x.sit]}</a>` : `<button class="bt" data-a="hub-quero" data-hub="${esc(k)}" data-k="hq-${i}" aria-pressed="${!!x}">${x ? '✓ Quero ver' : 'Quero ver'}</button>`; };
const linkHub = h => h.meu && /^https?:\/\//i.test(h.link || '') ? `<a class="bt leve" href="${esc(h.link)}" target="_blank" rel="noopener" aria-label="Abrir ${esc(h.titulo)}">Abrir link</a>` : '';
const meuHub = h => h.meu ? `<div class="meu"><span class="peq">Cadastrado por você</span><a class="bt leve" href="#/imersao/${esc(h.id)}" aria-label="Editar ${esc(h.titulo)}">Editar</a>${linkHub(h)}</div>` : '';
const tiposHub = () => [...new Set([...HUB.values()].map(h => h.tipo))].sort((a, b) => a.localeCompare(b, 'pt'));

/* cadastro de títulos */
let formT = null;   // rascunho, para não perder o texto se a tela for redesenhada
const LIMPO = t => t.replace(/[|\s]+/g, ' ').trim();
function telaTitulo(id) {
  const t = S.titulos.find(x => x.id === id), q = im.q.trim(), tipos = tiposHub();
  const v = formT || (t ? {...t, generos: t.generos.join(', '), outro: ''} : {titulo: q && !filtrados().length ? q : '', tituloChines: '', tipo: im.tipo || '', outro: '', generos: '', link: '', lista: true});
  const campo = (nome, rotulo, extra = '') => `<label class="campo">${rotulo}<input type="text" name="${nome}" maxlength="${nome === 'link' ? 500 : 120}" value="${esc(v[nome])}" autocomplete="off" data-k="t-${nome}" ${extra}></label>`;
  return `<div class="pagina"><h1 tabindex="-1">${t ? 'Editar título' : 'Cadastrar título'}</h1>
  <form class="form" data-form="titulo" data-id="${esc(t?.id || '')}">
    ${campo('titulo', 'Título', 'required')}${campo('tituloChines', 'Título em mandarim (opcional)', 'lang="zh-CN"')}
    <label class="campo">Tipo<select name="tipo" required data-c="titulo-tipo" data-k="t-tipo"><option value="">Escolha</option>${tipos.map(x => `<option ${x === v.tipo ? 'selected' : ''}>${esc(x)}</option>`).join('')}<option value="+" ${v.tipo === '+' ? 'selected' : ''}>Outro tipo</option></select></label>
    <label class="campo" id="t-outro" ${v.tipo === '+' ? '' : 'hidden'}>Qual tipo?<input type="text" name="outro" maxlength="40" value="${esc(v.outro)}" autocomplete="off" placeholder="Ex.: Música" data-k="t-outro"></label>
    ${campo('generos', 'Gêneros (opcional, separe por vírgula)', 'placeholder="Ex.: Romance, Comédia"')}${campo('link', 'Link (opcional)', 'inputmode="url" placeholder="https://"')}
    ${t ? '' : `<label class="marcar"><input type="checkbox" name="lista" ${v.lista ? 'checked' : ''}><span>Colocar em "Quero ver"</span></label>`}
    <p class="erro-lig" id="t-erro" role="alert"></p>
    <div class="bts"><button class="bt forte">${t ? 'Salvar alterações' : 'Cadastrar título'}</button><a class="bt" href="#/imersao${t && S.hub[chaveMeu(t)] ? '/lista' : ''}">Cancelar</a>${t ? `<button type="button" class="bt leve" data-a="titulo-apagar" data-id="${esc(t.id)}">Apagar título</button>` : ''}</div></form></div>`;
}
function lerTitulo(f) { return {titulo: f.titulo.value, tituloChines: f.tituloChines.value, tipo: f.tipo.value, outro: f.outro.value, generos: f.generos.value, link: f.link.value, lista: !!f.lista?.checked}; }
function generosDigitados(txt) { // aproveita a grafia dos gêneros que já existem
  const tem = new Map([...HUB.values()].flatMap(generosDe).map(g => [semAcento(g), g]));
  return [...new Set(txt.split(/[,;，、]/).map(LIMPO).filter(Boolean).map(g => tem.get(semAcento(g)) || g[0].toUpperCase() + g.slice(1)))].slice(0, 10);
}
function gravarTitulo(f) {
  const v = lerTitulo(f), id = f.dataset.id, erro = (m, c) => { $('#t-erro').textContent = m; f[c].focus(); };
  const titulo = LIMPO(v.titulo), tituloChines = LIMPO(v.tituloChines); let tipo = LIMPO(v.tipo === '+' ? v.outro : v.tipo), link = v.link.trim();
  if (!titulo) return erro('Escreva o título.', 'titulo');
  if (!tipo) return erro('Diga qual é o tipo.', v.tipo === '+' ? 'outro' : 'tipo');
  tipo = tiposHub().find(x => semAcento(x) === semAcento(tipo)) || tipo[0].toUpperCase() + tipo.slice(1);
  if (link && !/^[a-z][a-z\d+.-]*:/i.test(link)) link = `https://${link}`;
  if (link) { let u; try { u = new URL(link); } catch {} if (!u || !/^https?:$/.test(u.protocol) || !u.hostname.includes('.')) return erro('Confira o link. Ele precisa ser o endereço de um site.', 'link'); link = u.href; }
  const igual = semAcento(titulo);
  if ([...HUB].some(([k, h]) => k !== `meu|${id}` && h.tipo === tipo && [h.titulo, h.tituloChines].some(x => x && semAcento(x) === igual))) return erro(`"${titulo}" já está na Imersão como ${tipo}. Busque em Explorar.`, 'titulo');
  const novo = {titulo, tituloChines: tituloChines === titulo ? '' : tituloChines, tipo, generos: generosDigitados(v.generos), link}, i = S.titulos.findIndex(x => x.id === id);
  formT = null;
  if (i >= 0) {
    const antes = S.titulos[i]; S.titulos[i] = {...antes, ...novo}; juntarMeus(); salvar(); irPara(S.hub[chaveMeu(antes)] ? '#/imersao/lista' : '#/imersao');
    recado('Título alterado.', () => { const j = S.titulos.findIndex(x => x.id === antes.id); if (j >= 0) S.titulos[j] = antes; juntarMeus(); salvar(); render(); });
  } else {
    const t = {id: `t${Date.now()}`, ...novo}, k = chaveMeu(t); S.titulos.push(t); if (v.lista) S.hub[k] = {sit: 'quero', nota: null, min: 0};
    Object.assign(im, {q: '', tipo: '', gen: '', n: PASSO_HUB}); juntarMeus(); salvar(); irPara(v.lista ? '#/imersao/lista' : '#/imersao');
    recado('Título cadastrado.', () => { S.titulos = S.titulos.filter(x => x.id !== t.id); delete S.hub[k]; juntarMeus(); salvar(); render(); });
  }
}
function telaImersao() {
  const r = rota().sub; if (r && r !== 'lista') return telaTitulo(r);
  formT = null;
  const aba = r || '', n = Object.keys(S.hub).filter(k => HUB.has(k)).length;
  const topo = `<h1 tabindex="-1">Imersão</h1><p class="fraco">Esta é uma lista de indicações. Procure o título em outro site ou aplicativo.</p>${abas('imersao', [['', 'Explorar'], ['lista', `Minha lista${n ? ` (${n})` : ''}`]], aba)}`;
  if (aba === 'lista') return `<div class="pagina">${topo}${listaHub()}</div>`;
  const tipos = tiposHub();
  return `<div class="pagina">${topo}<div class="filtros"><label class="campo busca">Buscar título<input type="text" value="${esc(im.q)}" data-im="q" data-k="im-q" autocomplete="off" placeholder="Em mandarim, pinyin ou inglês"></label>
    <label class="campo">Tipo<select data-c="im-tipo" data-k="im-tipo"><option value="">Todos</option>${tipos.map(t => `<option ${t === im.tipo ? 'selected' : ''}>${esc(t)}</option>`).join('')}</select></label>
    <label class="campo">Gênero<select data-c="im-gen" data-k="im-gen"><option value="">Todos</option>${generosDoTipo().map(g => `<option ${g === im.gen ? 'selected' : ''}>${esc(g)}</option>`).join('')}</select></label></div>
    <div id="im-res"></div></div>`;
}
function generosDoTipo() { return [...new Set([...HUB.values()].filter(h => !im.tipo || h.tipo === im.tipo).flatMap(generosDe))].sort((a, b) => a.localeCompare(b, 'pt')); }
function pintarImersao() {
  const el = $('#im-res'); if (!el) return;
  const ks = filtrados(), filtrou = im.q.trim() || im.tipo || im.gen, s = im.sorteado && HUB.get(im.sorteado);
  comFoco(() => { el.innerHTML = `<div class="bts"><button class="bt forte" data-a="im-sortear" data-k="im-sortear" ${ks.length ? '' : 'disabled'}>Sortear um para mim</button><a class="bt" href="#/imersao/novo" data-k="im-novo">Cadastrar título</a>${filtrou ? '<button class="bt leve" data-a="im-limpar" data-k="im-limpar">Limpar filtros</button>' : ''}</div>
    ${s ? `<section class="sug sorteado" aria-label="Título sorteado"><div>${nomeHub(s)}${tipoHub(s)}${meuHub(s)}</div><div class="bts">${botaoQuero(im.sorteado, 's')}</div></section>` : ''}
    <h2 role="status">${ks.length ? plural(ks.length, 'título', 'títulos') : 'Nenhum título com esses filtros'}</h2>
    <ul class="linhas">${ks.slice(0, im.n).map((k, i) => `<li><div>${nomeHub(HUB.get(k))}${tipoHub(HUB.get(k))}${meuHub(HUB.get(k))}</div><div class="bts">${botaoQuero(k, i)}</div></li>`).join('')}</ul>
    ${ks.length > im.n ? `<button class="bt" data-a="im-mais" data-k="im-mais">Mostrar mais ${Math.min(PASSO_HUB, ks.length - im.n)}</button>` : ''}`; });
}
const minutosHub = () => Object.values(S.hub).reduce((s, x) => s + (x.min || 0), 0);
const duracao = m => m < 60 ? `${m} min` : `${Math.floor(m / 60)} h${m % 60 ? ` ${m % 60} min` : ''}`;
function listaHub() {
  const ks = Object.keys(S.hub).filter(k => HUB.has(k)), tot = minutosHub(), novo = '<div class="bts"><a class="bt" href="#/imersao/novo" data-k="im-novo">Cadastrar título</a></div>';
  if (!ks.length) return `<p>Sua lista está vazia. Em Explorar, toque em "Quero ver" nos títulos que chamarem sua atenção, ou cadastre um título seu.</p>${novo}`;
  return `${novo}${tot ? `<p>Você já registrou <b>${duracao(tot)}</b> de imersão.</p>` : ''}${['vendo', 'quero', 'terminado'].map(sit => {
    const xs = ks.filter(k => S.hub[k].sit === sit); if (!xs.length) return '';
    return `<section class="bloco"><h2>${SITS[sit]}</h2><ul class="linhas minha">${xs.map(k => { const h = HUB.get(k), x = S.hub[k], kk = esc(k); return `<li><div>${nomeHub(h)}${tipoHub(h)}${meuHub(h)}</div>
      <div class="edita"><label class="campo">Situação<select data-c="hub-sit" data-hub="${kk}" data-k="hs-${kk}">${Object.entries(SITS).map(([v, t]) => `<option value="${v}" ${v === x.sit ? 'selected' : ''}>${t}</option>`).join('')}</select></label>
      <label class="campo">Nota<select data-c="hub-nota" data-hub="${kk}" data-k="hn-${kk}"><option value="">Sem nota</option>${[1, 2, 3, 4, 5].map(v => `<option value="${v}" ${v === x.nota ? 'selected' : ''}>${v} de 5</option>`).join('')}</select></label>
      <label class="campo">Minutos<input type="number" min="0" max="99999" inputmode="numeric" value="${x.min || ''}" placeholder="0" data-c="hub-min" data-hub="${kk}" data-k="hm-${kk}"></label>
      <div class="bts"><button class="bt" data-a="hub-15" data-hub="${kk}" data-k="h15-${kk}" aria-label="Somar 15 minutos">+15 min</button><button class="bt leve" data-a="hub-tirar" data-hub="${kk}" aria-label="Tirar ${esc(h.titulo)} da lista">Tirar</button></div></div></li>`; }).join('')}</ul></section>`;
  }).join('')}`;
}

/* ---------- progresso ---------- */
const CX_DOMINA = 4;   // caixas de 14 e 30 dias
function telaProgresso() {
  const dias = Object.keys(S.dias).length, passos = Object.values(S.licoes).reduce((s, l) => s + l.passos.length, 0), min = minutosHub();
  const cx = zh => S.cartoes[zh]?.cx, domina = PALAVRAS.filter(v => cx(v.zh) >= CX_DOMINA).length, treino = PALAVRAS.filter(v => cx(v.zh) < CX_DOMINA).length;
  return `<div class="pagina larga"><h1 tabindex="-1">Progresso</h1>
  <p class="resumo">Você começou em <b>${dataBr(S.inicio)}</b>. Desde então, registrou estudo em <b>${plural(dias, 'dia', 'dias')}</b> e concluiu <b>${plural(passos, 'passo', 'passos')}</b> de lição.${min ? ` Também somou <b>${duracao(min)}</b> de imersão.` : ''}</p>
  ${blocoHistorico()}
  <section class="bloco"><h2>Lições concluídas</h2><ul class="prog">${D.niveis.map(nv => { const t = nv.licoes.length, ok = nv.licoes.filter(l => pronta(l.id)).length; return `<li><b>HSK ${nv.nivel}</b><span class="barra" aria-hidden="true"><i style="width:${ok / t * 100}%"></i></span><span>${ok} de ${t}</span></li>`; }).join('')}</ul></section>
  <section class="bloco"><h2>Palavras do HSK 1</h2><p>Você domina <b>${domina}</b> de ${PALAVRAS.length}${treino ? ` e está treinando ${treino}` : ''}. Uma palavra conta como dominada quando chega às caixas de 14 ou 30 dias dos flashcards.</p>
    <ul class="legenda peq" aria-hidden="true"><li><span class="pl dom">好</span> dominada</li><li><span class="pl tre">好</span> em treino</li><li><span class="pl">好</span> ainda sem revisão</li></ul>
    <ul class="mapa">${PALAVRAS.map(v => { const c = cx(v.zh), s = c === undefined ? '' : c >= CX_DOMINA ? 'dom' : 'tre'; return `<li class="pl ${s}" title="${esc(v.pinyin)}: ${esc(v.pt)}"><span lang="zh-CN">${esc(v.zh)}</span>${s ? `<span class="sr">, ${s === 'dom' ? 'dominada' : 'em treino'}</span>` : ''}</li>`; }).join('')}</ul></section>
  <section class="bloco"><h2>Backup</h2><p>${sincLigada() ? 'Seu progresso já fica na sua conta. O backup é uma cópia extra, em um arquivo.' : 'O progresso fica só neste navegador. Exporte de vez em quando e guarde o arquivo.'}</p><div class="bts"><button class="bt" data-a="exportar">Exportar backup</button><button class="bt" data-a="importar">Importar backup</button></div></section></div>`;
}

/* ---------- ações desta parte ---------- */
const TELAS = {provas: telaProvas, pratica: telaPratica, imersao: telaImersao, progresso: telaProgresso};
const SUBS = {pratica: ['fala', 'materiais']};
function subRota(t, a) { return t === 'imersao' ? (a === 'novo' || a === 'lista' || S.titulos.some(x => x.id === a) ? a : null) : t === 'provas' ? (a === 'nova' || S.provas.some(p => p.id === a) ? a : null) : SUBS[t]?.includes(a) ? a : null; }
const redesenhar = () => sala ? pintarSala() : render();
function marcarImersao() { // a imersão é o segundo item do hábito
  const i = D.habitoDiario.itens.findIndex(t => /imersão/i.test(t));
  if (i < 0 || diaR().habito[i]) return null; marcarHabito(i, true); return i;
}
Object.assign(ACOES_HSK1, {
  'prova-apagar'(b) {
    const i = S.provas.findIndex(p => p.id === b.dataset.id), [p] = S.provas.splice(i, 1), dia = diaDaProva(p), contava = !!S.dias[dia]?.prova; contarProva(dia, -1); salvar(); render(); focar('pr-nova');
    recado('Prova apagada.', () => { S.provas.splice(i, 0, p); if (contava) contarProva(dia, 1); salvar(); render(); });
  },
  'pratica-nivel'(b) { nivelP = +b.dataset.n; render(); },
  'titulo-apagar'(b) {
    const i = S.titulos.findIndex(x => x.id === b.dataset.id); if (i < 0) return;
    const [t] = S.titulos.splice(i, 1), k = chaveMeu(t), x = S.hub[k]; delete S.hub[k]; if (im.sorteado === k) im.sorteado = null; formT = null; juntarMeus(); salvar(); irPara(x ? '#/imersao/lista' : '#/imersao');
    recado('Título apagado.', () => { S.titulos.splice(i, 0, t); if (x) S.hub[k] = x; juntarMeus(); salvar(); render(); });
  },
  'livros-escolher': escolherPasta, 'livros-reabrir': reabrirPasta,
  'livros-drive'() { preferir(true); pintarSala(); },
  'sem-vindas'() { S.config.semBoasVindas = true; salvar(); render(); },
  'im-sortear'() { let k = filtrados().filter(x => x !== im.sorteado); const novos = k.filter(x => !naLista(x)); if (novos.length) k = novos; if (k.length) im.sorteado = k[Math.floor(Math.random() * k.length)]; pintarImersao(); },
  'im-limpar'() { Object.assign(im, {q: '', tipo: '', gen: '', n: PASSO_HUB}); render(); focar('im-q'); },
  'im-mais'() { const n = im.n; im.n += PASSO_HUB; pintarImersao(); focar(`hq-${n}`); },
  'hub-quero'(b) { const k = b.dataset.hub, x = S.hub[k]; if (!x) S.hub[k] = {sit: 'quero', nota: null, min: 0}; else { delete S.hub[k]; if (x.nota || x.min) recado('Título fora da lista.', () => { S.hub[k] = x; salvar(); redesenhar(); }); } salvar(); redesenhar(); },
  'hub-15'(b) { const k = b.dataset.hub, x = S.hub[k], antes = {...x}; x.min = Math.min(99999, (x.min || 0) + 15); if (x.sit === 'quero') x.sit = 'vendo'; const h = marcarImersao(); salvar(); render();
    recado(h === null ? '15 minutos somados.' : '15 minutos somados e imersão marcada no hábito de hoje.', () => { S.hub[k] = antes; if (h !== null) marcarHabito(h, false); salvar(); render(); }); },
  'hub-tirar'(b) { const k = b.dataset.hub, x = S.hub[k]; delete S.hub[k]; salvar(); render(); focar('aba-lista'); recado('Título fora da lista.', () => { S.hub[k] = x; salvar(); render(); }); },
  mais() {
    const d = $('#mais'); d.innerHTML = `<div><h2>Mais</h2><ul class="links">${[['provas', 'Provas'], ['pratica', 'Prática e materiais'], ['progresso', 'Progresso']].map(([h, t]) => `<li><a href="#/${h}" data-a="fechar-mais">${t}</a></li>`).join('')}<li><button class="bt leve" data-a="mais-ajustes">Ajustes</button></li></ul><button class="bt" data-a="fechar-mais">Fechar</button></div>`; d.showModal();
  },
  'fechar-mais': () => $('#mais').close(),
  'mais-ajustes'() { $('#mais').close(); abrirAjustes(); },
});
document.addEventListener('input', e => { const f = e.target.form; if (f?.dataset.form === 'titulo') formT = lerTitulo(f); if (e.target.dataset.im === 'q') { im.q = e.target.value; im.n = PASSO_HUB; pintarImersao(); } });
document.addEventListener('change', e => {
  const el = e.target, {c, hub} = el.dataset, x = hub && S.hub[hub];
  if (c === 'prova-nivel') { const f = el.form, v = lerProva(f); if (!numerosProva(v.nivel).includes(v.numero)) v.numero = null; if (v.nivel <= 2 && v.fraco === 'escrita') v.fraco = null; formP = v; render(); }
  else if (c === 'titulo-tipo') { const o = $('#t-outro'); o.hidden = el.value !== '+'; if (!o.hidden) o.querySelector('input').focus(); }
  else if (c === 'im-tipo') { im.tipo = el.value; if (!generosDoTipo().includes(im.gen)) im.gen = ''; im.n = PASSO_HUB; render(); }
  else if (c === 'im-gen') { im.gen = el.value; im.n = PASSO_HUB; pintarImersao(); }
  else if (x && c === 'hub-sit') { x.sit = el.value; salvar(); render(); }
  else if (x && c === 'hub-nota') { x.nota = +el.value || null; salvar(); }
  else if (x && c === 'hub-min') { x.min = inteiro(el.value, 0, 99999); salvar(); render(); }
});
