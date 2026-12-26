/* ================= HSK 1 interativo ================= */
const QUIZ = JSON.parse(document.getElementById('quiz-dados').textContent);
const embaralhar = a => { a = [...a]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const sortearDe = a => a[Math.floor(Math.random() * a.length)];
const temZh = t => /[\u3400-\u9fff]/.test(t);

/* ---------- pinyin ---------- */
// cada sílaba guarda um caractere só para a voz do navegador ler com o tom certo
const INICIAIS = [
  ['b p m f', 'b é um "p" sem sopro. p solta ar.', 'bā八 pà怕 mā妈 fēi飞'],
  ['d t n l', 'd é um "t" sem sopro. t solta ar.', 'dà大 tā他 nǐ你 lái来'],
  ['g k h', 'g é o "c" de "casa" sem sopro. k solta ar. h lembra o "rr" de "carro", mais suave.', 'gāo高 kàn看 hē喝'],
  ['j q x', 'Ponta da língua atrás dos dentes de baixo, lábios como em um sorriso. q solta ar.', 'jiā家 qī七 xī西'],
  ['zh ch sh r', 'Ponta da língua levantada e recuada. ch solta ar.', 'zhè这 chī吃 shì是 rén人'],
  ['z c s', 'z é "ts" sem sopro. c é "ts" com sopro.', 'zài在 cài菜 sān三'],
];
const FINAIS = [
  ['a o e i u ü', 'Para o ü, diga "i" com os lábios em "u".', 'mā妈 bō波 é鹅 yī衣 wǔ五 yú鱼'],
  ['ai ei ao ou', 'Duas vogais em um só sopro.', 'ài爱 fēi飞 hǎo好 gǒu狗'],
  ['ia ie iao iu', 'Começam com um "i" bem curto.', 'jiā家 xiè谢 jiào叫 liù六'],
  ['ua uo uai ui üe', 'Começam com "u" ou "ü" bem curto.', 'huā花 duō多 kuài快 duì对 xué学'],
  ['an en in un ün', 'Terminam com a língua atrás dos dentes, como em "Ana" cortado no "n".', 'sān三 hěn很 nín您 chūn春 yún云'],
  ['ang eng ing ong', 'Terminam no fundo da garganta, como o "n" de "manga".', 'máng忙 lěng冷 tīng听 dōng东'],
  ['ian iang iong', 'ian soa quase "ien".', 'tiān天 xiǎng想 xióng熊'],
  ['uan uang üan er', 'er enrola a ponta da língua.', 'duǎn短 huáng黄 yuǎn远 èr二'],
];
const TONS = {ma: 'mā妈 má麻 mǎ马 mà骂', ba: 'bā八 bá拔 bǎ靶 bà爸', yi: 'yī衣 yí移 yǐ椅 yì意', wu: 'wū屋 wú无 wǔ五 wù雾', yu: 'yū淤 yú鱼 yǔ雨 yù玉', mao: 'māo猫 máo毛 mǎo卯 mào帽', fei: 'fēi飞 féi肥 fěi匪 fèi费', guo: 'guō锅 guó国 guǒ果 guò过', ji: 'jī鸡 jí急 jǐ挤 jì寄', shi: 'shī诗 shí十 shǐ使 shì事', qing: 'qīng青 qíng晴 qǐng请 qìng庆', tang: 'tāng汤 táng糖 tǎng躺 tàng烫'};
const NOME_TOM = ['', '1º tom', '2º tom', '3º tom', '4º tom'];
const CURVA = ['<circle cx="30" cy="22" r="4" class="ponto"/>', '<path d="M6 8H54"/>', '<path d="M6 30 54 8"/>', '<path d="M6 22C16 38 28 38 36 31S50 18 54 10"/>', '<path d="M6 8 54 36"/>'];
const curva = n => `<svg class="curva" viewBox="0 0 60 44" aria-hidden="true">${CURVA[n]}</svg>`;
const silabas = s => s.split(' ').map(x => { const i = x.search(/[\u3400-\u9fff]/); return {py: x.slice(0, i), zh: x.slice(i)}; });
const sil = (s, dentro = '') => `<button class="sil" data-a="ouvir" data-t="${s.zh}" data-k="sil-${s.py}${s.zh}" aria-label="Ouvir ${s.py}"><span lang="zh-Latn">${s.py}</span>${dentro}</button>`;
const grupoSil = gs => `<div class="grupos">${gs.map(([nomes, dica, ss]) => `<div class="grupo"><b lang="zh-Latn">${nomes}</b><div class="sils">${silabas(ss).map(s => sil(s)).join('')}</div><p class="fraco peq">${dica}</p></div>`).join('')}</div>`;
let tomAtual = 'ma', jogo = null;

const PONTOS = [
  () => `<p>Uma sílaba tem uma inicial, uma final e um tom. Clique para ouvir um exemplo de cada som.</p><h3>Iniciais</h3>${grupoSil(INICIAIS)}<h3>Finais</h3>${grupoSil(FINAIS)}`,
  () => `<p>O tom muda a palavra. A linha mostra o caminho da voz, do grave (embaixo) ao agudo (em cima).</p>
    <div class="bts" role="group" aria-label="Sílaba">${Object.keys(TONS).map(k => `<button class="bt mini" data-a="tom-silaba" data-v="${k}" data-k="ts-${k}" aria-pressed="${k === tomAtual}" lang="zh-Latn">${k}</button>`).join('')}</div>
    <div class="tons">${silabas(TONS[tomAtual]).map((s, i) => sil(s, `${curva(i + 1)}<small>${NOME_TOM[i + 1]}</small><small class="fraco">${['', 'alto e reto', 'sobe, como em "hein?"', 'grave, desce e volta', 'cai firme, como uma ordem'][i + 1]}</small>`)).join('')}</div>
    <div class="grupo"><b>Tom neutro</b><div class="sils">${silabas('māma妈妈 yéye爷爷 nǎinai奶奶 bàba爸爸').map(s => sil(s)).join('')}</div><p class="fraco peq">Curto e leve, sem acento. Aqui é a segunda sílaba.</p></div>
    <div class="grupo"><b>3º tom + 3º tom</b><div class="sils">${sil({py: 'nǐ hǎo', zh: '你好'})}</div><p class="fraco peq">O primeiro soa como 2º tom. Escreve-se nǐ hǎo e fala-se ní hǎo.</p></div>
    <div id="jogo" class="jogo"></div>`,
  () => `<p>Depois de uma inicial, a vogal do meio some na escrita, mas ainda se ouve um pouco.</p>${tabela(['Som completo', 'Sem inicial', 'Com inicial'], [['uei', 'wèi胃', 'duì对'], ['uen', 'wèn问', 'chūn春'], ['iou', 'yǒu有', 'liù六']])}`,
  () => `<p>Os dois pontos do ü somem depois de j, q, x e y, mas o som continua ü. Compare as colunas.</p>${tabela(['Escreve-se', 'Soa ü', 'Soa u'], [['ju, zhu', 'jú橘', 'zhū猪'], ['qu, chu', 'qù去', 'chū出'], ['xu, shu', 'xū需', 'shū书'], ['yu, wu', 'yǔ雨', 'wǔ五']])}`,
  () => `<p>A letra é a mesma, mas o som muda com a inicial.</p>${tabela(['Depois de', 'Como soa', 'Exemplos'], [['z, c, s', 'um zumbido, com os dentes quase fechados', 'zì字 cì次 sì四'], ['zh, ch, sh, r', 'um zumbido, com a língua recuada', 'zhī知 chī吃 shī诗 rì日'], ['outras iniciais', 'o "i" do português', 'nǐ你 qī七 xī西']])}`,
];
function tabela(cab, linhas) {
  const cel = t => temZh(t) ? `<div class="sils">${silabas(t).map(s => sil(s)).join('')}</div>` : esc(t);
  return `<table><thead><tr>${cab.map(c => `<th scope="col">${c}</th>`).join('')}</tr></thead><tbody>${linhas.map(([a, ...r]) => `<tr><th scope="row">${esc(a)}</th>${r.map(c => `<td>${cel(c)}</td>`).join('')}</tr>`).join('')}</tbody></table>`;
}
function telaPinyin() {
  const audio = material(LICOES[0], 'livro', 'Audio');
  return `<div class="pagina pinyin"><header style="display:grid;gap:.5rem"><h1 tabindex="-1">Preparação de pinyin</h1><p>São ${D.preparacaoPinyin.length} pontos. Clique nas sílabas para ouvir, repita em voz alta e marque o ponto quando estiver claro. Não precisa decorar tudo: as lições 1 e 2 voltam aos sons.</p>
    <p class="nota-voz">Este navegador não tem voz em mandarim, então as sílabas não tocam. ${linkMat(audio, 'Ouça pelos áudios do livro', '')}.</p></header>
  ${D.preparacaoPinyin.map((t, i) => `<section class="ponto-py"><h2>${esc(t)}</h2>${PONTOS[i] ? PONTOS[i]() : ''}<label class="marcar"><input type="checkbox" data-c="pinyin" data-i="${i}" data-k="py-${i}" ${S.pinyin.itens.includes(t) ? 'checked' : ''}><span>Ponto estudado</span></label></section>`).join('')}
  <div class="bts final">${S.pinyin.situacao === 'feito' ? '<span class="situ">✓ Preparação concluída</span><a class="bt" href="#/hoje">Ir para Hoje</a>' : `<button class="bt forte" data-a="pinyin-feito">Concluir preparação</button>${S.pinyin.situacao ? '' : '<button class="bt" data-a="pinyin-pular">Pular para a lição 1</button>'}`}</div></div>`;
}

/* ---------- jogo dos tons ---------- */
const RODADAS = 10;
function novaRodada() {
  let r; do { const k = sortearDe(Object.keys(TONS)), n = 1 + Math.floor(Math.random() * 4); r = {...silabas(TONS[k])[n - 1], base: k, tom: n}; } while (jogo.r && jogo.r.zh === r.zh);
  jogo.r = r; jogo.resp = null; jogo.n++;
}
function pintarJogo() {
  const el = $('#jogo'); if (!el) return;
  if (!jogo) { el.innerHTML = `<h3>Qual tom você ouviu?</h3><p>${RODADAS} sílabas. ${voz ? 'Ouça e escolha o tom.' : 'Sem voz em mandarim, o jogo mostra o acento no lugar do som.'}</p><div><button class="bt forte" data-a="jogo-novo" data-k="jogo">Jogar</button></div>`; return; }
  if (jogo.fim) { el.innerHTML = `<h3 tabindex="-1" data-k="jogo-fim">Você acertou ${jogo.ok} de ${RODADAS}</h3><p>${jogo.trocas.length ? `Ouça de novo as que confundiu:` : 'Todos os tons certos.'}</p>${jogo.trocas.length ? `<div class="sils">${jogo.trocas.map(s => sil(s)).join('')}</div>` : ''}<div><button class="bt forte" data-a="jogo-novo" data-k="jogo">Jogar de novo</button></div>`; pintarVoz(); return; }
  const {r, resp} = jogo;
  el.innerHTML = `<h3>Sílaba ${jogo.n} de ${RODADAS}</h3>
    <div class="alto">${voz ? `<button class="bt" data-a="ouvir" data-t="${r.zh}" data-k="jogo-ouvir">Ouvir de novo</button>` : ''}<span class="py-grande" lang="zh-Latn">${resp || !voz ? r.py : r.base}</span></div>
    <div class="tons" role="group" aria-label="Escolha o tom">${[1, 2, 3, 4].map(n => `<button class="sil op ${resp ? (n === r.tom ? 'certa' : n === resp ? 'errada' : '') : ''}" data-a="jogo-resp" data-v="${n}" data-tecla="${n}" data-k="jr-${n}" ${resp ? 'disabled' : ''}>${curva(n)}<small>${NOME_TOM[n]}</small></button>`).join('')}</div>
    <div role="status" class="retorno">${resp ? `<p><b>${resp === r.tom ? '✓ Certo.' : `✗ Era o ${NOME_TOM[r.tom]}.`}</b> <span lang="zh-Latn">${r.py}</span></p>` : ''}</div>${resp ? `<div><button class="bt forte" data-a="jogo-prox" data-k="jogo-prox">${jogo.n === RODADAS ? 'Ver resultado' : 'Próxima'}</button></div>` : ''}`;
}
const focar = k => document.querySelector(`[data-k="${k}"]`)?.focus({preventScroll: true});

/* ---------- escrita ---------- */
let esc_ = null;   // {id, i, modelo, tracos}
const caracteres = l => [...new Set(l.vocabulario.flatMap(v => [...v.zh].filter(temZh)))];
function pintarEscrita() {
  const el = $('#escrita'); if (!el) return;
  const l = POR_ID.get(sala.id), cs = caracteres(l), feitos = lic(l.id).escrita;
  if (!esc_ || esc_.id !== l.id) esc_ = {id: l.id, i: Math.max(0, cs.findIndex(c => !feitos.includes(c))), modelo: true, tracos: []};
  const c = cs[esc_.i], onde = l.vocabulario.find(v => v.zh === c) || l.vocabulario.find(v => v.zh.includes(c));
  el.innerHTML = `<h2>Escrita</h2><p class="fraco">Trace com o dedo ou o mouse sobre o modelo. Depois esconda o modelo e tente de memória.</p>
    <div class="chars" role="group" aria-label="Caracteres da lição">${cs.map((x, i) => `<button class="cel ${feitos.includes(x) ? 'ok' : ''} ${i === esc_.i ? 'agora' : ''}" data-a="esc-ir" data-i="${i}" data-k="ei-${i}" lang="zh-CN" aria-pressed="${i === esc_.i}" aria-label="${x}${feitos.includes(x) ? ', praticado' : ''}"><span>${x}</span></button>`).join('')}</div>
    <div class="tracar"><div class="cel quadro-esc"><span lang="zh-CN" class="modelo" ${esc_.modelo ? '' : 'hidden'}>${c}</span><canvas aria-label="Área para traçar ${c}" role="img"></canvas></div>
    <div class="ao-lado"><p><span lang="zh-CN" class="zh-m">${esc(onde.zh)}</span><br>${esc(onde.pinyin)}<br><span class="fraco">${esc(onde.pt)}</span></p>
      <div class="bts">${ouvir(onde.zh, 'esc')}<button class="bt" data-a="esc-modelo" data-k="em" aria-pressed="${!esc_.modelo}">Esconder modelo</button><button class="bt" data-a="esc-voltar" data-k="ev">Apagar último traço</button><button class="bt" data-a="esc-limpar" data-k="el">Limpar</button><button class="bt forte" data-a="esc-prox" data-k="ep">${esc_.i === cs.length - 1 ? 'Pronto' : 'Pronto, próximo'}</button></div></div></div>
    <p class="peq fraco">${plural(feitos.length, 'caractere praticado', 'caracteres praticados')} de ${cs.length}. ${nivelDe(l.nivel).caracteres.map(m => linkMat(m, 'Folha de caracteres do nível para imprimir', '')).join(' ')}</p>`;
  ligarTela($('canvas', el));
}
function desenhar(cv) {
  const g = cv.getContext('2d'), w = cv.width;
  g.clearRect(0, 0, w, w); g.lineCap = g.lineJoin = 'round'; g.lineWidth = w * .05;
  g.strokeStyle = g.fillStyle = getComputedStyle(document.body).color;
  for (const t of esc_.tracos) {
    if (t.length < 2) { g.beginPath(); g.arc(t[0][0] * w, t[0][1] * w, w * .025, 0, 7); g.fill(); continue; }
    g.beginPath(); g.moveTo(t[0][0] * w, t[0][1] * w);
    for (let i = 1; i < t.length - 1; i++) g.quadraticCurveTo(t[i][0] * w, t[i][1] * w, (t[i][0] + t[i + 1][0]) / 2 * w, (t[i][1] + t[i + 1][1]) / 2 * w);
    const u = t[t.length - 1]; g.lineTo(u[0] * w, u[1] * w); g.stroke();
  }
}
function ligarTela(cv) {
  cv.width = cv.height = Math.round(cv.clientWidth * (devicePixelRatio || 1)); desenhar(cv);
  const ponto = e => { const r = cv.getBoundingClientRect(); return [(e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height]; };
  let atual = null;
  cv.addEventListener('pointerdown', e => { if (e.button || atual) return; cv.setPointerCapture(e.pointerId); atual = [ponto(e)]; esc_.tracos.push(atual); desenhar(cv); });
  cv.addEventListener('pointermove', e => { if (!atual) return; for (const x of e.getCoalescedEvents?.() || [e]) atual.push(ponto(x)); desenhar(cv); });
  for (const ev of ['pointerup', 'pointercancel']) cv.addEventListener(ev, () => { atual = null; });
}

/* ---------- quiz ---------- */
let qz = null;   // {id, itens, i, ok, erradas, completo, resp}
const vistas = l => LICOES.slice(0, l.ordem + 1).filter(x => x.vocabulario).flatMap(x => x.vocabulario);
const MARCAS = ['āáǎà', 'ēéěè', 'īíǐì', 'ōóǒò', 'ūúǔù', 'ǖǘǚǜ'];
function pinyinFalsos(v) { // troca o tom de uma sílaba por vez
  const cs = [...v.pinyin], pos = cs.map((c, i) => MARCAS.some(m => m.includes(c.toLowerCase())) ? i : -1).filter(i => i >= 0), saida = new Set();
  // 不 e 一 mudam de tom conforme a sílaba seguinte: não viram pegadinha
  if (/^[不一]./.test(v.zh)) pos.shift();
  if (!pos.length) { const i = cs.findIndex(c => 'aeoiu'.includes(c)); for (const m of MARCAS) if ('āēīōū'['aeiou'.indexOf(cs[i])] === m[0]) for (const t of m) saida.add(cs.map((c, j) => j === i ? t : c).join('')); }
  for (const i of pos) { const c = cs[i], b = c.toLowerCase(), m = MARCAS.find(x => x.includes(b)); for (const t of m) if (t !== b) saida.add(cs.map((x, j) => j === i ? (c === b ? t : t.toUpperCase()) : x).join('')); }
  if (v.zh === '不') saida.delete('bú');
  return embaralhar([...saida]);
}
function montarQuiz(l) {
  const daLicao = embaralhar(l.vocabulario), todas = vistas(l);
  let u = 0; const prox = () => daLicao[u++ % daLicao.length];
  return QUIZ[l.id].map(m => {
    if (m.t === 'ligar') { const ps = embaralhar(l.vocabulario).slice(0, 4); return {t: 'ligar', ps, dir: embaralhar(ps)}; }
    if (m.t === 'ouvir') {
      const v = prox(), som = x => x.pinyin.toLowerCase();
      const outras = [...new Map(embaralhar(todas).filter(x => som(x) !== som(v)).map(x => [som(x), x])).values()].slice(0, 3);
      return {t: 'op', p: voz ? 'Ouça e escolha a palavra' : 'Escolha a palavra que se lê assim', som: voz ? v.zh : null, mostra: voz ? null : v.pinyin, certa: v.zh, op: embaralhar([v, ...outras].map(x => x.zh)), fr: {zh: v.zh, py: v.pinyin, pt: v.pt}};
    }
    if (m.t === 'pinyin') { const v = prox(); return {t: 'op', p: 'Escolha o pinyin certo', mostra: v.zh, dica: v.pt, certa: v.pinyin, op: embaralhar([v.pinyin, ...pinyinFalsos(v).slice(0, 2)]), fr: {zh: v.zh, py: v.pinyin, pt: v.pt}}; }
    if (m.t === 'tom') { const k = sortearDe(Object.keys(TONS)), n = 1 + Math.floor(Math.random() * 4), s = silabas(TONS[k])[n - 1]; return {t: 'op', p: voz ? 'Ouça a sílaba. Qual é o tom?' : 'Qual é o tom desta sílaba?', som: voz ? s.zh : null, mostra: voz ? k : s.py, latim: true, certa: NOME_TOM[n], op: NOME_TOM.slice(1), ex: `A sílaba é ${s.py}.`}; }
    if (m.t === 'ouvirFrase') return {t: 'op', p: voz ? 'Ouça a frase. O que ela quer dizer?' : 'O que esta frase quer dizer?', som: voz ? m.fr.zh : null, mostra: voz ? null : m.fr.py, certa: m.op[0], op: embaralhar(m.op), fr: m.fr, ex: m.ex};
    if (m.t === 'ordem') { let b; do b = embaralhar(m.tk.map((_, i) => i)); while (b.every((x, i) => x === i)); return {...m, banco: b, linha: []}; }
    if (m.t === 'completar') return {...m, t: 'op', p: m.p || (m.fala ? 'Complete a resposta' : 'Complete a frase'), lacuna: true, certa: m.op[0], op: embaralhar(m.op)};
    return {...m, t: 'op', certa: m.op[0], op: embaralhar(m.op)};
  });
}
function iniciarQuiz(itens, completo) { qz = {id: sala.id, itens, i: 0, ok: 0, erradas: [], completo, resp: null}; pintarQuiz(); focar('qz-p'); tocarQuestao(); }
function tocarQuestao() { const q = qz.itens[qz.i]; if (q?.som) dizer(q.som); }
const correcao = q => `${q.fr ? `<div class="frase"><p class="zh" lang="zh-CN">${esc(q.fr.zh)}</p><p><span lang="zh-Latn">${esc(q.fr.py)}</span><br><span class="fraco">${esc(q.fr.pt)}</span></p>${ouvir(q.fr.zh, 'fr')}</div>` : ''}${q.ex ? `<p>${mix(q.ex)}</p>` : ''}`;
function pintarQuiz() {
  const el = $('#quiz'); if (!el) return;
  const g = lic(sala.id).quiz, total = QUIZ[sala.id].length;
  if (!qz) { el.innerHTML = `<h2>Quiz da lição</h2><p>${total} questões, sem abrir o livro.${g ? ` Seu melhor resultado: ${g.melhor} de ${g.total}.` : ''}</p><div><button class="bt forte" data-a="quiz-novo" data-k="qz-novo">${g ? 'Fazer de novo' : 'Começar o quiz'}</button></div>`; return; }
  if (qz.i >= qz.itens.length) {
    el.innerHTML = `<div class="arte a-sol" aria-hidden="true"></div><h2 tabindex="-1" data-k="qz-p">Você acertou ${qz.ok} de ${qz.itens.length}</h2>${qz.erradas.length ? `<p>Para rever:</p><ul class="rever">${qz.erradas.map(q => `<li>${q.t === 'ligar' ? q.ps.map(v => `<p><span lang="zh-CN" class="zh-m">${esc(v.zh)}</span> ${esc(v.pinyin)}, <span class="fraco">${esc(v.pt)}</span></p>`).join('') : `${q.fr && q.lacuna !== undefined || q.t === 'ordem' ? '' : `<p>Resposta: <b>${mix(q.certa)}</b></p>`}${correcao(q)}`}</li>`).join('')}</ul>` : '<p>Tudo certo.</p>'}
      <div class="bts">${qz.erradas.length ? '<button class="bt forte" data-a="quiz-erradas" data-k="qz-err">Refazer só as erradas</button>' : ''}<button class="bt" data-a="quiz-novo" data-k="qz-novo">Fazer o quiz de novo</button></div>`;
    return;
  }
  const q = qz.itens[qz.i], fim = qz.resp !== null, cabeca = `<p class="fraco">Questão ${qz.i + 1} de ${qz.itens.length}</p>`;
  let c;
  if (q.t === 'ligar') {
    const par = (v, lado) => { const ok = q.feitos?.includes(v.zh), sel = q.sel?.lado === lado && q.sel.zh === v.zh; return `<button class="bt op ${lado === 'zh' ? 'zh-m' : ''} ${ok ? 'certa' : ''}" ${lado === 'zh' ? 'lang="zh-CN"' : ''} data-a="ligar" data-l="${lado}" data-zh="${esc(v.zh)}" data-k="lg-${lado}-${esc(v.zh)}" aria-pressed="${sel}" ${ok ? 'disabled' : ''}>${ok ? '✓ ' : ''}${esc(lado === 'zh' ? v.zh : v.pt)}</button>`; };
    c = `<h2 tabindex="-1" data-k="qz-p">Ligue cada palavra à tradução</h2><div class="ligar"><div>${q.ps.map(v => par(v, 'zh')).join('')}</div><div>${q.dir.map(v => par(v, 'pt')).join('')}</div></div>${q.aviso && !fim ? `<p role="status">${mix(q.aviso)}</p>` : ''}`;
  } else if (q.t === 'ordem') {
    const linha = q.linha.map((x, i) => `<button class="bt peca" lang="zh-CN" data-a="peca-tirar" data-i="${i}" data-k="pt-${x}" ${fim ? 'disabled' : ''}>${q.tk[x]}</button>`).join('');
    c = `<h2 tabindex="-1" data-k="qz-p">Ponha em ordem</h2><p>${esc(q.fr.pt)}</p><div class="linha-frase ${fim ? (qz.resp ? 'certa' : 'errada') : ''}" lang="zh-CN">${q.antes ? `<span>${q.antes}</span>` : ''}${linha || '<span class="vazio">&nbsp;</span>'}${q.depois ? `<span>${q.depois}</span>` : ''}</div>
      ${fim ? '' : `<div class="bts">${q.banco.map(x => `<button class="bt peca" lang="zh-CN" data-a="peca-por" data-i="${x}" data-k="pb-${x}" ${q.linha.includes(x) ? 'disabled' : ''}>${q.tk[x]}</button>`).join('')}</div><div><button class="bt forte" data-a="ordem-ver" data-k="ov" ${q.linha.length < q.tk.length ? 'disabled' : ''}>Conferir</button></div>`}`;
  } else {
    c = `<h2 tabindex="-1" data-k="qz-p">${mix(q.p)}</h2>${q.som ? `<div><button class="bt" data-a="ouvir" data-t="${esc(q.som)}" data-k="qz-ouvir">Ouvir de novo</button></div>` : ''}${q.mostra ? `<p class="mostra" ${temZh(q.mostra) ? 'lang="zh-CN"' : 'lang="zh-Latn"'}>${esc(q.mostra)}</p>${q.dica ? `<p class="fraco">${esc(q.dica)}</p>` : ''}` : ''}
      ${q.fala ? `<p class="mostra m" lang="zh-CN">${esc(q.fala)}</p>` : ''}${q.lacuna ? `<p class="mostra m" lang="zh-CN">${esc(q.antes)}<span class="lacuna ${fim ? 'cheia' : ''}">${fim ? esc(q.certa) : '<span class="sr">lacuna</span>'}</span>${esc(q.depois)}</p>` : ''}
      <div class="opcoes ${q.op.length === 4 ? 'q4' : ''}">${q.op.map((o, i) => `<button class="bt op ${temZh(o) ? 'zh-m' : q.op.some(x => /[āǎēěīǐōǒūǔǖǘǚǜ]/.test(x)) || q.op.includes('liù') || q.op.includes('bú') ? 'py' : ''} ${fim ? (o === q.certa ? 'certa' : o === qz.dada ? 'errada' : '') : ''}" ${temZh(o) ? 'lang="zh-CN"' : ''} data-a="quiz-resp" data-tecla="${i + 1}" data-i="${i}" data-k="qo-${i}" ${fim ? 'disabled' : ''}>${esc(o)}</button>`).join('')}</div>`;
  }
  el.innerHTML = `${cabeca}${c}<div role="status" class="retorno">${fim ? `<p><b>${qz.resp ? '✓ Certo.' : q.t === 'ligar' ? '✗ Teve par trocado. Veja os pares certos acima.' : q.t === 'ordem' ? '✗ A ordem certa é esta:' : `✗ A resposta é ${mix(q.certa)}.`}</b></p>${correcao(q)}` : ''}</div>${fim ? `<div><button class="bt forte" data-a="quiz-prox" data-k="qz-prox">${qz.i === qz.itens.length - 1 ? 'Ver resultado' : 'Próxima'}</button></div>` : ''}`;
}
function responder(ok, dada) { qz.resp = ok; qz.dada = dada; if (ok) qz.ok++; else qz.erradas.push(qz.itens[qz.i]); pintarQuiz(); focar('qz-prox'); }

const ACOES_HSK1 = {
  'tom-silaba'(b) { tomAtual = b.dataset.v; const y = scrollY; render(); scrollTo(0, y); },
  'jogo-novo'() { jogo = {n: 0, ok: 0, trocas: [], r: null}; novaRodada(); pintarJogo(); dizer(jogo.r.zh); focar(voz ? 'jogo-ouvir' : 'jr-1'); },
  'jogo-resp'(b) { if (jogo.resp) return; jogo.resp = +b.dataset.v; if (jogo.resp === jogo.r.tom) jogo.ok++; else if (!jogo.trocas.some(x => x.zh === jogo.r.zh)) jogo.trocas.push(jogo.r); pintarJogo(); focar('jogo-prox'); },
  'jogo-prox'() { if (jogo.n >= RODADAS) { jogo.fim = true; pintarJogo(); focar('jogo-fim'); return; } novaRodada(); pintarJogo(); dizer(jogo.r.zh); focar(voz ? 'jogo-ouvir' : 'jr-1'); },
  'esc-ir'(b) { esc_.i = +b.dataset.i; esc_.tracos = []; comFoco(pintarEscrita); },
  'esc-modelo'() { esc_.modelo = !esc_.modelo; comFoco(pintarEscrita); },
  'esc-voltar'() { esc_.tracos.pop(); desenhar($('#escrita canvas')); },
  'esc-limpar'() { esc_.tracos = []; desenhar($('#escrita canvas')); },
  'esc-prox'() {
    const l = POR_ID.get(sala.id), cs = caracteres(l), c = cs[esc_.i];
    if (!esc_.tracos.length) { recado('Trace o caractere antes de marcar como pronto.'); return; }
    const g = licW(l.id); if (!g.escrita.includes(c)) { g.escrita.push(c); salvar(); }
    esc_.tracos = []; esc_.modelo = true;
    if (esc_.i < cs.length - 1) esc_.i++; else recado('Você chegou ao último caractere da lição.');
    comFoco(pintarEscrita);
  },
  'quiz-novo'() { iniciarQuiz(montarQuiz(POR_ID.get(sala.id)), true); },
  'quiz-erradas'() { iniciarQuiz(embaralhar(qz.erradas).map(q => q.t === 'ligar' ? {t: 'ligar', ps: q.ps, dir: embaralhar(q.ps)} : q.t === 'ordem' ? {...q, linha: [], banco: embaralhar(q.banco)} : {...q, op: q.op.every(o => NOME_TOM.includes(o)) ? q.op : embaralhar(q.op)}), false); },
  'quiz-resp'(b) { const q = qz.itens[qz.i], o = q.op[+b.dataset.i]; if (qz.resp === null) responder(o === q.certa, o); },
  'quiz-prox'() {
    qz.i++; qz.resp = null;
    if (qz.i >= qz.itens.length && qz.completo) { const g = licW(qz.id), a = g.quiz; g.quiz = {melhor: Math.max(a?.melhor || 0, qz.ok), total: qz.itens.length, vezes: (a?.vezes || 0) + 1, ultimo: diaLocal()}; salvar(); }
    pintarQuiz(); focar('qz-p'); tocarQuestao();
  },
  ligar(b) {
    const q = qz.itens[qz.i], {l, zh} = b.dataset; q.aviso = ''; q.feitos ??= [];
    if (!q.sel || q.sel.lado === l) { q.sel = q.sel?.zh === zh && q.sel.lado === l ? null : {lado: l, zh}; if (l === 'zh' && q.sel) dizer(zh); comFoco(pintarQuiz); return; }
    if (q.sel.zh === zh) q.feitos.push(zh); else { q.erro = true; q.aviso = '✗ Este par não combina. Tente outro.'; }
    q.sel = null;
    if (q.feitos.length === q.ps.length) responder(!q.erro); else { comFoco(pintarQuiz); if (document.activeElement === document.body) $('.ligar button:not([disabled])')?.focus({preventScroll: true}); }
  },
  'peca-por'(b) { const q = qz.itens[qz.i]; q.linha.push(+b.dataset.i); dizer(q.tk[+b.dataset.i]); pintarQuiz(); (q.linha.length === q.tk.length ? $('[data-k=ov]') : $('[data-a=peca-por]:not([disabled])'))?.focus({preventScroll: true}); },
  'peca-tirar'(b) { const q = qz.itens[qz.i], [x] = q.linha.splice(+b.dataset.i, 1); pintarQuiz(); focar(`pb-${x}`); },
  'ordem-ver'() { const q = qz.itens[qz.i]; const f = q.linha.map(x => q.tk[x]).join(''); responder(f === q.tk.join('') || !!q.aceita?.includes(f)); },
};
document.addEventListener('keydown', e => { // teclas 1 a 4 respondem
  if (!/^[1-4]$/.test(e.key) || e.ctrlKey || e.altKey || e.metaKey || e.target.matches?.('input,textarea,select') || $('dialog[open]')) return;
  $(`[data-tecla="${e.key}"]:not([disabled])`)?.click();
});
