/* ================= sequência e taxa: só contas, sem tela e sem dados salvos =================
   estudados: Set de datas 'AAAA-MM-DD'; pausas: {data: {...}}; hoje: data */
const diaMais = (dia, n) => { const [a, m, d] = dia.split('-').map(Number); return new Date(Date.UTC(a, m - 1, d + n)).toISOString().slice(0, 10); };
const primeiroDia = estudados => [...estudados].reduce((a, b) => b < a ? b : a, '9999-12-31');
// estudado, pausa, nao (passou sem estudo) ou null (hoje em aberto, futuro ou antes de começar)
function situacaoDoDia(dia, estudados, pausas, hoje) {
  if (estudados.has(dia)) return 'estudado';
  if (pausas[dia]) return 'pausa';
  return dia >= hoje || dia < primeiroDia(estudados) ? null : 'nao';
}
// de hoje para trás: estudo soma, pausa sem estudo é pulada, dia sem estudo encerra; hoje em aberto não encerra
function calcularSequencia(estudados, pausas, hoje) {
  const ini = primeiroDia(estudados);
  let n = 0;
  for (let d = hoje; d >= ini; d = diaMais(d, -1)) {
    const s = situacaoDoDia(d, estudados, pausas, hoje);
    if (s === 'estudado') n++; else if (s === 'nao') break;
  }
  return n;
}
// do primeiro dia estudado até hoje; pausas sem estudo e hoje em aberto ficam fora da conta
function calcularTaxa(estudados, pausas, hoje) {
  const r = {estudados: 0, total: 0, pausas: 0, pct: null};
  for (let d = primeiroDia(estudados); d <= hoje; d = diaMais(d, 1)) {
    const s = situacaoDoDia(d, estudados, pausas, hoje);
    if (s === 'estudado') { r.estudados++; r.total++; } else if (s === 'nao') r.total++; else if (s) r.pausas++;
  }
  if (r.total) r.pct = Math.round(r.estudados / r.total * 100);
  return r;
}
