/* ================= dias de pausa: telas ================= */
/*SEQUENCIA*/
const DESENHOS = { // pixel art 9 x 9, na cor do texto
  estudado: ['........#', '.......##', '......##.', '#....##..', '##..##...', '.####....', '..##.....', '.........', '.........'],
  pausa: ['.........', '.##...##.', '.##...##.', '.##...##.', '.##...##.', '.##...##.', '.##...##.', '.##...##.', '.........'],
  nao: ['.........', '.........', '.........', '...###...', '...###...', '...###...', '.........', '.........', '.........'],
};
const desenho = s => `<svg class="px" viewBox="0 0 9 9" aria-hidden="true" shape-rendering="crispEdges"><path fill="currentColor" d="${DESENHOS[s].flatMap((l, y) => [...l].map((c, x) => c === '#' ? `M${x} ${y}h1v1h-1z` : '')).join('')}"/></svg>`;
const NOME_DIA = {estudado: 'Estudado', pausa: 'Dia de pausa', nao: 'Não estudado'};
const diasEstudados = () => new Set(Object.keys(S.dias).filter(k => { const d = S.dias[k]; return d.passos.length || d.habito.some(Boolean) || d.prova; }));
const porExtenso = (dia, o = {day: 'numeric', month: 'long'}) => { const [a, m, d] = dia.split('-').map(Number); return new Date(a, m - 1, d).toLocaleDateString('pt-BR', o); };

function marcarPausa(dia) { if (S.pausas[dia]) delete S.pausas[dia]; else S.pausas[dia] = {tipo: 'pausa'}; salvar(); repintarPausas(); }
function repintarPausas() { if (['hoje', 'progresso'].includes(rota().tela)) render(); pintarPausas(); }
const botaoPausa = (dia, pre) => `<div><button class="bt" data-a="pausa" data-dia="${dia || ''}" data-k="${pre}" ${dia ? `aria-pressed="${!!S.pausas[dia]}" aria-label="Dia de pausa, ${porExtenso(dia)}"` : 'disabled'}>${desenho('pausa')}Dia de pausa</button></div>`;

function blocoSequencia() {
  const hj = diaLocal(), e = diasEstudados(), n = calcularSequencia(e, S.pausas, hj), estudou = e.has(hj), p = S.pausas[hj];
  const txt = p && !estudou ? `Hoje é dia de pausa.${n ? ` Sua sequência continua em ${n}.` : ''}`
    : estudou ? 'O dia de hoje já está contado.'
    : n ? `Se você estudar hoje, ela passa para ${n + 1}.` : 'Sua próxima sequência começa quando você estudar.';
  return `<section class="seq"><h2>Sequência</h2>${n ? `<p class="numero"><b>${n}</b> ${n === 1 ? 'dia' : 'dias'}</p>` : ''}<p>${txt}</p>${botaoPausa(hj, 'ph')}</section>`;
}

/* calendário do mês: em Ajustes cada dia é um botão; em Progresso é só leitura */
const cal = {ajustes: null, historico: null, dia: null};
function calendario(qual) {
  const hj = diaLocal(), mes = cal[qual] ||= hj.slice(0, 7), e = diasEstudados(), [a, m] = mes.split('-').map(Number);
  const vazios = new Date(a, m - 1, 1).getDay(), total = new Date(a, m, 0).getDate(), editar = qual === 'ajustes';
  const nav = (n, s, t) => `<button class="bt mini" data-a="cal-mes" data-cal="${qual}" data-v="${n}" data-k="cal-${qual}-${n}" aria-label="${t}">${s}</button>`;
  return `<div class="cal"><div class="cal-topo">${nav(-1, '‹', 'Mês anterior')}<b aria-live="polite">${porExtenso(`${mes}-01`, {month: 'long', year: 'numeric'})}</b>${nav(1, '›', 'Próximo mês')}</div>
    <ul class="semana" aria-hidden="true">${['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'].map(x => `<li>${x}</li>`).join('')}</ul>
    <ul class="mes">${Array.from({length: total}, (_, i) => {
      const dia = `${mes}-${String(i + 1).padStart(2, '0')}`, s = situacaoDoDia(dia, e, S.pausas, hj), p = S.pausas[dia];
      const nome = [porExtenso(dia), dia === hj ? 'hoje' : '', s ? NOME_DIA[s] : '', p && s === 'estudado' ? 'dia de pausa' : ''].filter(Boolean).join(', ');
      const dentro = `<span aria-hidden="true">${i + 1}</span>${s ? desenho(s) : ''}${editar && p && s === 'estudado' ? '<i class="tem"></i>' : ''}`, cls = `dia ${s || ''} ${dia === hj ? 'hj' : ''}`;
      return `<li${i ? '' : ` style="grid-column:${vazios + 1}"`}>${editar ? `<button class="${cls}" data-a="cal-dia" data-dia="${dia}" data-k="cd-${dia}" aria-pressed="${cal.dia === dia}" aria-label="${esc(nome)}" title="${esc(nome)}">${dentro}</button>` : `<span class="${cls}" title="${esc(nome)}">${dentro}<span class="sr">${esc(nome)}</span></span>`}</li>`;
    }).join('')}</ul></div>`;
}
const legendaCal = () => `<ul class="legenda peq cal-leg" aria-hidden="true">${Object.entries(NOME_DIA).map(([s, n]) => `<li><span class="dia ${s}">${desenho(s)}</span>${n}</li>`).join('')}</ul>`;
function pintarPausas() {
  const e = $('#pausas'); if (!e) return;
  comFoco(() => { e.innerHTML = `<h3>Dias de pausa</h3>${calendario('ajustes')}${botaoPausa(cal.dia, 'pa')}`; });
}
function blocoHistorico() {
  const hj = diaLocal(), e = diasEstudados(), n = calcularSequencia(e, S.pausas, hj), t = calcularTaxa(e, S.pausas, hj);
  const mes = cal.historico ||= hj.slice(0, 7);
  return `<section class="bloco"><h2>Sequência e histórico</h2>
    <p>${n ? `Sua sequência está em <b>${plural(n, 'dia', 'dias')}</b>.` : 'Sua próxima sequência começa quando você estudar.'}${t.total ? ` Você estudou em <b>${t.estudados} de ${plural(t.total, 'dia', 'dias')}</b>, ou ${t.pct}%.` : ''}</p>
    <p class="fraco">${t.total ? `A conta começa no seu primeiro dia de estudo.${t.pausas ? ` ${t.pausas === 1 ? '1 dia de pausa sem estudo ficou' : `${t.pausas} dias de pausa sem estudo ficaram`} de fora.` : ''}` : 'O histórico aparece aqui quando você concluir um passo, o hábito ou uma prova.'}</p>
    ${calendario('historico')}${legendaCal()}
    <div><button class="bt" data-a="ver-pausas">Marcar dias de pausa</button></div></section>`;
}
Object.assign(ACOES_HSK1, {
  pausa: b => marcarPausa(b.dataset.dia),
  'cal-mes'(b) {
    const q = b.dataset.cal, [a, m] = cal[q].split('-').map(Number); cal[q] = diaLocal(new Date(a, m - 1 + +b.dataset.v, 1)).slice(0, 7);
    if (q === 'ajustes') { cal.dia = cal[q] === diaLocal().slice(0, 7) ? diaLocal() : null; pintarPausas(); } else render();
  },
  'cal-dia'(b) { cal.dia = b.dataset.dia; pintarPausas(); },
  'ver-pausas'() { abrirAjustes(); $('#pausas').scrollIntoView({block: 'start'}); focar('cal-ajustes--1'); },
});
