/* ================= ligação com o Life Hub: só envia um resumo, e só depois de colar o código ================= */
const LH = {url: 'https://oqmxvlwbqwkersgylgtq.supabase.co/rest/v1/rpc/enviar_resumo_estudo', chave: 'sb_publishable_e7ZIG_v5R71gTsQpeSdhtg_0xrP9V-f', espera: 3000};
const CHAVE_LIG = 'estudo-chines-ligacao';   // fora do progresso: o código não vai no backup
let lig = null, ligT = null, ligVez = 0, enviando = null, ligFalha = null, ligFalhas = 0;   // lig: {codigo, em, ultimo, motivo}
function lerLig() { try { const x = JSON.parse(localStorage.getItem(CHAVE_LIG)); lig = obj(x) && typeof x.codigo === 'string' ? x : null; } catch { lig = null; } }
function gravarLig() { try { lig ? localStorage.setItem(CHAVE_LIG, JSON.stringify(lig)) : localStorage.removeItem(CHAVE_LIG); return true; } catch { return false; } }

function resumo() {
  const px = proximo(), hj = diaLocal(), b = baralho(), passo = px.tipo === 'passo';
  const l = px.l || (px.tipo === 'fim' ? LICOES.find(x => x.nivel === px.nivel && x.ultima) : null), doc = passo ? PASSOS[px.passo - 1].pdf : null;
  const revisoes = {};
  for (const c of Object.values(S.cartoes)) revisoes[c.prox] = (revisoes[c.prox] || 0) + 1;
  const links = passo ? (doc === 'caderno' ? ['caderno', 'livro'] : ['livro', 'caderno']).flatMap(t => [material(l, t), material(l, t, 'Audio')]) : px.tipo === 'prova' ? [pastaProvas(px.nivel)] : [];
  return {
    versao: 1, dia: hj,
    proximo: {
      tipo: px.tipo,
      licao: l ? {id: l.id, nivel: l.nivel, numero: l.n, titulo: l.titulo, pinyin: l.pinyin || null, traducao: l.traducao || null} : null,
      passo: passo ? {numero: px.passo, total: 6, nome: PASSOS[px.passo - 1].nome, descricao: D.passosDaLicao[px.passo - 1], feitos: [...lic(l.id).passos]} : null,
      prova: px.tipo === 'prova' ? {nivel: px.nivel, numero: px.numero} : null,
    },
    usar: {
      livro: doc ? {tipo: doc, arquivo: l[doc].arquivo, paginaPdf: l[doc].paginaPdf, paginaImpressa: doc === 'livro' ? l.livro.pagina : null} : null,
      links: links.filter(Boolean).map(m => ({nome: m.nome, url: m.url})),
    },
    palavras: passo ? (l.vocabulario || []).map(v => ({zh: v.zh, pinyin: v.pinyin, pt: v.pt})) : [],
    flashcards: {revisoes: Object.fromEntries(Object.entries(revisoes).sort()), novasPorDia: S.config.novasPorDia, novasHoje: b.novas.length, novasEsperando: b.esperando},
    habito: {minutos: D.habitoDiario.minutos, itens: D.habitoDiario.itens.map((nome, i) => ({nome, feito: !!diaR().habito[i]}))},
    feitoHoje: diaR().passos.filter(x => POR_ID.has(x.licao)).slice(-30).map(x => ({licao: POR_ID.get(x.licao).titulo, passo: x.passo, nome: PASSOS[x.passo - 1].nome})),
    imersao: Object.entries(S.hub).filter(([k, x]) => x.sit === 'vendo' && HUB.has(k)).slice(0, 20).map(([k, x]) => ({titulo: HUB.get(k).tituloChines || HUB.get(k).titulo, tipo: HUB.get(k).tipo, minutos: x.min || 0})),
    progresso: {
      inicio: S.inicio, diasComEstudo: Object.keys(S.dias).length,
      niveis: D.niveis.map(n => ({nivel: n.nivel, feitas: n.licoes.filter(x => pronta(x.id)).length, total: n.licoes.length})),
      palavrasDominadas: PALAVRAS.filter(v => S.cartoes[v.zh]?.cx >= CX_DOMINA).length, palavrasTotal: PALAVRAS.length,
    },
  };
}

// devolve null se deu certo, ou o motivo: rede, semfuncao, servidor, codigo_invalido, resumo_invalido, grande_demais
async function postar(codigo, r) {
  let resp;
  try {
    resp = await fetch(LH.url, {method: 'POST', headers: {'Content-Type': 'application/json', apikey: LH.chave}, body: JSON.stringify({p_codigo: codigo, p_resumo: {...r, enviadoEm: new Date().toISOString()}}), keepalive: true, credentials: 'omit', signal: AbortSignal.timeout(20000)});
  } catch { return 'rede'; }
  if (resp.status === 404) return 'semfuncao';
  try { const j = await resp.json(); return resp.ok && j.ok === true ? null : resp.ok && typeof j.motivo === 'string' ? j.motivo : 'servidor'; } catch { return 'servidor'; }
}
const MOTIVOS = {
  rede: 'Não consegui falar com o Life Hub. Confira a internet.',
  semfuncao: 'O Life Hub ainda não está pronto para receber. Termine a parte dele e tente de novo.',
  servidor: 'O Life Hub respondeu com um erro. Tente de novo mais tarde.',
  codigo_invalido: 'O Life Hub não aceitou o código. Gere outro lá e cole aqui.',
  resumo_invalido: 'O Life Hub não aceitou o formato do resumo.',
  grande_demais: 'O resumo ficou grande demais para o Life Hub.',
};
const motivo = m => MOTIVOS[m] || MOTIVOS.servidor;

function agendarEnvio(ms = LH.espera) { // junta várias mudanças em um envio só
  if (!lig || lig.motivo === 'codigo_invalido' || !podeSalvar) return;
  const vez = Date.now() + ms;
  if (ligT && ligVez <= vez) return;
  clearTimeout(ligT); ligVez = vez; ligT = setTimeout(enviar, ms);
}
async function enviar(forcar) {
  clearTimeout(ligT); ligT = null;
  if (!lig || lig.motivo === 'codigo_invalido' || !podeSalvar) return;
  if (enviando) { await enviando; agendarEnvio(); return; }
  const r = resumo(), marca = JSON.stringify(r), codigo = lig.codigo;
  if (forcar !== true && marca === lig.ultimo && !ligFalha) return;
  enviando = postar(codigo, r); pintarLig();
  const m = await enviando; enviando = null;
  if (!lig || lig.codigo !== codigo) { pintarLig(); return; }   // desligou ou trocou o código no meio
  ligFalha = m;
  if (!m) { ligFalhas = 0; lig = {codigo, em: new Date().toISOString(), ultimo: marca}; gravarLig(); }
  else if (m === 'codigo_invalido') { lig.motivo = m; gravarLig(); recado('A ligação com o Life Hub parou: o código não vale mais. Cole um código novo em Ajustes.'); }
  else if (m === 'resumo_invalido' || m === 'grande_demais') { ligFalha = null; lig.ultimo = marca; lig.motivo = m; gravarLig(); }   // só tenta de novo quando algo mudar
  else agendarEnvio(Math.min(15, 2 ** ligFalhas++) * 60000);
  pintarLig();
}
async function ligar(codigo) {
  codigo = codigo.replace(/\s+/g, '');
  const diz = t => { const e = $('#lig-erro'); if (e) e.textContent = t; };
  if (!/^[\x21-\x7e]{8,500}$/.test(codigo)) { diz('Cole o código inteiro, como o Life Hub mostrou.'); return; }
  if (!podeSalvar) { diz('Resolva primeiro o problema do progresso salvo.'); return; }
  const b = $('#lig [type=submit]'); if (b.disabled) return;
  b.disabled = true; diz('Ligando…');
  const r = resumo(), m = await postar(codigo, r);
  b.disabled = false;
  if (m) { diz(motivo(m)); return; }
  clearTimeout(ligT); ligT = null; ligFalha = null; ligFalhas = 0;
  lig = {codigo, em: new Date().toISOString(), ultimo: JSON.stringify(r)};
  const salvo = gravarLig();
  pintarLig(); $('#lig h3')?.focus();
  recado(salvo ? 'Ligado ao Life Hub. O resumo já foi enviado.' : 'O resumo foi enviado, mas este navegador não guardou o código. Será preciso colar de novo.');
  agendarEnvio();
}
async function desligar() {
  if (!await confirmar('Desligar do Life Hub?', 'Esta página para de enviar. O último resumo continua no Life Hub até você desligar por lá também. Para ligar de novo, será preciso gerar outro código.', 'Desligar')) return;
  clearTimeout(ligT); ligT = null; lig = null; ligFalha = null; gravarLig(); pintarLig(); $('#lig h3')?.focus();
}
function quandoLig(iso) {
  const d = new Date(iso), hora = d.toLocaleTimeString('pt-BR', {hour: '2-digit', minute: '2-digit'}), dia = diaLocal(d);
  return dia === diaLocal() ? `hoje, ${hora}` : dia === somarDias(diaLocal(), -1) ? `ontem, ${hora}` : `${dataBr(dia)}, ${hora}`;
}
function pintarLig() {
  const e = $('#lig'); if (!e) return;
  const ativa = lig && lig.motivo !== 'codigo_invalido';
  if (!ativa && $('#lig-cod', e)?.value) return;   // não apaga o que está sendo digitado
  const prob = ligFalha || lig?.motivo;
  comFoco(() => { e.innerHTML = `<h3 tabindex="-1">Life Hub</h3>` + (ativa
    ? `<p>${enviando ? 'Enviando…' : `<span class="ok-lig">✓ Ligado.</span> Último envio: ${quandoLig(lig.em)}.`}</p>${prob && !enviando ? `<p class="erro-lig">${esc(motivo(prob))}${ligFalha ? ' Vou tentar de novo sozinho.' : ''}</p>` : ''}
      <p class="fraco">O resumo vai sozinho quando você estuda. Suas anotações, frases e respostas não são enviadas.</p>
      <div class="bts"><button class="bt" data-a="lig-enviar" data-k="lig-enviar">Enviar agora</button><button class="bt leve" data-a="lig-desligar" data-k="lig-desligar">Desligar</button></div>`
    : `${lig ? `<p class="erro-lig">${esc(motivo('codigo_invalido'))}</p>` : ''}<p class="fraco">Mostra no Life Hub o que estudar no dia. Gere o código lá, em Configurações, na parte do estudo de mandarim. Suas anotações, frases e respostas não são enviadas.</p>
      <form data-form="ligar"><label class="campo">Código de ligação<input type="text" id="lig-cod" data-k="lig-cod" autocomplete="off" autocapitalize="off" spellcheck="false" aria-describedby="lig-erro"></label><p id="lig-erro" class="erro-lig" role="status"></p>
      <div class="bts"><button class="bt" type="submit">Ligar</button></div></form>`); });
}
Object.assign(ACOES_HSK1, {
  'lig-enviar': async () => { await enviar(true); if (lig && !ligFalha && !lig.motivo) recado('Resumo enviado ao Life Hub.'); },
  'lig-desligar': desligar,
});
const enviarJa = () => { if (ligT) enviar(); };
addEventListener('online', () => { ligFalhas = 0; agendarEnvio(500); });
document.addEventListener('visibilitychange', () => { if (document.hidden) enviarJa(); });
addEventListener('pagehide', enviarJa);
addEventListener('storage', e => { if (e.key === CHAVE_LIG) { lerLig(); ligFalha = null; pintarLig(); } });
