/* ================= sincronia: o mesmo progresso em todos os aparelhos, com a conta do Life Hub =================
   O aparelho salva primeiro aqui e depois junta com a conta. A junção compara três versões:
   a última sincronizada (base), a deste aparelho e a da conta. Assim nada feito em um lado some por causa do outro. */
const NUVEM = {url: 'https://oqmxvlwbqwkersgylgtq.supabase.co', espera: 2000, cada: 60000};
const CHAVE_NUVEM = 'estudo-chines-nuvem', CHAVE_MUDOU = 'estudo-chines-mudou', CHAVE_CONTA = 'life-hub:auth';   // a conta é a mesma sessão do Life Hub
const DESTE_APARELHO = ['tempos', 'ultimo'], CONFIG_DAQUI = ['tema', 'avisoVoz', 'semBoasVindas'];

/* ---------- juntar: só contas, sem tela ---------- */
const canon = v => Array.isArray(v) ? `[${v.map(x => canon(x ?? null)).join()}]` : obj(v) ? `{${Object.keys(v).filter(k => v[k] !== undefined).sort().map(k => `${JSON.stringify(k)}:${canon(v[k])}`).join()}}` : JSON.stringify(v) ?? 'null';
const igual = (a, b) => canon(a) === canon(b);
const copia = v => JSON.parse(JSON.stringify(v));
function paraNuvem(s) {
  const d = copia(s); for (const k of DESTE_APARELHO) delete d[k];
  for (const k of CONFIG_DAQUI) delete d.config[k];
  return d;
}
const daNuvem = (d, s) => { const r = {...copia(d), config: {...copia(d.config || {})}}; for (const k of DESTE_APARELHO) r[k] = s[k]; for (const k of CONFIG_DAQUI) if (s.config[k] !== undefined) r.config[k] = s.config[k]; return r; };
const chaveItem = x => obj(x) ? typeof x.id === 'string' ? `id:${x.id}` : x.licao && x.passo ? `${x.licao}|${x.passo}` : canon(x) : canon(x);
function juntarTexto(l, r, loc) { // os dois lados escreveram: fica tudo
  if (typeof l !== 'string' || typeof r !== 'string') return loc ? l : r;
  if (l.includes(r)) return l; if (r.includes(l)) return r;
  return loc ? `${r}\n\n${l}` : `${l}\n\n${r}`;
}
const somar = (b, l, r) => typeof b === 'number' ? Math.max(0, (l || 0) + (r || 0) - b) : Math.max(l || 0, r || 0);
function juntarCartao(l, r) { // vale a revisão mais recente; no mesmo dia, a caixa menor, que volta antes
  const feita = c => somarDias(c.prox, -INTERVALOS[c.cx]), a = feita(l), b = feita(r);
  const c = a > b ? l : b > a ? r : l.cx <= r.cx ? l : r, ini = [l.ini, r.ini].filter(Boolean).sort()[0];
  return ini ? {...c, ini} : c;
}
function juntar(b, l, r, loc, cam = []) { // loc: em empate sem saída, vale o deste aparelho
  if (igual(l, r)) return l;
  const [raiz, , c] = cam, n = cam.length;
  if (raiz === 'dias' && n === 3 && c === 'habito') { const k = Math.max(l?.length || 0, r?.length || 0); return Array.from({length: k}, (_, i) => { const x = !!l?.[i], y = !!r?.[i]; return x === y ? x : !!b?.[i] === x ? y : x; }); }
  if (igual(l, b)) return r;
  if (igual(r, b)) return l;
  if (l === undefined) return r;   // apagado de um lado e mudado do outro: fica
  if (r === undefined) return l;
  if (raiz === 'licoes' && n === 3 && ['notas', 'frases', 'reconto'].includes(c)) return juntarTexto(l, r, loc);
  if ((raiz === 'hub' && n === 3 && c === 'min') || (raiz === 'dias' && n === 3 && c === 'prova')) return somar(b, l, r);
  if (raiz === 'cartoes' && n === 2) return juntarCartao(l, r);
  if (raiz === 'licoes' && n === 3 && c === 'quiz') return {...(loc ? l : r), melhor: Math.max(l.melhor || 0, r.melhor || 0), vezes: somar(b?.vezes, l.vezes, r.vezes)};
  if (obj(l) && obj(r)) {
    const base = obj(b) ? b : raiz === 'licoes' && n === 2 ? licaoNova() : {}, s = {};
    for (const k of new Set([...Object.keys(l), ...Object.keys(r)])) { const v = juntar(base[k], l[k], r[k], loc, [...cam, k]); if (v !== undefined) s[k] = v; }
    return s;
  }
  if (Array.isArray(l) && Array.isArray(r)) {
    const m = v => new Map((Array.isArray(v) ? v : []).map(x => [chaveItem(x), x])), B = m(b), L = m(l), R = m(r), s = [];
    for (const k of new Set(loc ? [...L.keys(), ...R.keys()] : [...R.keys(), ...L.keys()])) { const v = juntar(B.get(k), L.get(k), R.get(k), loc, [...cam, k]); if (v !== undefined) s.push(v); }
    return raiz === 'licoes' && c === 'passos' ? s.sort((x, y) => x - y) : s;
  }
  return loc ? l : r;
}
const tamanho = d => Object.values(d.licoes || {}).reduce((n, l) => n + (l.estudada ? 6 : l.passos?.length || 0), 0) + Object.keys(d.cartoes || {}).length / 100;

/* ---------- conta: a sessão que o Life Hub guarda neste site ---------- */
let nuvem = {}, sincT = null, sincVez = 0, sincronizando = null, deNovo = false, sincFalha = null, sincEm = 0, mexeuEm = 0;
// nuvem: {uid, versao, base, em, desligada, zerar}
function lerNuvem() { try { const x = JSON.parse(localStorage.getItem(CHAVE_NUVEM)); nuvem = obj(x) ? x : {}; } catch { nuvem = {}; } }
function gravarNuvem(p) { nuvem = {...nuvem, ...p}; try { localStorage.setItem(CHAVE_NUVEM, JSON.stringify(nuvem)); } catch {} }
function lerConta() { try { const x = JSON.parse(localStorage.getItem(CHAVE_CONTA)); return obj(x) && x.access_token && x.refresh_token && x.user?.id ? x : null; } catch { return null; } }
class Falha extends Error { constructor(m) { super(m); this.motivo = m; } }
async function pedir(cam, {corpo, token, metodo, extra, viva} = {}) {
  const h = {apikey: LH.chave, ...(corpo ? {'Content-Type': 'application/json'} : {}), ...(token ? {Authorization: `Bearer ${token}`} : {}), ...extra};
  let r, j = null;
  try { r = await fetch(NUVEM.url + cam, {method: metodo || (corpo ? 'POST' : 'GET'), headers: h, body: corpo && JSON.stringify(corpo), credentials: 'omit', cache: 'no-store', keepalive: !!viva, signal: AbortSignal.timeout(30000)}); j = await r.json().catch(() => null); }
  catch { throw new Falha('rede'); }
  return {ok: r.ok, st: r.status, j};
}
const guardarConta = j => { const s = {...j, expires_at: j.expires_at || Math.floor(Date.now() / 1000) + j.expires_in}; localStorage.setItem(CHAVE_CONTA, JSON.stringify(s)); return s; };
async function conta(renovar) { // renova o acesso sem atropelar o Life Hub aberto em outra aba
  const s = lerConta(); if (!s) throw new Falha('entrar');
  if (!renovar && s.expires_at * 1000 > Date.now() + 90000) return s;
  const r = await pedir('/auth/v1/token?grant_type=refresh_token', {corpo: {refresh_token: s.refresh_token}}), agora = lerConta();
  if (!agora) throw new Falha('entrar');
  if (agora.refresh_token !== s.refresh_token) return agora;
  if (r.ok && r.j?.access_token) return guardarConta(r.j);
  throw new Falha(r.st === 400 || r.st === 401 || r.st === 403 ? 'entrar' : 'servidor');
}
async function linhaDaConta(filtro, op = {}) {
  let s = await conta();
  if (s.user.id !== nuvem.uid) throw new Falha('conta');
  for (let v = 0; ; v++) {
    const r = await pedir(`/rest/v1/estudo_progresso${filtro}`, {...op, token: s.access_token});
    if (r.st === 401 && !v) { s = await conta(true); if (s.user.id !== nuvem.uid) throw new Falha('conta'); continue; }
    if (r.ok || r.st === 409) return r;
    throw new Falha(r.st === 401 ? 'entrar' : 'servidor');
  }
}

/* ---------- sincronizar ---------- */
const sincLigada = () => WEB && !nuvem.desligada && !!lerConta() && (!nuvem.uid || nuvem.uid === lerConta().user.id);
const mudouEm = () => { try { return +localStorage.getItem(CHAVE_MUDOU) || 0; } catch { return 0; } };
function mudou() { // chamada a cada salvamento
  try { localStorage.setItem(CHAVE_MUDOU, Date.now()); } catch {}
  agendarSinc();
}
function agendarSinc(ms = NUVEM.espera) {
  if (!sincLigada() || !podeSalvar || sincFalha === 'entrar') return;
  const vez = Date.now() + ms; if (sincT && sincVez <= vez) return;
  clearTimeout(sincT); sincVez = vez; sincT = setTimeout(sincronizar, ms);
}
function ocupada() { // não troca a tela no meio de uma digitação, de um quiz ou de um "Desfazer"
  if (document.hidden) return false;
  const a = document.activeElement, digita = a?.matches?.('textarea,input:not([type=checkbox],[type=radio],[type=button],[type=file])'), parado = Date.now() - mexeuEm;
  return !!recadoFn || !!$('dialog[open]:not(#ajustes)') || (digita && parado < 60000) || !!(digita && a.closest('form') && a.value) || (qz && qz.i > 0 && qz.i < qz.itens.length && parado < 300000) || (parado < 8000 && rota().tela === 'flashcards') || !!esc_?.tracos?.length;
}
function aplicar(d) { // d: progresso já junto, no formato da conta
  const novo = daNuvem(d, S); if (problema(novo)) throw new Falha(novo.versao > VERSAO ? 'versao' : 'dados');
  if (novo.atual !== S.atual) novo.ultimo = null;
  const cartoes = !igual(novo.cartoes, S.cartoes);
  S = completar(novo); juntarMeus(); if (cartoes) fc = null;
  salvar(true); aplicarTema(); render();
}
async function rodada() { // devolve true se é preciso repetir
  const minha = nuvem; lerNuvem();
  if (minha.base && nuvem.versao !== minha.versao) { // outra aba sincronizou: junta com o que ela salvou antes de comparar
    let d; try { d = JSON.parse(localStorage.getItem(CHAVE)); } catch {}
    if (d && !problema(d)) { const j = juntar(minha.base, paraNuvem(S), paraNuvem(d), true); if (!igual(j, paraNuvem(S))) aplicar(j); }
  }
  garantir();
  const s = lerConta(); if (!s) throw new Falha('entrar');
  if (nuvem.uid && nuvem.uid !== s.user.id) throw new Falha('conta');
  if (!nuvem.uid) gravarNuvem({uid: s.user.id, versao: null, base: null});
  const eu = `?user_id=eq.${encodeURIComponent(nuvem.uid)}`, ret = {Prefer: 'return=representation'};
  const topo = (await linhaDaConta(`${eu}&select=versao`)).j?.[0];
  const local = paraNuvem(S), quando = new Date(mudouEm() || Date.now()).toISOString();
  if (!topo) {
    const r = await linhaDaConta('?select=versao', {corpo: {user_id: nuvem.uid, dados: local, versao: 1, atualizado_em: quando}, extra: ret});
    if (r.st === 409) return true;   // outro aparelho criou ao mesmo tempo
    gravarNuvem({versao: 1, base: local, zerar: false}); return !igual(paraNuvem(S), local);
  }
  let versao = topo.versao, junto = local, remoto = null;
  if (versao !== nuvem.versao || !nuvem.base) {
    const x = (await linhaDaConta(`${eu}&select=dados,versao,atualizado_em`)).j?.[0]; if (!x) return true;
    remoto = x.dados; versao = x.versao;
    if (remoto?.versao > VERSAO) throw new Falha('versao');
    if (!obj(remoto) || problema(daNuvem(remoto, estadoNovo()))) throw new Falha('dados');
    if (!nuvem.zerar) junto = juntar(nuvem.base || paraNuvem(estadoNovo()), local, remoto, nuvem.base ? mudouEm() >= Date.parse(x.atualizado_em) : tamanho(local) >= tamanho(remoto));
  } else if (igual(local, nuvem.base)) return false;
  if (problema(daNuvem(junto, S))) throw new Falha('dados');
  if (!igual(junto, local) && ocupada()) throw new Falha('ocupada');
  if (!remoto || !igual(junto, remoto)) {
    const r = await linhaDaConta(`${eu}&versao=eq.${versao}&select=versao`, {metodo: 'PATCH', corpo: {dados: junto, versao: versao + 1, atualizado_em: quando}, extra: ret});
    if (!r.j?.length) return true;   // outro aparelho gravou antes: busca e junta de novo
    versao = r.j[0].versao;
  }
  // o que mudou aqui enquanto a rede respondia entra por cima do que já foi junto
  garantir(); const agora = paraNuvem(S), final = juntar(local, agora, junto, true);
  if (!igual(final, agora)) { aplicar(final); sincTrouxe = true; }
  gravarNuvem({versao, base: junto, zerar: false});
  return !igual(final, junto);
}
let sincTrouxe = false;
async function sincronizar() {
  clearTimeout(sincT); sincT = null;
  if (sincronizando) { deNovo = true; return sincronizando; }
  if (!sincLigada() || !podeSalvar) { pintarSinc(); return; }
  const primeira = !nuvem.em; sincTrouxe = false;
  sincronizando = (async () => {
    const f = async () => { for (let i = 0; i < 6; i++) { deNovo = false; if (!await rodada() && !deNovo) return; } throw new Falha('servidor'); };
    try { navigator.locks ? await navigator.locks.request('estudo-chines-nuvem', f) : await f(); sincFalha = null; gravarNuvem({em: new Date().toISOString()}); }
    catch (e) { sincFalha = e instanceof Falha ? e.motivo : 'servidor'; if (!(e instanceof Falha)) console.warn(e); }
  })();
  pintarSinc(); await sincronizando; sincronizando = null; sincEm = Date.now();
  if (sincFalha === 'ocupada') { sincFalha = null; agendarSinc(10000); }
  else if (!sincFalha && primeira) { recado(sincTrouxe ? 'Progresso da sua conta trazido para este aparelho.' : 'Progresso salvo na sua conta do Life Hub.'); if (rota().tela === 'hoje') redesenhar(); }
  pintarSinc();
}
async function entrar(f) {
  const diz = t => { const e = $('#sinc-erro'); if (e) e.textContent = t; }, b = $('[type=submit]', f), email = f.email.value.trim(), senha = f.senha.value;
  if (!email || !senha) { diz('Escreva o e-mail e a senha.'); return; }
  if (b.disabled) return; b.disabled = true; diz('Entrando…');
  try {
    const r = await pedir('/auth/v1/token?grant_type=password', {corpo: {email, password: senha}});
    if (!r.ok || !r.j?.access_token) { const m = JSON.stringify(r.j || ''); diz(/not.confirmed/i.test(m) ? 'Confirme seu e-mail pelo link que o Life Hub enviou.' : r.st === 429 ? 'Muitas tentativas. Espere um pouco e tente de novo.' : r.st === 400 ? 'E-mail ou senha incorretos.' : 'A conta não respondeu. Tente mais tarde.'); return; }
    guardarConta(r.j); f.senha.value = ''; gravarNuvem({desligada: false}); sincFalha = null;
    pintarSinc(true); $('#sinc h3')?.focus(); await sincronizar();
  } catch { diz('Não consegui entrar. Confira a internet.'); }
  finally { b.disabled = false; }
}

/* ---------- tela ---------- */
const SINC_MOTIVOS = {
  rede: 'Sem conexão. Seu progresso está salvo aqui e vai para a conta quando a internet voltar.',
  servidor: 'A conta respondeu com um erro. Seu progresso está salvo aqui, e vou tentar de novo.',
  versao: 'O outro aparelho usa uma versão mais nova do app. Recarregue esta página para sincronizar.',
  dados: 'Não consegui ler o progresso que está na conta. Nada foi trocado aqui nem lá.',
};
const textoBackup = () => sincLigada() ? 'Uma cópia extra do seu progresso, em um arquivo.' : 'O progresso fica só neste navegador. O backup leva tudo para outro navegador ou computador.';
const sincParou = () => WEB && !nuvem.desligada && !!nuvem.uid && (!lerConta() || sincFalha === 'entrar');
function pintarSinc(limpar) {
  const e = $('#sinc'); if (!e) return;
  if (!limpar && ($('#sinc-email', e)?.value || $('#sinc-senha', e)?.value)) return;   // não apaga o que está sendo digitado
  const s = lerConta(), outra = s && nuvem.uid && nuvem.uid !== s.user.id;
  let c;
  if (!WEB) c = '<p class="fraco">Para ter o mesmo progresso no celular e no computador, estude pelo site, não por este arquivo.</p>';
  else if (!s || sincFalha === 'entrar') c = `<p class="fraco">${sincParou() ? 'Entre de novo para continuar sincronizando. Seu progresso está salvo neste aparelho.' : 'Entre com a mesma conta do Life Hub no celular e no computador, e o progresso fica igual nos dois.'}</p>
    <form data-form="entrar"><label class="campo">E-mail<input type="email" id="sinc-email" name="email" data-k="sinc-email" autocomplete="username" autocapitalize="off" spellcheck="false" aria-describedby="sinc-erro"></label><label class="campo">Senha<input type="password" id="sinc-senha" name="senha" data-k="sinc-senha" autocomplete="current-password" aria-describedby="sinc-erro"></label><p id="sinc-erro" class="erro-lig" role="status"></p>
    <div class="bts"><button class="bt" type="submit">Entrar</button></div></form>`;
  else if (outra) c = `<p>Este aparelho sincronizava com outra conta. Quer juntar o progresso daqui à conta ${esc(s.user.email || 'atual')}?</p><div class="bts"><button class="bt" data-a="sinc-trocar" data-k="sinc-trocar">Usar esta conta</button></div>`;
  else if (nuvem.desligada) c = '<p>Desligada neste aparelho. O progresso daqui não vai para a conta.</p><div class="bts"><button class="bt" data-a="sinc-ligar" data-k="sinc-ligar">Ligar sincronização</button></div>';
  else c = `<p>${sincronizando ? 'Sincronizando…' : nuvem.em ? `<span class="ok-lig">✓ Ligada.</span> Última vez: ${quandoLig(nuvem.em)}.` : 'Ainda não sincronizou.'}</p>${sincFalha && !sincronizando ? `<p class="erro-lig">${esc(SINC_MOTIVOS[sincFalha] || SINC_MOTIVOS.servidor)}</p>` : ''}
    <p class="fraco">Conta: ${esc(s.user.email || 'Life Hub')}. Lições, anotações, flashcards, provas, imersão e pausas ficam iguais nos seus aparelhos. O tema e os temporizadores são de cada um.</p>
    <div class="bts"><button class="bt" data-a="sinc-agora" data-k="sinc-agora">Sincronizar agora</button><button class="bt leve" data-a="sinc-desligar" data-k="sinc-desligar">Desligar aqui</button></div>`;
  $('#bk-txt').textContent = textoBackup();
  comFoco(() => { e.innerHTML = `<h3 tabindex="-1">Celular e computador</h3>${c}`; });
}
const avisoSinc = () => sincParou() ? '<section class="bloco destaque vindas"><h2>A sincronização parou</h2><p>Entre de novo na sua conta. O que você estudar enquanto isso fica salvo neste aparelho.</p><div class="bts"><button class="bt" data-a="ajustes-sinc">Entrar na conta</button><button class="bt leve" data-a="sinc-sem">Continuar sem sincronizar</button></div></section>' : '';
Object.assign(ACOES_HSK1, {
  'sinc-agora': async () => { await sincronizar(); if (!sincFalha && nuvem.em) recado(sincT ? 'Vou terminar de sincronizar em alguns segundos.' : 'Tudo sincronizado.'); },
  'sinc-desligar'() { clearTimeout(sincT); sincT = null; gravarNuvem({desligada: true}); pintarSinc(); $('#sinc h3')?.focus(); },
  'sinc-sem'() { gravarNuvem({desligada: true}); render(); },
  'sinc-ligar'() { gravarNuvem({desligada: false}); sincronizar(); },
  'sinc-trocar'() { nuvem = {}; gravarNuvem({}); sincronizar(); },
  'ajustes-sinc'() { abrirAjustes(); $('#sinc').scrollIntoView(); $('#sinc input')?.focus(); },
});
if (WEB) {
  for (const t of ['pointerdown', 'keydown', 'input']) addEventListener(t, () => { mexeuEm = Date.now(); }, {capture: true, passive: true});
  addEventListener('online', () => agendarSinc(500));
  document.addEventListener('visibilitychange', () => { if (!document.hidden) agendarSinc(Date.now() - sincEm < 5000 ? NUVEM.espera : 0); else if (sincT) despedida(); });
  addEventListener('pagehide', () => { if (sincT) despedida(); });
  addEventListener('storage', e => { if (e.key === CHAVE_NUVEM) { lerNuvem(); pintarSinc(); } else if (e.key === CHAVE_CONTA) { if (sincFalha === 'entrar') sincFalha = null; pintarSinc(); agendarSinc(1000); } });
  setInterval(() => { if (!document.hidden) agendarSinc(0); }, NUVEM.cada);
}
function despedida() { // saindo da página: manda já o que falta, se couber
  garantir(); const s = lerConta(), d = paraNuvem(S);
  if (sincronizando || !sincLigada() || !nuvem.base || nuvem.zerar || s.expires_at * 1000 < Date.now() + 5000 || igual(d, nuvem.base)) return;
  const corpo = {dados: d, versao: nuvem.versao + 1, atualizado_em: new Date(mudouEm() || Date.now()).toISOString()};
  if (new Blob([JSON.stringify(corpo)]).size > 60000) { sincronizar(); return; }
  pedir(`/rest/v1/estudo_progresso?user_id=eq.${nuvem.uid}&versao=eq.${nuvem.versao}`, {metodo: 'PATCH', corpo, token: s.access_token, viva: true}).catch(() => {});
}
