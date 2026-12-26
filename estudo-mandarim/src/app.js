'use strict';
const D = JSON.parse(document.getElementById('dados').textContent);
const CHAVE = 'estudo-chines', VERSAO = 1, APP = 'estudo-chines';
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = t => String(t ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
// marca como mandarim cada trecho de caracteres dentro de um texto em português
const mix = t => esc(t).replace(/[\u2026\u3001-\u303f\u3400-\u9fff\uff01-\uff5e“”]*[\u3400-\u9fff][\u2026\u3001-\u303f\u3400-\u9fff\uff01-\uff5e“”]*/g, m => `<span lang="zh-CN">${m}</span>`);
const plural = (n, um, varios) => `${n} ${n === 1 ? um : varios}`;

/* ---------- conteúdo ---------- */
const LICOES = [], POR_ID = new Map();
D.niveis.forEach(nv => nv.licoes.forEach(l => {
  const x = {...l, nivel: nv.nivel, ordem: LICOES.length, ultima: l === nv.licoes[nv.licoes.length - 1]};
  LICOES.push(x); POR_ID.set(x.id, x);
}));
const nivelDe = n => D.niveis.find(x => x.nivel === n);
const chaveHub = h => `${h.tipo}|${h.tituloChines || h.titulo}`;
// continuações com o mesmo título em mandarim ganham o outro título na chave
const HUB = new Map();
for (const h of D.hub) { const k = chaveHub(h); HUB.set(HUB.has(k) ? `${k}|${h.titulo}` : k, h); }
const HUB_FIXO = [...HUB];
// títulos cadastrados entram na mesma lista, na frente, com a chave "meu|id"
const chaveMeu = t => `meu|${t.id}`;
function juntarMeus() { HUB.clear(); for (const t of [...S.titulos].reverse()) HUB.set(chaveMeu(t), {...t, meu: true}); for (const [k, h] of HUB_FIXO) HUB.set(k, h); }
const NUM = ['一', '二', '三', '四', '五', '六'];
const PASSOS = [
  {nome: 'Vocabulário e texto', pdf: 'livro'},
  {nome: 'Gramática', pdf: 'livro'},
  {nome: 'Memória e audição', pdf: 'caderno'},
  {nome: 'Imersão e leitura', pdf: 'caderno'},
  {nome: 'Autoteste', pdf: null},
  {nome: 'Revisão', pdf: 'caderno'},
];
const SECOES = {audicao: 'Audição', leitura: 'Leitura'};
const notaMax = n => n <= 2 ? 200 : 300;
const notaMin = n => notaMax(n) * .6;
// "HSK-4A-Textbook.pdf" e "Workbook Answers" → link do material "HSK 4A Workbook Answers"
function material(l, tipo, extra = '') {
  const cod = l[tipo].arquivo.split('-')[1];
  const nome = `HSK ${cod} ${tipo === 'livro' ? 'Standard Course Book' : 'Workbook'}${extra ? ' ' + extra : ''}`;
  return nivelDe(l.nivel).materiais.find(m => m.nome === nome);
}
const linkMat = (m, texto, classe = 'bt') => m ? `<a class="${classe}" href="${esc(m.url)}" target="_blank" rel="noopener">${texto}</a>` : '';

/* ---------- estado ---------- */
const estadoNovo = () => ({
  versao: VERSAO, inicio: '2026-11-20',
  config: {tema: 'auto', novasPorDia: 10, inverter: false, avisoVoz: false},
  atual: 'hsk1-l1',
  pinyin: {situacao: null, itens: []},
  licoes: {}, dias: {}, pausas: {}, cartoes: {}, provas: [], provasPuladas: [], hub: {}, titulos: [],
  tempos: {licao: {dur: 2700, resta: 2700, fim: null}, habito: {dur: 900, resta: 900, fim: null}},
  ultimo: null,
});
const licaoNova = () => ({passos: [], estudada: false, notas: '', frases: '', reconto: '', sei: [], palavras: [], folhas: {}, pag: {}, sugestao: null, escrita: [], quiz: null});
const obj = x => x !== null && typeof x === 'object' && !Array.isArray(x);

// devolve a mensagem do problema, ou null se o conteúdo serve
function problema(d) {
  if (!obj(d)) return 'O arquivo não tem os dados de estudo.';
  if (!Number.isInteger(d.versao)) return 'Falta o número de versão.';
  if (d.versao > VERSAO) return 'O arquivo foi feito por uma versão mais nova desta página.';
  for (const k of ['config', 'pinyin', 'licoes', 'dias', 'cartoes', 'hub', 'tempos']) if (!obj(d[k])) return `A parte "${k}" está faltando ou danificada.`;
  for (const k of ['provas', 'provasPuladas']) if (!Array.isArray(d[k])) return `A parte "${k}" está faltando ou danificada.`;
  if (!POR_ID.has(d.atual)) return 'A lição atual do arquivo não existe no roteiro.';
  if (!/^\d{4}-\d\d-\d\d$/.test(d.inicio)) return 'A data de início está danificada.';
  if (!Array.isArray(d.pinyin.itens)) return 'A preparação de pinyin está danificada.';
  for (const [id, l] of Object.entries(d.licoes)) {
    if (!POR_ID.has(id)) return `A lição "${id}" não existe no roteiro.`;
    if (!obj(l) || !Array.isArray(l.passos) || l.passos.some(p => !Number.isInteger(p) || p < 1 || p > 6)) return `Os passos da lição "${id}" estão danificados.`;
    for (const k of ['sei', 'palavras', 'escrita']) if (l[k] !== undefined && !Array.isArray(l[k])) return `As palavras da lição "${id}" estão danificadas.`;
    for (const k of ['folhas', 'pag']) if (l[k] !== undefined && !obj(l[k])) return `As respostas da lição "${id}" estão danificadas.`;
    for (const f of Object.values(l.folhas || {})) if (!obj(f) || !obj(f.q) || !Object.values(f.q).every(obj) || !Number.isInteger(f.de) || !Number.isInteger(f.n) || f.n < 0 || f.n > 200) return `As respostas da lição "${id}" estão danificadas.`;
  }
  for (const [dia, x] of Object.entries(d.dias)) if (!/^\d{4}-\d\d-\d\d$/.test(dia) || !obj(x) || !Array.isArray(x.habito) || !Array.isArray(x.passos)) return `O registro do dia "${dia}" está danificado.`;
  if (d.pausas !== undefined && !obj(d.pausas)) return 'Os dias de pausa estão danificados.';
  for (const [dia, x] of Object.entries(d.pausas || {})) if (!/^\d{4}-\d\d-\d\d$/.test(dia) || !obj(x)) return `A pausa do dia "${dia}" está danificada.`;
  for (const [zh, c] of Object.entries(d.cartoes)) if (!obj(c) || !Number.isInteger(c.cx) || c.cx < 0 || c.cx > 5 || !/^\d{4}-\d\d-\d\d$/.test(c.prox)) return `O cartão "${zh}" está danificado.`;
  for (const p of d.provas) if (!obj(p) || !nivelDe(p.nivel) || typeof p.nota !== 'number') return 'Uma das provas está danificada.';
  for (const x of Object.values(d.hub)) if (!obj(x) || !['quero', 'vendo', 'terminado'].includes(x.sit) || !(x.min >= 0)) return 'A lista de imersão está danificada.';
  if (d.titulos !== undefined && (!Array.isArray(d.titulos) || d.titulos.some(t => !obj(t) || !['id', 'titulo', 'tipo'].every(k => typeof t[k] === 'string' && t[k]) || !Array.isArray(t.generos)))) return 'Um dos títulos que você cadastrou está danificado.';
  for (const t of ['licao', 'habito']) if (!obj(d.tempos[t]) || typeof d.tempos[t].dur !== 'number' || typeof d.tempos[t].resta !== 'number') return 'Os temporizadores estão danificados.';
  return null;
}
function completar(d) {
  const b = estadoNovo(), s = {...b, ...d, versao: VERSAO, config: {...b.config, ...d.config}};
  if (!Number.isInteger(s.config.novasPorDia) || s.config.novasPorDia < 0) s.config.novasPorDia = 10;
  for (const id in s.licoes) s.licoes[id] = {...licaoNova(), ...s.licoes[id]};
  return s;
}

let S = estadoNovo(), podeSalvar = true, falha = null, sujo = null;
(function carregar() {
  let bruto = null;
  try { bruto = localStorage.getItem(CHAVE); }
  catch { falha = 'Este navegador não deixa a página salvar o progresso. Baixe um backup antes de fechar.'; return; }
  if (bruto === null) return;
  let d, erro;
  try { d = JSON.parse(bruto); erro = problema(d); } catch { erro = 'O conteúdo salvo está ilegível.'; }
  if (!erro) { S = completar(d); juntarMeus(); return; }
  // nunca sobrescreve o que não conseguiu ler
  podeSalvar = false;
  falha = `Não consegui abrir o progresso salvo. ${erro} Ele continua guardado e nada novo será salvo por cima. Importe um backup ou apague tudo em Ajustes.`;
})();

function salvar(veioDaConta) {
  clearTimeout(sujo); sujo = null;
  if (!podeSalvar) return;
  try {
    localStorage.setItem(CHAVE, JSON.stringify(S));
    if (falha) { falha = null; pintarAviso(); }
    agendarEnvio(); if (veioDaConta !== true) mudou();
  } catch {
    falha = 'Não consegui salvar seu progresso neste navegador. Baixe um backup antes de fechar a página.';
    pintarAviso();
  }
}
const salvarLogo = () => { clearTimeout(sujo); sujo = setTimeout(() => salvar(), 300); };
const garantir = () => { if (sujo) salvar(); };
addEventListener('pagehide', garantir);

const lic = id => S.licoes[id] || licaoNova();                       // só leitura
const licW = id => S.licoes[id] || (S.licoes[id] = licaoNova());      // para gravar
const pronta = id => { const l = S.licoes[id]; return !!l && (l.estudada || l.passos.length === 6); };

/* ---------- datas: sempre locais ---------- */
function diaLocal(d = new Date()) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}
const diaR = () => S.dias[diaLocal()] || {habito: [], passos: []};
const diaW = () => S.dias[diaLocal()] || (S.dias[diaLocal()] = {habito: [], passos: []});
function limparDia(k) { const d = S.dias[k]; if (d && !d.passos.length && !d.habito.some(Boolean) && !d.prova) delete S.dias[k]; }

/* ---------- fila ---------- */
const chaveProva = (n, num) => `${n}-${num}`;
function proximo() {
  if (!S.pinyin.situacao) return {tipo: 'pinyin'};
  for (let l = POR_ID.get(S.atual); ; l = LICOES[l.ordem + 1]) {
    if (!pronta(l.id)) return {tipo: 'passo', l, passo: [1, 2, 3, 4, 5, 6].find(p => !lic(l.id).passos.includes(p))};
    if (l.mockDepois && !S.provas.some(p => p.nivel === l.nivel && p.numero === l.mockDepois) && !S.provasPuladas.includes(chaveProva(l.nivel, l.mockDepois)))
      return {tipo: 'prova', nivel: l.nivel, numero: l.mockDepois, l};
    if (l.ultima) return {tipo: 'fim', nivel: l.nivel, seguidas: seguidas(l)};
  }
}
function seguidas(ultima) {
  const ps = provasEmOrdem().filter(p => p.nivel === ultima.nivel && (p.numero === null || p.numero === ultima.mockDepois));
  let n = 0;
  for (let i = ps.length - 1; i >= 0 && ps[i].nota >= notaMin(ps[i].nivel); i--) n++;
  return n;
}
function concluir(id, p) {
  const l = licW(id);
  if (l.passos.includes(p)) return;
  l.passos.push(p); l.passos.sort();
  S.ultimo = {licao: id, passo: p, antes: S.atual, dia: diaLocal()};
  S.atual = id;
  diaW().passos.push({licao: id, passo: p});
  salvar();
}
function desfazer(id, p) {
  const l = licW(id);
  l.passos = l.passos.filter(x => x !== p);
  const doUltimo = S.ultimo && S.ultimo.licao === id && S.ultimo.passo === p;
  for (const k of Object.keys(S.dias).sort().reverse()) {
    const i = S.dias[k].passos.findLastIndex(x => x.licao === id && x.passo === p);
    if (i >= 0) { S.dias[k].passos.splice(i, 1); limparDia(k); break; }
  }
  if (doUltimo) { S.atual = S.ultimo.antes; S.ultimo = null; }
  salvar();
}

/* ---------- temporizadores: contam pelo relógio, não por batidas ---------- */
const restante = t => t.fim ? Math.max(0, Math.ceil((t.fim - Date.now()) / 1000)) : t.resta;
for (const t of Object.values(S.tempos)) if (t.fim && t.fim <= Date.now()) { t.fim = null; t.resta = t.dur; }
const mmss = s => `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
const tempoHtml = (nome, rotulo) => `<div class="linha-tempo" data-tempo="${nome}" role="group" aria-label="${rotulo}">
  <span class="relogio" role="timer" aria-live="off"></span>
  <button class="bt" data-a="tempo" data-k="tp-${nome}"></button>
  <button class="bt leve reini" data-a="reiniciar" data-k="tr-${nome}">Reiniciar</button></div>`;
function pintarTempos() {
  $$('[data-tempo]').forEach(el => {
    const t = S.tempos[el.dataset.tempo], r = restante(t), rel = $('.relogio', el), bt = $('[data-a=tempo]', el);
    const texto = mmss(r), rotulo = r === 0 ? 'Começar de novo' : t.fim ? 'Pausar' : r < t.dur ? 'Continuar' : 'Iniciar';
    if (rel.textContent !== texto) rel.textContent = texto;
    rel.classList.toggle('fim', r === 0);
    if (bt.textContent !== rotulo) bt.textContent = rotulo;
  });
}
let somCtx = null;
function sino() {
  if (!somCtx) return;
  [0, .35, .7].forEach((q, i) => {
    const o = somCtx.createOscillator(), g = somCtx.createGain(), t = somCtx.currentTime + q;
    o.frequency.value = [523, 659, 784][i];
    g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(.2, t + .03); g.gain.exponentialRampToValueAtTime(.0001, t + .9);
    o.connect(g).connect(somCtx.destination); o.start(t); o.stop(t + 1);
  });
}
let diaPintado = diaLocal();
function bater() {
  for (const [nome, t] of Object.entries(S.tempos)) if (t.fim && t.fim <= Date.now()) {
    t.fim = null; t.resta = 0; salvar(); sino();
    recado(nome === 'licao' ? 'Os 45 minutos da lição terminaram.' : 'Os 15 minutos do hábito terminaram.');
  }
  pintarTempos();
  if (diaPintado !== diaLocal()) { diaPintado = diaLocal(); agendarEnvio(); if (['hoje', 'flashcards', 'progresso'].includes(rota().tela)) render(); }
}
setInterval(bater, 500);
document.addEventListener('visibilitychange', () => { if (document.hidden) garantir(); else bater(); });

/* ---------- voz ---------- */
let voz = null, fala = null;
function acharVoz() {
  if (!('speechSynthesis' in window)) return;
  const vs = speechSynthesis.getVoices().filter(v => /^(zh|cmn)[-_](Hans[-_])?CN/i.test(v.lang));
  voz = (navigator.onLine && vs.find(v => /natural/i.test(v.name))) || vs.find(v => v.localService) || vs[0] || null;
  pintarVoz();
}
function pintarVoz() { document.body.classList.toggle('sem-voz', !voz); $$('.sil[data-a=ouvir]').forEach(b => { b.disabled = !voz; }); }
function dizer(t) {
  if (!voz) return;
  speechSynthesis.cancel();
  fala = new SpeechSynthesisUtterance(t);
  fala.voice = voz; fala.lang = 'zh-CN'; fala.rate = .8;
  fala.onerror = e => { if (!['interrupted', 'canceled'].includes(e.error)) recado('A voz não tocou. Se ela depende da internet, confira a conexão.'); };
  speechSynthesis.speak(fala);
}
document.body.classList.add('sem-voz');
if ('speechSynthesis' in window) speechSynthesis.addEventListener?.('voiceschanged', () => { const antes = voz; acharVoz(); if (!antes && voz && rota().tela === 'pinyin') { if (!jogo) pintarJogo(); } });
acharVoz();
setTimeout(() => {
  acharVoz();
  if (voz || S.config.avisoVoz) return;
  S.config.avisoVoz = true; salvar();
  recado('Este navegador não tem voz em mandarim, então os botões de ouvir ficam escondidos. No Windows, instale em Configurações, Hora e idioma, Fala.', null, 15000);
}, 2500);
const ouvir = (t, k) => `<button class="bt ouvir" data-a="ouvir" data-t="${esc(t)}" data-k="ov-${esc(k)}" aria-label="Ouvir ${esc(t)}">Ouvir</button>`;

/* ---------- recados e diálogos ---------- */
let recadoT = null, recadoFn = null;
function recado(texto, desfaz, ms = 9000) {
  clearTimeout(recadoT); recadoFn = desfaz || null;
  $('#recado').innerHTML = `<span>${mix(texto)}</span>${desfaz ? '<button class="bt" data-a="recado-desfazer">Desfazer</button>' : '<button class="bt" data-a="recado-fechar">Fechar</button>'}`;
  recadoT = setTimeout(fecharRecado, ms);
}
function fecharRecado() { clearTimeout(recadoT); $('#recado').innerHTML = ''; recadoFn = null; }
function pintarAviso() {
  $('#aviso').innerHTML = falha ? `<div class="aviso" role="alert"><p>${esc(falha)}</p><button class="bt" data-a="exportar">Baixar backup</button><button class="bt" data-a="ajustes">Ajustes</button></div>` : '';
}
function confirmar(titulo, texto, botao) {
  return new Promise(ok => {
    const d = $('#confirma');
    d.innerHTML = `<form method="dialog"><h2>${esc(titulo)}</h2><p>${esc(texto)}</p><div class="bts"><button class="bt" value="nao" autofocus>Cancelar</button><button class="bt forte" value="sim">${esc(botao)}</button></div></form>`;
    d.returnValue = '';
    d.addEventListener('close', () => ok(d.returnValue === 'sim'), {once: true});
    d.showModal();
  });
}
function abrirAjustes() {
  const d = $('#ajustes'), t = S.config.tema;
  d.innerHTML = `<div><h2>Ajustes</h2>
    <section><h3>Tema</h3><div class="bts">${[['auto', 'Igual ao sistema'], ['claro', 'Claro'], ['escuro', 'Escuro']].map(([v, n]) => `<button class="bt" data-a="tema" data-v="${v}" data-k="tema-${v}" aria-pressed="${t === v}">${n}</button>`).join('')}</div></section>
    <section id="pausas"></section>
    <section id="sinc"></section>
    <section><h3>Backup</h3><p class="fraco" id="bk-txt"></p>
      <div class="bts"><button class="bt" data-a="exportar">Exportar backup</button><button class="bt" data-a="importar">Importar backup</button></div></section>
    <section id="lig"></section>
    <section><h3>Recomeçar</h3><div class="bts"><button class="bt errado" data-a="apagar">Apagar tudo</button></div></section>
    <div class="bts"><button class="bt forte" data-a="fechar-ajustes">Fechar</button></div></div>`;
  if (!d.open) { cal.ajustes = null; cal.dia = diaLocal(); }
  pintarPausas(); pintarSinc(); pintarLig();
  if (!d.open) d.showModal();
}
const sistemaEscuro = matchMedia('(prefers-color-scheme: dark)');
const temaAgora = () => document.documentElement.dataset.tema;
function aplicarTema() {
  const t = S.config.tema;
  document.documentElement.dataset.tema = t === 'auto' ? (sistemaEscuro.matches ? 'escuro' : 'claro') : t;
  const b = $('.sol-lua'); b.title = temaAgora() === 'escuro' ? 'Mudar para o tema claro' : 'Mudar para o tema escuro'; b.setAttribute('aria-label', b.title);
}
sistemaEscuro.addEventListener('change', aplicarTema);

/* ---------- backup ---------- */
function exportar() {
  garantir();
  const b = new Blob([JSON.stringify({app: APP, versao: VERSAO, exportadoEm: new Date().toISOString(), dados: S}, null, 1)], {type: 'application/json'});
  const a = document.createElement('a');
  a.href = URL.createObjectURL(b); a.download = `estudo-chines-backup-${diaLocal()}.json`;
  document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 10000);
  recado('Backup baixado.');
}
async function importar(arq) {
  let d;
  try { d = JSON.parse(await arq.text()); } catch { recado('Este arquivo não é um backup válido: não consegui ler o conteúdo.'); return; }
  const erro = !obj(d) || d.app !== APP ? 'Ele não foi exportado por esta página.' : problema(d.dados);
  if (erro) { recado(`Backup não importado. ${erro}`); return; }
  const feitas = Object.values(d.dados.licoes).filter(l => l.estudada || l.passos.length === 6).length;
  const quando = d.exportadoEm && !isNaN(new Date(d.exportadoEm)) ? ` de ${new Date(d.exportadoEm).toLocaleDateString('pt-BR')}` : '';
  if (!await confirmar('Importar este backup?', `O backup${quando} tem ${plural(feitas, 'lição concluída', 'lições concluídas')} e ${plural(Object.keys(d.dados.dias).length, 'dia de estudo', 'dias de estudo')}. ${sincLigada() ? 'Ele substitui o que está neste aparelho e se junta ao que já está na sua conta.' : 'Ele substitui tudo o que está salvo aqui agora.'}`, 'Importar')) return;
  S = completar(d.dados); juntarMeus(); fc = null; podeSalvar = true; falha = null; if (nuvem.uid) gravarNuvem({base: null});
  $('#ajustes').close(); salvar(); aplicarTema(); pintarAviso(); recado('Backup importado.');
  irPara('#/hoje');
}
async function apagar() {
  if (!await confirmar('Apagar tudo?', `Lições, respostas, anotações, provas e dias de pausa ${sincLigada() ? 'serão apagados daqui, da sua conta e dos outros aparelhos' : 'deste navegador serão apagados'}. A ligação com o Life Hub continua. Exporte um backup antes, se quiser guardar.`, 'Apagar tudo')) return;
  S = estadoNovo(); juntarMeus(); fc = null; podeSalvar = true; falha = null; if (nuvem.uid) gravarNuvem(sincLigada() ? {zerar: true} : {base: null});
  $('#ajustes').close(); salvar(); aplicarTema(); pintarAviso(); recado('Tudo foi apagado.');
  irPara('#/hoje');
}

/* ---------- pedaços de tela ---------- */
const grade = t => { const c = [...t]; return `<div class="grade ${c.length > 8 ? 'g' : c.length > 4 ? 'm' : ''}" lang="zh-CN" role="img" aria-label="${esc(t)}">${c.map(x => `<div class="cel" aria-hidden="true"><span>${esc(x)}</span></div>`).join('')}</div>`; };
function passosHtml(l, agora) {
  const f = lic(l.id).passos;
  return `<ol class="passos" aria-label="Passos da lição">${PASSOS.map((p, i) => {
    const n = i + 1, ok = f.includes(n);
    return `<li><a class="cel ${ok ? 'ok' : ''} ${n === agora ? 'agora' : ''}" href="#/licao/${l.id}/${n}" data-k="ps-${n}" title="${n}. ${p.nome}" ${n === agora ? 'aria-current="step"' : ''} aria-label="Passo ${n}, ${p.nome}${ok ? ', concluído' : ''}"><span lang="zh-CN">${NUM[i]}</span></a></li>`;
  }).join('')}</ol>`;
}
const sobre = l => l.pinyin ? `<p class="ler"><b>${esc(l.pinyin)}</b><br><span class="fraco">${esc(l.traducao)}</span></p>` : '';
function ondeAbre(l, passo) {
  const t = PASSOS[passo - 1].pdf;
  if (t === 'livro') return `Livro, página ${l.livro.pagina}`;
  if (t === 'caderno') return `Caderno, página ${l.caderno.paginaPdf} do PDF`;
  return 'Sem livro';
}

/* ---------- Hoje ---------- */
function telaHoje() {
  const p = proximo(), d = diaR();
  let c;
  if (p.tipo === 'pinyin') c = `${grade('拼音')}<div class="oque"><h2>Preparação de pinyin</h2><p>Antes da lição 1, conheça os sons e os tons que o pinyin escreve. São ${D.preparacaoPinyin.length} pontos.</p></div>
    <div class="bts"><a class="bt forte" href="#/pinyin">Estudar agora</a><button class="bt" data-a="pinyin-pular" data-k="pp">Pular para a lição 1</button></div>`;
  else if (p.tipo === 'passo') c = `${grade(p.l.titulo)}${sobre(p.l)}
    <div class="oque"><p class="fraco">HSK ${p.l.nivel}, lição ${p.l.n}</p>${passosHtml(p.l, p.passo)}
    <h2 style="margin-top:.8rem">Passo ${p.passo} de 6: ${PASSOS[p.passo - 1].nome}</h2><p>${esc(D.passosDaLicao[p.passo - 1])}.</p><p class="fraco">${ondeAbre(p.l, p.passo)}</p></div>
    <div class="bts"><a class="bt forte" href="#/licao/${p.l.id}/${p.passo}" data-k="estudar">Estudar agora</a><button class="bt" data-a="concluir" data-id="${p.l.id}" data-p="${p.passo}" data-k="concluir">Concluir passo</button></div>`;
  else if (p.tipo === 'prova') c = `${grade('考试')}<div class="oque"><h2>Prova simulada ${p.numero} do HSK ${p.nivel}</h2><p>Você terminou a lição ${p.l.n}. Faça a prova ${p.numero} e registre a nota.</p></div>
    <div class="bts"><a class="bt forte" href="#/prova/${p.nivel}/${p.numero}">Fazer a prova</a><button class="bt" data-a="prova-pular" data-n="${p.nivel}" data-num="${p.numero}" data-k="prp">Pular esta prova</button></div>`;
  else {
    const passou = p.seguidas >= 2, prox = D.niveis.find(n => n.nivel === p.nivel + 1);
    const pend = nivelDe(p.nivel).licoes.filter(l => !pronta(l.id)).length;
    const seguir = prox ? `<button class="bt ${passou ? 'forte' : ''}" data-a="nivel" data-n="${prox.nivel}">Começar o HSK ${prox.nivel}</button>` : '';
    const prova = `<a class="bt ${passou && prox ? '' : 'forte'}" href="#/prova/${p.nivel}/final">${passou ? 'Fazer mais uma prova' : 'Fazer uma prova'}</a>`;
    c = `${grade(passou ? '恭喜' : '考试')}<div class="oque"><h2>${passou ? `Você passou em ${p.seguidas} provas seguidas do HSK ${p.nivel}` : `Provas finais do HSK ${p.nivel}`}</h2>
      <p>${passou ? (prox ? `O HSK ${prox.nivel} é o próximo passo natural.` : 'Este era o último nível do roteiro.') : `Repita provas simuladas até passar em 2 seguidas, com ${notaMin(p.nivel)} de ${notaMax(p.nivel)} pontos ou mais. ${p.seguidas ? 'Você já passou em 1.' : ''}`}</p>
      ${pend ? `<p class="fraco">Há ${plural(pend, 'lição que você pulou', 'lições que você pulou')} neste nível. Elas continuam no <a href="#/roteiro">Roteiro</a>.</p>` : ''}</div>
      <div class="bts">${passou ? seguir + prova : prova + seguir}</div>`;
  }
  const bf = baralho(), rf = resumoFc(bf);
  const feitos = d.passos.map(x => ({...x, l: POR_ID.get(x.licao)})).filter(x => x.l);
  const u = S.ultimo;
  return `<h1 tabindex="-1">Hoje</h1>${avisoSinc() || boasVindas()}<div class="hoje"><article class="principal">${c}${tempoHtml('licao', 'Temporizador da lição, 45 minutos')}</article>
  <div class="embaixo"><section><h2>Hábito de ${D.habitoDiario.minutos} minutos</h2><p class="fraco">Em dia corrido, só isto já conta como dia estudado.</p>
    <div>${D.habitoDiario.itens.map((t, i) => `<label class="marcar"><input type="checkbox" data-c="habito" data-i="${i}" data-k="hb-${i}" ${d.habito[i] ? 'checked' : ''}><span>${esc(t)}</span></label>`).join('')}</div><div class="bts"><a class="bt" href="#/flashcards">${rf ? `Flashcards: ${rf}` : 'Abrir flashcards'}</a><a class="bt" href="#/imersao">Imersão</a><a class="bt" href="#/pratica">Prática</a></div>${tempoHtml('habito', 'Temporizador do hábito, 15 minutos')}</section>
  <div class="lado">${blocoSequencia()}<section><h2>Feito hoje</h2>${feitos.length || d.prova || d.habito.some(Boolean) ? `<ul>${d.habito.some(Boolean) ? '<li>Hábito diário</li>' : ''}${feitos.map(x => `<li><span lang="zh-CN">${esc(x.l.titulo)}</span>, passo ${x.passo}: ${PASSOS[x.passo - 1].nome}</li>`).join('')}${d.prova ? '<li>Prova simulada</li>' : ''}</ul>` : '<p class="fraco">O que você concluir aparece aqui.</p>'}
    ${u && lic(u.licao).passos.includes(u.passo) ? `<div><button class="bt" data-a="desfazer" data-id="${u.licao}" data-p="${u.passo}" data-k="desf">Desfazer o passo ${u.passo} da lição ${POR_ID.get(u.licao).n}</button></div>` : ''}</section></div></div></div>`;
}

/* ---------- Roteiro ---------- */
let abertos = null;
function telaRoteiro() {
  const p = proximo(), idAgora = p.tipo === 'passo' ? p.l.id : null;
  if (!abertos) abertos = new Set([p.nivel || p.l?.nivel || POR_ID.get(S.atual).nivel]);
  return `<h1 tabindex="-1">Roteiro</h1><p class="fraco" style="margin:.4rem 0 1.5rem">Todas as lições estão abertas. Comece pela ordem ou escolha outra.</p>
  ${D.niveis.map(nv => {
    const total = nv.licoes.length, ok = nv.licoes.filter(l => pronta(l.id)).length, etapas = [...new Set(nv.licoes.map(l => l.etapa))];
    return `<details class="nivel" data-nivel="${nv.nivel}" ${abertos.has(nv.nivel) ? 'open' : ''}><summary data-k="nv-${nv.nivel}"><b>HSK ${nv.nivel}</b><span class="barra" aria-hidden="true"><i style="width:${ok / total * 100}%"></i></span><span>${ok} de ${total}<span class="sr"> lições concluídas</span></span></summary>
    <p class="fraco peq" style="padding-bottom:.8rem">${nv.palavrasAcumuladas} palavras ao terminar o nível, ${esc(nv.horasPorLicao.replace('-', ' a '))} horas por lição</p>
    ${nv.nivel === 1 ? `<div class="etapa"><div class="licao"><span class="n"></span><a class="t" href="#/pinyin">Preparação de pinyin</a><span class="peq ${S.pinyin.situacao === 'feito' ? 'situ' : 'fraco'}">${S.pinyin.situacao === 'feito' ? '✓ Concluída' : S.pinyin.situacao ? 'Pulada' : 'Para começar'}</span></div></div>` : ''}
    <div class="etapas">${etapas.map(e => `<section class="etapa"><h3>${mix(e)}</h3><ul>${nv.licoes.filter(l => l.etapa === e).map(l => linhaLicao(l, nv.nivel, idAgora)).join('')}</ul></section>`).join('')}</div></details>`;
  }).join('')}`;
}
function linhaLicao(l, nivel, idAgora) {
  const ok = pronta(l.id), f = lic(l.id).passos.length, agora = l.id === idAgora;
  const situ = ok ? '<span class="situ">✓ Concluída</span>' : agora ? `<span class="situ">Lição atual</span>${f ? `, ${f} de 6 passos` : ''}` : f ? `${f} de 6 passos` : '';
  const mock = l.mockDepois ? S.provas.filter(p => p.nivel === nivel && p.numero === l.mockDepois).at(-1) : null;
  return `<li class="licao ${agora ? 'atual' : ''}" data-licao="${l.id}"><span class="n">${l.n}</span><div><a class="t" href="#/licao/${l.id}" data-k="li-${l.id}"><span lang="zh-CN">${esc(l.titulo)}</span></a>
    ${l.pinyin ? `<div class="peq">${esc(l.pinyin)}, <span class="fraco">${esc(l.traducao)}</span></div>` : ''}<div class="peq fraco">Livro, página ${l.livro.pagina}${situ ? `. ${situ}` : ''}</div>${l.cultura ? `<div class="peq fraco">Nota cultural: ${esc(l.cultura)}</div>` : ''}</div>
    <div class="bts">${ok ? `<button class="bt leve" data-a="denovo" data-id="${l.id}" data-k="dn-${l.id}">Estudar de novo</button>` : `${agora ? '' : `<button class="bt leve" data-a="atual" data-id="${l.id}" data-k="at-${l.id}">Tornar atual</button>`}<button class="bt leve" data-a="estudada" data-id="${l.id}" data-k="es-${l.id}">Já estudei</button>`}</div></li>
  ${l.mockDepois ? `<li class="licao prova"><span class="n"></span><a class="t" href="#/prova/${nivel}/${l.mockDepois}">Prova simulada ${l.mockDepois}</a><span class="peq fraco">${mock ? `Nota ${mock.nota} de ${notaMax(nivel)}` : ''}</span></li>` : ''}`;
}

/* ---------- Sala de estudo ---------- */
const largo = matchMedia('(min-width:960px)');
// Uma página dupla dentro destes PDFs faz o Chrome abrir tudo minúsculo; aqui o zoom vai calculado.
const LARGURA = {'HSK-1-Textbook.pdf': 595};   // largura da página comum, em pontos
const pdfUrl = (arq, pag, larg = 1000) => !temArq(arq) ? '' : `${enderecoArq(arq)}#page=${pag}&navpanes=0${LARGURA[arq] ? `&zoom=${Math.max(40, Math.min(130, Math.floor((larg - 30) / (LARGURA[arq] * 96 / 72) * 100)))}` : ''}`;
let sala = null;   // {id, passo, doc, pag:{livro,caderno}, src}
let quadroT = null;
function abrirSala(id, passo) {
  const l = POR_ID.get(id), g = lic(id);
  if (!sala || sala.id !== id) sala = {id, pag: {livro: g.pag.livro || l.livro.paginaPdf, caderno: g.pag.caderno || l.caderno.paginaPdf}, src: null, voltar: sala ? sala.voltar : origem};
  if (qz && (qz.id !== id || passo !== 5)) qz = null;
  sala.passo = passo; sala.doc = PASSOS[passo - 1].pdf;
  if (passo === 4 && !HUB.has(g.sugestao)) { licW(id).sugestao = sortear(); salvarLogo(); }
}
function sortear(menos) { const k = [...HUB.keys()].filter(x => x !== menos); return k[Math.floor(Math.random() * k.length)]; }
function renderSala() {
  const l = POR_ID.get(sala.id);
  $('#sala').innerHTML = `<header class="cab"><a class="bt" href="${sala.voltar}" data-k="voltar">Voltar</a><h1 tabindex="-1" lang="zh-CN" title="${esc(l.titulo)}">${esc(l.titulo)}</h1><div id="cab-passos" style="display:contents"></div>${tempoHtml('licao', 'Temporizador da lição, 45 minutos')}</header>
  <div class="duas" id="duas"><section class="pdf" aria-label="Livro e caderno"><div class="ferr" id="ferr"></div><div class="quadro" id="quadro"></div><p class="pe" id="pe"></p></section><section class="ativ" id="ativ" aria-label="Atividade"><div id="ativ-in"></div></section></div>`;
  $('#sala').dataset.id = sala.id;
}
function pintarSala() {
  const l = POR_ID.get(sala.id);
  if ($('#sala').dataset.id !== sala.id || !$('#ativ')) { renderSala(); sala.src = null; }
  comFoco(() => {
    $('#cab-passos').innerHTML = passosHtml(l, sala.passo);
    $('#duas').classList.toggle('so', !sala.doc);
    $('#ativ-in').innerHTML = atividade(l);
    pintarPdf(l); pintarEscrita(); pintarQuiz();
  });
  pintarTempos();
}
function pagImpressa(l) { const n = l.livro.pagina + sala.pag.livro - l.livro.paginaPdf; return sala.doc === 'livro' && n > 0 ? n : null; }
function pintarPdf(l) {
  if (!sala.doc) { $('#quadro').innerHTML = ''; sala.src = null; return; }
  const doc = sala.doc, pag = sala.pag[doc], marca = lic(l.id).pag[doc], imp = pagImpressa(l), url = pdfUrl(l[doc].arquivo, pag);
  const m = material(l, doc), fora = !temArq(l[doc].arquivo);   // fora: no site, sem os PDFs do computador
  $('#ferr').innerHTML = `<div class="seg" role="group" aria-label="Qual PDF mostrar">${['livro', 'caderno'].map(d => `<button class="bt" data-a="doc" data-d="${d}" data-k="doc-${d}" aria-pressed="${doc === d}">${d === 'livro' ? 'Livro' : 'Caderno'}</button>`).join('')}</div>
   ${fora ? `<span>${doc === 'livro' ? `Livro, página ${l.livro.pagina} (${pag} do PDF)` : `Caderno, página ${pag} do PDF`}</span>${linkMat(m, 'Abrir no Drive', 'bt leve')}${preferDrive ? botaoPasta(false) : ''}` : `<div class="pag"><button class="bt" data-a="pag" data-v="-1" data-k="pg-" aria-label="Página anterior" ${pag <= 1 ? 'disabled' : ''}>‹</button><input type="number" min="1" value="${pag}" data-c="pagina" data-k="pg" aria-label="Página do PDF"><button class="bt" data-a="pag" data-v="1" data-k="pg+" aria-label="Próxima página">›</button></div>
   ${imp ? `<span>Página ${imp}</span>` : ''}
   <button class="bt" data-a="marcar" data-k="marcar" aria-pressed="${marca === pag}" title="Na próxima vez, abrir nesta página">${marca === pag ? '✓ Página marcada' : 'Marcar página'}</button>
   ${pag !== l[doc].paginaPdf ? '<button class="bt leve" data-a="inicio-licao" data-k="ini">Início da lição</button>' : ''}
   ${doc === 'caderno' && l.caderno.transcricaoPdf ? '<button class="bt leve" data-a="transcricao" data-k="tra">Transcrição dos áudios</button>' : ''}
   <a class="bt leve" href="${url}" target="_blank" data-k="aba">Abrir em nova aba</a>`}`;
  $('#pe').innerHTML = fora ? preferDrive && previaDrive(m) ? 'Pelo Drive, o livro abre no começo. Role até a página indicada acima.' : '' : WEB ? `Lendo da sua pasta livros. <button class="lk" data-a="livros-escolher" data-k="lv-trocar">Trocar pasta</button>` : `Não abriu? Confira se <b>${esc(l[doc].arquivo)}</b> está na pasta livros${material(l, doc) ? `, ou ${linkMat(material(l, doc), 'abra pelo link', '')}` : ''}.`;
  // recria o iframe: mudar só o #page nem sempre troca a página
  clearTimeout(quadroT);
  if (!largo.matches) { $('#quadro').innerHTML = ''; sala.src = null; return; }
  if (fora && !(preferDrive && previaDrive(m))) { $('#quadro').innerHTML = convitePasta(l, doc); sala.src = null; return; }
  const fonte = fora ? previaDrive(m) : url;
  if (sala.src === fonte) return;
  const por = () => {
    const f = document.createElement('iframe');
    f.title = `${doc === 'livro' ? 'Livro' : 'Caderno'}, página ${pag} do PDF`; f.src = fora ? fonte : pdfUrl(l[doc].arquivo, pag, $('#quadro').clientWidth);
    $('#quadro')?.replaceChildren(f);
  };
  const espera = sala.src ? 250 : 0; sala.src = fonte;
  if (espera) quadroT = setTimeout(por, espera); else por();
}
largo.addEventListener('change', () => { if (sala && rota().tela === 'sala') pintarPdf(POR_ID.get(sala.id)); });

const area = (campo, titulo, dica, val, linhas = 5) => `<label class="campo">${titulo}<textarea data-t="${campo}" data-k="ta-${campo}" rows="${linhas}" placeholder="${esc(dica)}">${esc(val)}</textarea></label>`;
function palavrasPara(l) { // palavras da lição: do JSON ou anotadas por você
  return [...(l.vocabulario || []), ...lic(l.id).palavras];
}
function lembrar(ps, pre) {
  return `<ul>${ps.map((v, i) => `<li class="palavra lembrar"><div><span>${esc(v.pt || 'Sem tradução anotada')}</span><div class="resp" id="${pre}${i}" hidden><span class="zh" lang="zh-CN">${esc(v.zh)}</span> <span>${esc(v.pinyin || '')}</span></div></div><div class="bts">${ouvir(v.zh, pre + i).replace('class="bt ouvir"', 'class="bt ouvir" hidden')}<button class="bt" data-a="revelar" data-alvo="${pre}${i}" data-k="rv-${pre}${i}" aria-expanded="false" aria-controls="${pre}${i}">Mostrar</button></div></li>`).join('')}</ul>`;
}
function folha(l, sec) {
  const f = lic(l.id).folhas[sec] || folhaNova(l.id, sec);
  let c = 0, e = 0;
  const linhas = Array.from({length: f.n}, (_, i) => {
    const n = f.de + i, q = f.q[n] || {};
    if (q.ok === true) c++; if (q.ok === false) e++;
    return `<div class="q"><span class="num">${n}</span><input type="text" data-q="${sec}:${n}" data-k="q-${sec}-${n}" value="${esc(q.r || '')}" aria-label="Resposta da questão ${n}" autocomplete="off">
      <button class="bt" data-a="corrigir" data-s="${sec}" data-n="${n}" data-v="1" data-k="qc-${sec}-${n}" aria-pressed="${q.ok === true}" aria-label="Questão ${n}: certa">✓</button><button class="bt errado" data-a="corrigir" data-s="${sec}" data-n="${n}" data-v="0" data-k="qe-${sec}-${n}" aria-pressed="${q.ok === false}" aria-label="Questão ${n}: errada">✗</button></div>`;
  }).join('');
  return `<section><h2>Folha de respostas: ${SECOES[sec].toLowerCase()}${sec === 'leitura' && l.nivel >= 3 ? ' e escrita' : ''}</h2>
    <div class="dupla"><label class="campo">Quantas questões<input type="number" min="0" max="200" value="${f.n || ''}" data-c="folha-n" data-s="${sec}" data-k="fn-${sec}"></label><label class="campo">Começa no número<input type="number" min="1" max="500" value="${f.de}" data-c="folha-de" data-s="${sec}" data-k="fd-${sec}"></label></div>
    ${f.n ? `<div>${linhas}</div><p class="fraco">${plural(c, 'certa', 'certas')}, ${plural(e, 'errada', 'erradas')}, ${f.n - c - e} sem corrigir.</p>` : ''}
    <p class="fraco">Responda primeiro, depois abra o gabarito e marque ✓ ou ✗. As erradas voltam no passo 6.</p>
    <div class="bts">${linkMat(material(l, 'caderno', 'Audio'), 'Áudios do caderno')}${linkMat(material(l, 'caderno', 'Answers'), 'Abrir gabarito')}</div></section>`;
}
function folhaNova(id, sec) { const a = lic(id).folhas.audicao; return {de: sec === 'leitura' && a ? a.de + a.n : 1, n: 0, q: {}}; }
const folhaW = (id, sec) => { const l = licW(id); return l.folhas[sec] || (l.folhas[sec] = folhaNova(id, sec)); };
function erradas(id) {
  return Object.keys(SECOES).flatMap(sec => {
    const f = lic(id).folhas[sec]; if (!f) return [];
    return Object.entries(f.q).filter(([n, q]) => q.ok === false && +n >= f.de && +n < f.de + f.n).map(([n, q]) => ({sec, n: +n, q}));
  });
}
function atividade(l) {
  const g = lic(l.id), p = sala.passo, feito = g.passos.includes(p), doc = sala.doc;
  let c = '';
  if (p === 1) {
    c = l.vocabulario ? `<section><h2>Palavras da lição</h2><ul>${l.vocabulario.map((v, i) => `<li class="palavra"><span class="zh" lang="zh-CN">${esc(v.zh)}</span><div class="sig"><div>${esc(v.pinyin)}</div><div class="fraco">${esc(v.pt)}</div></div><div class="bts">${ouvir(v.zh, i)}<button class="bt" data-a="sei" data-zh="${esc(v.zh)}" data-k="sei-${i}" aria-pressed="${g.sei.includes(v.zh)}">${g.sei.includes(v.zh) ? '✓ Já sei' : 'Já sei'}</button></div></li>`).join('')}</ul></section>`
      : `<section><h2>Palavras difíceis</h2><p class="fraco">Anote as palavras novas que quer lembrar. Elas voltam no passo 3 da próxima lição.</p>
        ${g.palavras.length ? `<ul>${g.palavras.map((v, i) => `<li class="palavra"><span class="zh" lang="zh-CN">${esc(v.zh)}</span><div class="sig">${esc(v.pt)}</div><div class="bts">${ouvir(v.zh, i)}<button class="bt" data-a="tirar-palavra" data-i="${i}" data-k="tir-${i}" aria-label="Tirar ${esc(v.zh)}">Tirar</button></div></li>`).join('')}</ul>` : ''}
        <form class="novapal" data-form="palavra"><label class="campo">Palavra<input type="text" name="zh" lang="zh-CN" required autocomplete="off" data-k="np"></label><label class="campo">Significado<input type="text" name="pt" autocomplete="off"></label><button class="bt">Adicionar</button></form></section>`;
    c += `<section><h2>Texto da lição</h2><p>Ouça o áudio uma vez sem olhar e depois acompanhe no livro.</p><div class="bts">${linkMat(material(l, 'livro', 'Audio'), 'Áudios do livro')}</div></section>${l.vocabulario ? '<section id="escrita"></section>' : ''}`;
  } else if (p === 2) {
    c = `${l.foco ? `<section><h2>Pontos de gramática</h2><ul class="pontos">${l.foco.split(';').map(x => `<li>${mix(x.trim())}</li>`).join('')}</ul>${l.nivel === 1 && l.n <= 2 ? '<div class="bts"><a class="bt" href="#/pinyin">Treinar sons e tons</a></div>' : ''}</section>` : ''}<section><h2>Suas frases</h2>${area('frases', 'Escreva 2 ou 3 frases usando a gramática da lição', '', g.frases)}</section>`;
  } else if (p === 3) {
    const ant = LICOES[l.ordem - 1], ps = ant ? palavrasPara(ant) : [];
    c = `<section><h2>Palavras da lição anterior</h2>${!ant ? '<p class="fraco">Esta é a primeira lição. Vá direto para a audição.</p>' : ps.length ? `<p class="fraco">Diga em voz alta como é em mandarim e só depois mostre.</p>${lembrar(ps, 'ant')}` : `<p class="fraco">Você não anotou palavras na lição <span lang="zh-CN">${esc(ant.titulo)}</span>. Tente lembrar 5 palavras dela sem abrir o livro.</p>`}</section>${folha(l, 'audicao')}`;
  } else if (p === 4) {
    const h = HUB.get(g.sugestao);
    c = `<section><h2>Sugestão de imersão</h2><div class="sug">${h.tituloChines ? `<p class="zh">${mix(h.tituloChines)}</p>` : ''}<p><b>${mix(h.titulo)}</b></p><p class="fraco">${esc(h.tipo)}${generosDe(h).length ? `: ${esc(generosDe(h).join(', '))}` : ''}</p></div><p class="fraco">É só uma indicação: procure o título em outro site ou aplicativo.</p><div class="bts"><button class="bt" data-a="outra-sugestao" data-k="outra">Sortear outro</button>${botaoQuero(g.sugestao, 'sala')}${linkHub(h)}</div>
      ${l.cultura ? `<p>Nota cultural do livro: ${esc(l.cultura)}</p>` : ''}</section>${folha(l, 'leitura')}`;
  } else if (p === 5) {
    const ps = palavrasPara(l);
    c = `${QUIZ[l.id] ? '<section id="quiz"></section>' : `<section><h2>Sem abrir o livro</h2><p class="fraco">O PDF fica escondido neste passo.</p>${ps.length ? lembrar(ps, 'aut') : ''}</section>`}<section><h2>Reconte o texto</h2>${area('reconto', 'Conte com suas palavras o que acontece no texto da lição', '', g.reconto, 7)}</section>`;
  } else {
    const es = erradas(l.id);
    c = `<section><h2>Questões para refazer</h2>${es.length ? `<div>${es.map(({sec, n, q}) => `<div class="refazer"><h3>${SECOES[sec]}, questão ${n}</h3><p class="fraco">Sua resposta antes: ${q.r ? mix(q.r) : 'em branco'}</p><div class="bts" style="flex-wrap:nowrap"><input type="text" data-nova="${sec}:${n}" data-k="nv-${sec}-${n}" value="${esc(q.nova || '')}" aria-label="Nova resposta da questão ${n}" autocomplete="off"><button class="bt" data-a="corrigida" data-s="${sec}" data-n="${n}" data-k="co-${sec}-${n}" aria-pressed="${!!q.corrigida}" style="flex:none">${q.corrigida ? '✓ Acertei agora' : 'Acertei agora'}</button></div></div>`).join('')}</div>` : '<p class="fraco">Nenhuma questão marcada como errada nos passos 3 e 4. Ouça o áudio de novo e conclua o passo.</p>'}
      <div class="bts">${linkMat(material(l, 'caderno', 'Audio'), 'Áudios do caderno')}${linkMat(material(l, 'caderno', 'Answers'), 'Abrir gabarito')}</div></section>`;
  }
  const cel = doc ? `<section class="so-cel"><p>${ondeAbre(l, p)}${doc === 'livro' ? ` (${l.livro.paginaPdf} do PDF)` : ''}</p><div class="bts">${temArq(l[doc].arquivo) ? `<a class="bt" href="${pdfUrl(l[doc].arquivo, sala.pag[doc])}" target="_blank">Abrir ${doc === 'livro' ? 'livro' : 'caderno'}</a>` : ''}${linkMat(material(l, doc), `${doc === 'livro' ? 'Livro' : 'Caderno'} pelo link`)}${doc === 'caderno' && l.caderno.transcricaoPdf && temArq(l.caderno.arquivo) ? `<a class="bt" href="${pdfUrl(l.caderno.arquivo, l.caderno.transcricaoPdf)}" target="_blank">Transcrição dos áudios</a>` : ''}</div></section>` : '';
  return `<header style="display:grid;gap:.3rem"><p class="tit" lang="zh-CN">${esc(l.titulo)}</p><p class="fraco">HSK ${l.nivel}, lição ${l.n}${l.pinyin ? `: ${esc(l.pinyin)}, ${esc(l.traducao)}` : ''}</p><h2 style="font-size:1.5rem">Passo ${p}: ${PASSOS[p - 1].nome}</h2><p>${esc(D.passosDaLicao[p - 1])}.</p></header>${cel}${c}
   <section>${area('notas', 'Anotações da lição', 'Salvas enquanto você digita', g.notas, 4)}</section>
   <div class="final bts">${feito ? `<span class="situ">✓ Passo concluído</span><button class="bt" data-a="desfazer" data-id="${l.id}" data-p="${p}" data-k="concluir">Desfazer</button>${p < 6 ? `<a class="bt" href="#/licao/${l.id}/${p + 1}">Ir para o passo ${p + 1}</a>` : ''}` : `<button class="bt forte" data-a="concluir" data-id="${l.id}" data-p="${p}" data-k="concluir">Concluir passo</button>`}</div>`;
}

/* ---------- rotas ---------- */
function rota() {
  const [t, a, b] = location.hash.replace(/^#\/?/, '').split('/');
  if (t === 'licao' && POR_ID.has(a)) {
    const p = +b, ps = lic(a).passos;
    return {tela: 'sala', id: a, passo: p >= 1 && p <= 6 && Number.isInteger(p) ? p : [1, 2, 3, 4, 5, 6].find(x => !ps.includes(x)) || 1};
  }
  if (t === 'prova' && nivelDe(+a)) {
    const nums = nivelDe(+a).licoes.map(l => l.mockDepois).filter(Boolean);
    return {tela: 'prova', n: +a, num: nums.includes(+b) ? +b : null};
  }
  if (TELAS[t]) return {tela: t, sub: subRota(t, a)};
  return {tela: ['roteiro', 'pinyin', 'flashcards'].includes(t) ? t : 'hoje'};
}
function irPara(h) { if (location.hash === h) { render(true); } else location.hash = h; }
function comFoco(f) {
  const k = document.activeElement?.dataset?.k; f();
  if (k) document.querySelector(`[data-k="${CSS.escape(k)}"]`)?.focus({preventScroll: true});
}
let origem = '#/hoje', capaAntes = null;
// cada seção tem um desenho; os que penduram balançam só ao entrar na tela
const ARTE = {hoje: 'galho pende', roteiro: 'torii', pinyin: 'sol', flashcards: 'lanterna pende', provas: 'palacio', prova: 'palacio', pratica: 'pagode', imersao: 'lua', progresso: 'flor'};
function vestirCapa(tela) {
  const c = $('.capa-in'), data = tela === 'hoje' ? new Date().toLocaleDateString('pt-BR', {weekday: 'long', day: 'numeric', month: 'long'}) : '';
  c.append($('.miolo h1'));
  c.insertAdjacentHTML('beforeend', `${data ? `<p>${data[0].toUpperCase()}${data.slice(1)}</p>` : ''}<div class="arte a-${ARTE[tela]} ${tela === 'flashcards' && capaAntes !== tela ? 'balanca' : ''}" aria-hidden="true"></div>`);
  capaAntes = tela;
}
function render(nova) {
  const r = rota(); diaPintado = diaLocal();
  document.body.classList.toggle('em-sala', r.tela === 'sala');
  if (r.tela === 'sala') {
    abrirSala(r.id, r.passo); pintarSala();
    document.title = `${POR_ID.get(r.id).titulo}, passo ${r.passo}`;
    if (nova) { $('#ativ').scrollTop = 0; }
  } else {
    if (r.tela === 'hoje' || r.tela === 'roteiro') origem = `#/${r.tela}`;
    if (sala) { clearTimeout(quadroT); $('#sala').innerHTML = ''; qz = esc_ = null; delete $('#sala').dataset.id; sala = null; }
    comFoco(() => { $('main').innerHTML = `<header class="capa"><div class="capa-in"></div></header><div class="miolo">${{hoje: telaHoje, roteiro: telaRoteiro, pinyin: telaPinyin, flashcards: telaFlashcards, prova: () => telaProva(r.n, r.num), ...TELAS}[r.tela]()}</div>`; vestirCapa(r.tela); });
    document.title = {hoje: 'Hoje', roteiro: 'Roteiro', pinyin: 'Pinyin', flashcards: 'Flashcards', prova: 'Prova simulada', provas: 'Provas', pratica: 'Prática', imersao: 'Imersão', progresso: 'Progresso'}[r.tela] + ', estudo de mandarim';
    if (r.tela === 'pinyin') pintarJogo(); else jogo = null;
    if (r.tela === 'flashcards') pintarFc(); else fc = null;
    if (r.tela === 'imersao') pintarImersao();
    pintarTempos(); pintarVoz();
  }
  $$('.topo nav a').forEach(a => a.getAttribute('href') === `#/${r.tela === 'prova' ? 'provas' : r.tela}` ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current'));
  $('.so-mais').classList.toggle('aqui', !!$('.topo nav .extra[aria-current]'));
  if (nova) { scrollTo(0, 0); (r.tela === 'sala' ? $('#sala h1') : $('main h1'))?.focus({preventScroll: true}); }
}
addEventListener('hashchange', () => { garantir(); formP = formT = null; render(true); });

/*LIVROS*/
/*INTERATIVO*/
/*FLASHCARDS*/
/*RESTANTE*/
/*LIGACAO*/
/*SINCRONIA*/
/*PAUSAS*/
/* ---------- ações ---------- */
function concluirEseguir(id, p) {
  garantir(); concluir(id, p);
  const naSala = rota().tela === 'sala', l = POR_ID.get(id);
  const voltar = () => { desfazer(id, p); naSala ? irPara(`#/licao/${id}/${p}`) : render(); };
  if (pronta(id)) { recado(`Lição ${l.n} concluída: ${l.titulo}`, voltar); if (naSala) irPara('#/hoje'); else render(); return; }
  recado(`Passo ${p} concluído.`, voltar);
  if (naSala) irPara(`#/licao/${id}/${[1, 2, 3, 4, 5, 6].find(x => !lic(id).passos.includes(x))}`); else render();
}
function mudarPag(n) {
  if (!Number.isFinite(n)) return;
  sala.pag[sala.doc] = Math.max(1, Math.round(n));
  comFoco(() => pintarPdf(POR_ID.get(sala.id)));
}
const ACOES = {
  tempo(b) {
    const t = S.tempos[b.closest('[data-tempo]').dataset.tempo];
    try { somCtx ??= new AudioContext(); somCtx.resume(); } catch {}
    if (t.fim) { t.resta = restante(t); t.fim = null; }
    else { if (!t.resta) t.resta = t.dur; t.fim = Date.now() + t.resta * 1000; }
    salvar(); pintarTempos();
  },
  reiniciar(b) { const t = S.tempos[b.closest('[data-tempo]').dataset.tempo]; t.fim = null; t.resta = t.dur; salvar(); pintarTempos(); },
  concluir: b => concluirEseguir(b.dataset.id, +b.dataset.p),
  desfazer(b) { desfazer(b.dataset.id, +b.dataset.p); fecharRecado(); render(); },
  'recado-desfazer'() { const f = recadoFn; fecharRecado(); f?.(); },
  'recado-fechar': fecharRecado,
  'pinyin-pular'() { S.pinyin.situacao = 'pulado'; salvar(); recado('Preparação pulada. Ela continua no Roteiro, no HSK 1.', () => { S.pinyin.situacao = null; salvar(); render(); }); irPara('#/hoje'); },
  'pinyin-feito'() { const a = S.pinyin.situacao; S.pinyin.situacao = 'feito'; salvar(); recado('Preparação de pinyin concluída.', () => { S.pinyin.situacao = a; salvar(); render(); }); irPara('#/hoje'); },
  'prova-pular'(b) { const k = chaveProva(b.dataset.n, b.dataset.num); S.provasPuladas.push(k); salvar(); render(); recado('Prova pulada. Ela continua no Roteiro.', () => { S.provasPuladas = S.provasPuladas.filter(x => x !== k); salvar(); render(); }); },
  nivel(b) { const a = S.atual; S.atual = nivelDe(+b.dataset.n).licoes[0].id; abertos = null; salvar(); render(true); recado(`HSK ${b.dataset.n} começou.`, () => { S.atual = a; salvar(); render(); }); },
  atual(b) { const a = S.atual, py = S.pinyin.situacao, l = POR_ID.get(b.dataset.id); S.atual = l.id; S.pinyin.situacao ??= 'pulado'; salvar(); render(); recado(`Lição atual: HSK ${l.nivel}, lição ${l.n}.`, () => { S.atual = a; S.pinyin.situacao = py; salvar(); render(); }); },
  estudada(b) { const id = b.dataset.id; licW(id).estudada = true; salvar(); render(); recado(`Lição ${POR_ID.get(id).n} marcada como estudada.`, () => { licW(id).estudada = false; salvar(); render(); }); },
  denovo(b) {
    const id = b.dataset.id, l = licW(id), a = {atual: S.atual, passos: l.passos, estudada: l.estudada, ultimo: S.ultimo};
    l.passos = []; l.estudada = false; S.atual = id; if (S.ultimo?.licao === id) S.ultimo = null; salvar(); render();
    recado('Lição reaberta. Suas anotações e respostas continuam nela.', () => { l.passos = a.passos; l.estudada = a.estudada; S.atual = a.atual; S.ultimo = a.ultimo; salvar(); render(); });
  },
  ouvir: b => dizer(b.dataset.t),
  sei(b) { const l = licW(sala.id), z = b.dataset.zh; l.sei = l.sei.includes(z) ? l.sei.filter(x => x !== z) : [...l.sei, z]; salvar(); const on = l.sei.includes(z); b.setAttribute('aria-pressed', on); b.textContent = on ? '✓ Já sei' : 'Já sei'; },
  revelar(b) { const el = document.getElementById(b.dataset.alvo), abre = el.hidden; el.hidden = !abre; b.setAttribute('aria-expanded', abre); b.textContent = abre ? 'Esconder' : 'Mostrar'; b.previousElementSibling.hidden = !abre; },
  'tirar-palavra'(b) { const l = licW(sala.id), i = +b.dataset.i, [v] = l.palavras.splice(i, 1); salvar(); pintarSala(); recado(`${v.zh} saiu da lista.`, () => { l.palavras.splice(i, 0, v); salvar(); render(); }); },
  corrigir(b) { const f = folhaW(sala.id, b.dataset.s), q = f.q[b.dataset.n] ??= {r: '', ok: null}, v = b.dataset.v === '1'; q.ok = q.ok === v ? null : v; if (q.ok !== false) { delete q.nova; delete q.corrigida; } salvar(); pintarSala(); },
  corrigida(b) { const q = folhaW(sala.id, b.dataset.s).q[b.dataset.n]; q.corrigida = !q.corrigida; salvar(); pintarSala(); },
  'outra-sugestao'() { const l = licW(sala.id); l.sugestao = sortear(l.sugestao); salvar(); pintarSala(); },
  doc(b) { sala.doc = b.dataset.d; comFoco(() => pintarPdf(POR_ID.get(sala.id))); },
  pag: b => mudarPag(sala.pag[sala.doc] + +b.dataset.v),
  'inicio-licao': () => mudarPag(POR_ID.get(sala.id)[sala.doc].paginaPdf),
  transcricao: () => mudarPag(POR_ID.get(sala.id).caderno.transcricaoPdf),
  marcar() { const g = licW(sala.id), n = sala.pag[sala.doc]; if (g.pag[sala.doc] === n) delete g.pag[sala.doc]; else g.pag[sala.doc] = n; salvar(); comFoco(() => pintarPdf(POR_ID.get(sala.id))); },
  'sol-lua'() { S.config.tema = temaAgora() === 'escuro' ? 'claro' : 'escuro'; salvar(); aplicarTema(); },
  ajustes: abrirAjustes,
  'fechar-ajustes': () => $('#ajustes').close(),
  tema(b) { S.config.tema = b.dataset.v; salvar(); aplicarTema(); comFoco(abrirAjustes); },
  ...ACOES_HSK1,
  exportar, importar: () => $('#arquivo').click(), apagar,
};
document.addEventListener('click', e => { const b = e.target.closest('[data-a]'); if (b) ACOES[b.dataset.a](b); });
document.addEventListener('input', e => {
  const x = e.target.dataset; if (!sala) return;
  if (x.t) { licW(sala.id)[x.t] = e.target.value; salvarLogo(); }
  else if (x.q || x.nova) { const [s, n] = (x.q || x.nova).split(':'), q = folhaW(sala.id, s).q[n] ??= {r: '', ok: null}; q[x.q ? 'r' : 'nova'] = e.target.value; salvarLogo(); }
});
document.addEventListener('change', async e => {
  const el = e.target, x = el.dataset;
  if (el.id === 'arquivo') { const f = el.files[0]; el.value = ''; if (f) await importar(f); return; }
  if (x.c === 'habito') { diaW().habito[+x.i] = el.checked; diaW().habito = Array.from(D.habitoDiario.itens, (_, i) => !!diaR().habito[i]); limparDia(diaLocal()); salvar(); render(); }
  else if (x.c === 'pinyin') { const t = D.preparacaoPinyin[+x.i]; S.pinyin.itens = S.pinyin.itens.filter(y => y !== t); if (el.checked) S.pinyin.itens.push(t); salvar(); }
  else if (x.c === 'novas') { S.config.novasPorDia = Math.min(165, Math.max(0, parseInt(el.value, 10) || 0)); el.value = S.config.novasPorDia; salvar(); abrirFc(); pintarFc(); }
  else if (x.c === 'pagina') mudarPag(parseInt(el.value, 10) || sala.pag[sala.doc]);
  else if (x.c === 'folha-n' || x.c === 'folha-de') {
    const f = folhaW(sala.id, x.s), v = parseInt(el.value, 10) || 0;
    if (x.c === 'folha-n') f.n = Math.min(200, Math.max(0, v)); else f.de = Math.min(500, Math.max(1, v));
    salvar(); pintarSala();
  }
});
document.addEventListener('keydown', e => { // Enter na folha de respostas leva à próxima questão
  if (e.key !== 'Enter' || !e.target.dataset?.q || e.isComposing) return;
  const cs = $$('[data-q]'); cs[cs.indexOf(e.target) + 1]?.focus();
});
document.addEventListener('submit', e => {
  const f = e.target, x = f.dataset; if (!x.form) return;
  e.preventDefault();
  if (x.form === 'palavra') {
    const zh = f.zh.value.trim(); if (!zh) return;
    licW(sala.id).palavras.push({zh, pt: f.pt.value.trim()}); salvar(); pintarSala(); $('[data-k=np]').focus();
  } else if (x.form === 'ligar') {
    ligar($('#lig-cod').value);
  } else if (x.form === 'entrar') {
    entrar(f);
  } else if (x.form === 'titulo') {
    gravarTitulo(f);
  } else {
    gravarProva(f);
  }
});
document.addEventListener('toggle', e => { const n = +e.target.dataset?.nivel; if (n && abertos) e.target.open ? abertos.add(n) : abertos.delete(n); }, true);
addEventListener('storage', e => { // outra aba salvou: fica com o mais novo
  if (e.key !== CHAVE || !e.newValue || !podeSalvar) return;
  try { const d = JSON.parse(e.newValue); if (!problema(d)) { clearTimeout(sujo); sujo = null; S = completar(d); juntarMeus(); fc = null; aplicarTema(); render(); } } catch {}
});

lerNuvem(); aplicarTema(); pintarAviso(); render();
lerLig(); agendarEnvio(); agendarSinc(0);
