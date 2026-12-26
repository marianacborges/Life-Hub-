/* ================= flashcards do HSK 1 ================= */
const INTERVALOS = [0, 1, 3, 7, 14, 30];   // dias por caixa; a caixa 0 volta hoje
const PALAVRAS = LICOES.filter(l => l.vocabulario).flatMap(l => l.vocabulario.map(v => ({...v, licao: l.id})));
const PALAVRA = new Map(PALAVRAS.map(v => [v.zh, v]));
const somarDias = (dia, n) => { const [a, m, d] = dia.split('-').map(Number); return diaLocal(new Date(a, m - 1, d + n)); };
// começou a lição quem concluiu um passo ou fez alguma atividade dela
const iniciada = id => { const l = S.licoes[id]; return !!l && (l.estudada || l.passos.length > 0 || l.sei.length > 0 || l.escrita.length > 0 || !!l.quiz); };
const jaSei = v => lic(v.licao).sei.includes(v.zh);
function baralho() {
  const hj = diaLocal(), rev = [], novas = [];
  for (const v of PALAVRAS) {
    const c = S.cartoes[v.zh];
    if (c) { if (c.prox <= hj) rev.push(v.zh); } else if (iniciada(v.licao) && !jaSei(v)) novas.push(v.zh);
  }
  rev.sort((a, b) => S.cartoes[a].prox < S.cartoes[b].prox ? -1 : S.cartoes[a].prox > S.cartoes[b].prox ? 1 : 0);
  const feitasHoje = Object.values(S.cartoes).filter(c => c.ini === hj).length;
  return {rev, novas: novas.slice(0, Math.max(0, S.config.novasPorDia - feitasHoje)), esperando: novas.length};
}
let fc = null;   // {dia, fila, virado, ant, feitas}
function abrirFc() { const b = baralho(); fc = {dia: diaLocal(), fila: [...b.rev, ...b.novas], virado: false, ant: null, feitas: 0}; }
const resumoFc = b => [b.rev.length ? `${b.rev.length} para revisar` : '', b.novas.length ? plural(b.novas.length, 'nova', 'novas') : ''].filter(Boolean).join(' e ');

function telaFlashcards() {
  if (!fc || fc.dia !== diaLocal()) abrirFc();
  const caixas = [0, 0, 0, 0, 0, 0]; for (const c of Object.values(S.cartoes)) caixas[c.cx]++;
  const sabidas = PALAVRAS.filter(v => jaSei(v) && !S.cartoes[v.zh]).length;
  return `<div class="pagina fcs"><h1 tabindex="-1">Flashcards</h1><section id="fc" aria-label="Cartão"></section>
  <section class="bloco"><h2>Suas caixas</h2><p class="fraco">Cada acerto leva a palavra para a caixa seguinte. Um erro traz de volta para hoje.</p>
    <ol class="caixas">${caixas.map((n, i) => `<li><b>${n}</b><span>${i ? plural(INTERVALOS[i], 'dia', 'dias') : 'hoje'}</span></li>`).join('')}</ol>
    ${sabidas ? `<p class="fraco">${plural(sabidas, 'palavra marcada como "já sei" fica', 'palavras marcadas como "já sei" ficam')} fora. Para incluir, desmarque no passo 1 da lição.</p>` : ''}</section>
  <section class="bloco"><h2>Opções</h2><div class="bts"><button class="bt" data-a="fc-inverter" data-k="fc-inv" aria-pressed="${S.config.inverter}">Começar pelo português</button></div>
    <label class="campo" style="max-width:16rem">Palavras novas por dia<input type="number" min="0" max="165" value="${S.config.novasPorDia}" data-c="novas" data-k="novas"></label></section>
  <section class="bloco"><h2>Flashcards dos outros níveis</h2><p class="fraco">Do HSK 2 em diante, os cartões ficam em sites externos.</p>
    ${D.niveis.filter(n => n.nivel > 1).map(n => `<details class="mais" ${POR_ID.get(S.atual).nivel === n.nivel ? 'open' : ''}><summary>HSK ${n.nivel}</summary><ul>${n.flashcards.map(f => `<li>${linkMat(f, esc(f.nome), '')}</li>`).join('')}</ul></details>`).join('')}</section></div>`;
}
function pintarFc() {
  const el = $('#fc'); if (!el) return;
  const zh = fc.fila[0];
  if (!zh) {
    const b = baralho(), alguma = Object.keys(S.cartoes).length > 0, prox = Object.values(S.cartoes).map(c => c.prox).sort()[0];
    el.innerHTML = `<div class="cartao vazio"><h2 tabindex="-1" data-k="fc-fim">${alguma ? 'Por hoje é só' : b.esperando ? 'Nenhuma palavra nova hoje' : 'Os cartões começam com as lições'}</h2>
      <p>${alguma ? `Nada mais para revisar.${prox ? ` A próxima revisão é ${prox === somarDias(diaLocal(), 1) ? 'amanhã' : `em ${prox.split('-').reverse().join('/')}`}.` : ''}` : b.esperando ? 'O limite de palavras novas está em 0. Aumente em Opções.' : 'Conclua o passo 1 de uma lição do HSK 1 e as palavras dela aparecem aqui.'}</p>
      ${alguma && b.esperando ? `<p class="fraco">${plural(b.esperando, 'palavra nova espera', 'palavras novas esperam')} pelos próximos dias.</p>` : ''}
      <div class="bts"><a class="bt forte" href="#/hoje">Ir para Hoje</a>${fc.ant ? '<button class="bt" data-a="fc-voltar" data-k="fc-voltar">Desfazer a última</button>' : ''}</div></div>`;
    return;
  }
  const v = PALAVRA.get(zh), inv = S.config.inverter, c = S.cartoes[zh], l = POR_ID.get(v.licao);
  const chines = grade(v.zh), pt = `<p class="fc-pt">${esc(v.pt)}</p>`;
  el.innerHTML = `<div class="cartao"><p class="fraco">${plural(fc.fila.length, 'cartão restante', 'cartões restantes')}. ${c ? 'Revisão' : 'Palavra nova'} da lição ${l.n}.</p>
    <div class="frente" ${fc.virado ? '' : 'data-a="fc-virar"'}>${inv ? pt : chines}</div>
    ${fc.virado ? `<div class="verso" tabindex="-1" data-k="fc-verso">${inv ? chines : ''}<p class="fc-py" lang="zh-Latn">${esc(v.pinyin)}</p>${inv ? '' : pt}</div>` : ''}
    <div class="bts">${fc.virado ? `<button class="bt errado" data-a="fc-resp" data-v="0" data-tecla="1" data-k="fc-0">Errei</button><button class="bt forte" data-a="fc-resp" data-v="1" data-tecla="2" data-k="fc-1">Acertei</button>` : '<button class="bt forte" data-a="fc-virar" data-k="fc-virar">Mostrar resposta</button>'}
      ${fc.virado || !inv ? ouvir(v.zh, 'fc') : ''}${fc.ant ? '<button class="bt leve" data-a="fc-voltar" data-k="fc-voltar">Desfazer a última</button>' : ''}</div>
    <p class="fraco peq so-teclado">${fc.virado ? 'Teclas: 1 errei, 2 acertei.' : 'Tecla: espaço mostra a resposta.'}</p></div>`;
}
Object.assign(ACOES_HSK1, {
  'fc-virar'() { fc.virado = true; pintarFc(); focar('fc-1'); dizer(fc.fila[0]); },
  'fc-resp'(b) {
    const zh = fc.fila[0], ok = b.dataset.v === '1', c = S.cartoes[zh], hj = diaLocal(), it = D.habitoDiario.itens.findIndex(t => /flashcard/i.test(t));
    fc.ant = {zh, antes: c ? {...c} : null, fila: [...fc.fila], habito: null};
    const cx = ok ? Math.min(5, (c?.cx || 0) + 1) : 0;
    S.cartoes[zh] = {cx, prox: somarDias(hj, INTERVALOS[cx]), ini: c?.ini || hj};
    fc.fila.shift(); if (!ok) fc.fila.splice(Math.min(4, fc.fila.length), 0, zh);
    fc.virado = false;
    if (!fc.fila.length && it >= 0 && !diaR().habito[it]) { fc.ant.habito = it; marcarHabito(it, true); recado('Revisão de flashcards marcada no hábito de hoje.'); }
    salvar(); atualizarCaixas(); pintarFc(); focar(fc.fila.length ? 'fc-virar' : 'fc-fim');
  },
  'fc-voltar'() {
    const a = fc.ant; if (!a) return;
    if (a.antes) S.cartoes[a.zh] = a.antes; else delete S.cartoes[a.zh];
    if (a.habito !== null) { marcarHabito(a.habito, false); fecharRecado(); }
    fc.fila = a.fila; fc.virado = true; fc.ant = null; salvar(); atualizarCaixas(); pintarFc(); focar('fc-1');
  },
  'fc-inverter'(b) { S.config.inverter = !S.config.inverter; salvar(); b.setAttribute('aria-pressed', S.config.inverter); fc.virado = false; pintarFc(); },
});
function marcarHabito(i, v) { const d = diaW(); d.habito[i] = v; d.habito = Array.from(D.habitoDiario.itens, (_, j) => !!d.habito[j]); limparDia(diaLocal()); }
function atualizarCaixas() { const n = [0, 0, 0, 0, 0, 0]; for (const c of Object.values(S.cartoes)) n[c.cx]++; $$('.caixas b').forEach((b, i) => { b.textContent = n[i]; }); }
document.addEventListener('keydown', e => { // espaço vira o cartão quando o foco não está em um controle
  if (e.key !== ' ' || rota().tela !== 'flashcards' || !fc?.fila.length || fc.virado || e.target.closest('button,a,input,summary') || $('dialog[open]')) return;
  e.preventDefault(); ACOES_HSK1['fc-virar']();
});
