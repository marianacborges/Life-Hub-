/* ================= livros: pasta ao lado do arquivo, ou escolhida quando a página está em um site ================= */
const WEB = /^https?:$/.test(location.protocol);
const pasta = {arqs: new Map(), urls: new Map(), guardada: null, escolheu: false};
const PREF_LIVROS = 'estudo-chines-livros';   // fora do progresso: vale só para este navegador
const podeEscolher = WEB && (!!window.showDirectoryPicker || ('webkitdirectory' in document.createElement('input') && matchMedia('(pointer:fine)').matches));
const temArq = a => !WEB || pasta.arqs.has(a);
function enderecoArq(a) {
  if (!WEB) return `livros/${encodeURIComponent(a)}`;
  if (!pasta.urls.has(a)) pasta.urls.set(a, URL.createObjectURL(pasta.arqs.get(a)));
  return pasta.urls.get(a);
}
const previaDrive = m => { const id = m?.url.match(/drive\.google\.com\/file\/d\/([\w-]+)/); return id ? `https://drive.google.com/file/d/${id[1]}/preview` : ''; };
let preferDrive = false; try { preferDrive = localStorage.getItem(PREF_LIVROS) === 'drive'; } catch {}
function preferir(drive) { preferDrive = drive; try { drive ? localStorage.setItem(PREF_LIVROS, 'drive') : localStorage.removeItem(PREF_LIVROS); } catch {} }

// o navegador só lembra da pasta pelo IndexedDB
function bancoPasta(modo, f) {
  return new Promise((ok, erro) => {
    const r = indexedDB.open('estudo-chines-livros', 1);
    r.onupgradeneeded = () => r.result.createObjectStore('pasta'); r.onerror = () => erro(r.error);
    r.onsuccess = () => { const t = r.result.transaction('pasta', modo), q = f(t.objectStore('pasta')); t.oncomplete = () => { r.result.close(); ok(q.result); }; t.onerror = () => { r.result.close(); erro(t.error); }; };
  });
}
function usarArquivos(fs) {
  const novos = new Map(fs.filter(f => /\.pdf$/i.test(f.name)).map(f => [f.name, f]));
  for (const u of pasta.urls.values()) URL.revokeObjectURL(u);
  pasta.urls.clear(); pasta.arqs = novos; pasta.escolheu = true; if (sala) sala.src = null;
  return LICOES.some(l => novos.has(l.livro.arquivo) || novos.has(l.caderno.arquivo));
}
async function lerPasta(h) {
  const fs = [], ver = async d => { for await (const x of d.values()) if (x.kind === 'file' && /\.pdf$/i.test(x.name)) fs.push(await x.getFile()); else if (x.kind === 'directory' && d === h && x.name.toLowerCase() === 'livros') await ver(x); };
  await ver(h); return usarArquivos(fs);
}
const refazer = () => { if (sala || rota().tela === 'pratica') redesenhar(); };
function pastaPronta(achou) {
  if (achou) preferir(false);
  refazer(); recado(achou ? 'Livros ligados. Eles abrem na página certa e não saem do seu computador.' : 'Não achei os livros nessa pasta. Escolha a pasta "livros", com os PDFs dentro.');
}
async function escolherPasta() {
  if (!window.showDirectoryPicker) { const i = $('#pasta-livros'); i.value = ''; i.click(); return; }
  try {
    const h = await showDirectoryPicker({id: 'livros', mode: 'read'}), achou = await lerPasta(h);
    if (achou) { pasta.guardada = h; bancoPasta('readwrite', s => s.put(h, 'h')).catch(() => {}); }
    pastaPronta(achou);
  } catch (e) { if (e.name !== 'AbortError') recado('Não consegui abrir essa pasta. Tente de novo.'); }
}
async function reabrirPasta() {
  try { if (await pasta.guardada.requestPermission({mode: 'read'}) !== 'granted') return; pastaPronta(await lerPasta(pasta.guardada)); }
  catch { pasta.guardada = null; refazer(); recado('A pasta mudou de lugar. Escolha de novo.'); }
}
if (WEB) {
  $('.ao-hub').hidden = false;   // no site, o Life Hub é a pasta desta página
  document.body.insertAdjacentHTML('beforeend', '<input type="file" id="pasta-livros" webkitdirectory multiple hidden aria-hidden="true" tabindex="-1">');
  $('#pasta-livros').addEventListener('change', e => { if (e.target.files.length) pastaPronta(usarArquivos([...e.target.files])); });
  if (window.showDirectoryPicker) bancoPasta('readonly', s => s.get('h')).then(async h => {
    if (!h) return; pasta.guardada = h;
    if (await h.queryPermission({mode: 'read'}) === 'granted') await lerPasta(h);
    refazer();
  }).catch(() => {});
}
const botaoPasta = (forte = true) => !podeEscolher ? '' : pasta.guardada && !pasta.escolheu ? `<button class="bt ${forte ? 'forte' : ''}" data-a="livros-reabrir" data-k="lv-pasta">Abrir meus livros</button>` : `<button class="bt ${forte ? 'forte' : ''}" data-a="livros-escolher" data-k="lv-pasta">Escolher a pasta livros</button>`;
function convitePasta(l, doc) {
  const m = material(l, doc), falta = pasta.escolheu;
  return `<div class="convite"><h2>${falta ? 'Este livro não está na pasta' : pasta.guardada ? 'Seus livros' : 'Onde estão os livros?'}</h2>
    <p>${falta ? `Não achei <b>${esc(l[doc].arquivo)}</b> na pasta que você escolheu.` : pasta.guardada ? 'O navegador precisa do seu ok para abrir a pasta de novo.' : 'Escolha a pasta "livros" do seu computador. Os PDFs abrem na página certa e não são enviados para a internet.'}</p>
    <div class="bts">${botaoPasta()}${previaDrive(m) ? '<button class="bt" data-a="livros-drive" data-k="lv-drive">Ver pelo Drive</button>' : ''}</div></div>`;
}
function boasVindas() { // primeira vez no site: o progresso do arquivo não vem sozinho
  if (!WEB || S.config.semBoasVindas || S.pinyin.situacao || Object.keys(S.licoes).length || Object.keys(S.dias).length) return '';
  return `<section class="bloco destaque vindas"><h2>Traga seu progresso para cá</h2><p>Você já estudava pelo arquivo no computador? Abra o arquivo, vá em Ajustes e exporte um backup. Depois, importe aqui.${lerConta() ? '' : ' Se já estuda pelo site em outro aparelho, entre na sua conta do Life Hub.'}</p><div class="bts"><button class="bt" data-a="importar">Importar backup</button>${lerConta() ? '' : '<button class="bt" data-a="ajustes-sinc">Entrar na conta</button>'}<button class="bt leve" data-a="sem-vindas">Começar do zero</button></div></section>`;
}
