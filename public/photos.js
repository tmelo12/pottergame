// Os magos em 3D. Cada um é um modelo já fotografado em peças (ver arte/): o corpo com a roupa da casa, o cabelo, a barba, os olhos e os
// adornos. Aqui as peças do avatar são baixadas e montadas numa folha (ver builder.js). Daí em diante, desenhar o mago é copiar um
// pedaço dessa folha, o que pesa pouco no celular.
import { SHEETS } from './magos.js';
import { read } from './avatar.js';
import { KINDS, assemble, names } from './builder.js';
// Durante o duelo a rede é só dos comandos: as fotos que ainda faltam esperam ele acabar (busy). Quem só assiste baixa com calma, uma
// de cada vez (slow), para não atrapalhar os outros. Ver onRoom, em main.js.
export const net = { busy: false, slow: false };
const rest = ms => new Promise(ok => setTimeout(ok, ms));

// ---------- buscar ----------
const files = new Map(); let calm = Promise.resolve();   // files: endereço → promessa do arquivo
async function download(url) {
  let asked = false;
  for (let i = 0; i < 4; i++) {
    if (i) await rest(1500 * i);
    // No meio do duelo só vale o que o navegador já guardou: quem recarrega a página volta com os magos prontos.
    if (net.busy && !asked) { asked = true; const r = await fetch(url, { cache: 'only-if-cached', mode: 'same-origin' }).catch(() => null); if (r?.ok) return r.blob(); }
    while (net.busy) await rest(500); if (net.slow) await (calm = calm.then(() => rest(250)));
    try { const r = await fetch(url); if (r.ok) return await r.blob(); if (r.status === 404) return null; } catch { /* a rede caiu: tenta de novo */ }
  }
  return null;
}
const address = (kind, look, name) => { const s = SHEETS[kind]?.[look]; return s?.pieces[name] ? `/magos/${look}/${kind}-${name}.webp?v=${s.v}` : null; };
function get(kind, look, name) {
  const url = address(kind, look, name); if (!url) return null;
  let p = files.get(url); if (!p) { files.set(url, p = download(url)); p.then(b => { if (!b) files.delete(url); }); } return p;
}
// Baixa antes da hora todas as peças de um mago, para a tela de personalizar.
export function stock(kind, look) { for (const n in SHEETS[kind][look].pieces) get(kind, look, n); }
// Deixa à mão os corpos das seis casas, que pesam mais. Um de cada vez, sem pressa: no sorteio, só falta baixar o rosto de cada um.
let queue = [], busy = false;
export async function prepare(list) { queue = list; if (busy) return; busy = true; while (queue.length) await get(...queue.shift()); busy = false; }

// ---------- montar ----------
// Quem monta é um trabalhador à parte. Se ele não existe neste aparelho, ou não abriu, a própria página monta, aos poucos.
let worker, count = 0, since = 0; const jobs = new Map();
const pause = async c => { c.getImageData(0, 0, 1, 1); if (performance.now() - since > 6) { await rest(0); since = performance.now(); } };
function hire() {
  if (typeof Worker === 'undefined' || typeof OffscreenCanvas === 'undefined') return null;
  try {
    const w = new Worker('/builder.js', { type: 'module' });
    w.onmessage = e => { jobs.get(e.data.id)?.ok(e.data.m); jobs.delete(e.data.id); };
    w.onerror = () => { worker = null; w.terminate(); for (const { job, blobs, ok } of jobs.values()) assemble(job, blobs, pause).catch(() => null).then(ok); jobs.clear(); };
    return w;
  } catch { return null; }
}
async function build(job) {
  const list = names(job.a), blobs = {}; await Promise.all(list.map(async n => { blobs[n] = await get(job.kind, job.look, n); }));
  // As fotos do duelo só servem para montar: o navegador guarda os arquivos. As dos retratos ficam à mão.
  if (job.kind === 'duelo') for (const n of list) files.delete(address(job.kind, job.look, n));
  if (worker === undefined) worker = hire();
  const m = await (worker ? new Promise(ok => { const id = ++count; jobs.set(id, { job, blobs, ok }); worker.postMessage({ id, job, blobs }); }) : assemble(job, blobs, pause).catch(() => null));
  // cell(i): onde está o quadro i na folha, e onde ele começa e que tamanho tem em relação ao chão sob o mago.
  return m && { im: m.im, cell: i => { const q = m.cells[Math.floor(i / m.cols)], { zx, zy, k } = m; return [i % m.cols * q.w * zx, q.y * zy, q.w * zx, q.h * zy, q.l / k, q.t / k, q.w / k, q.h / k]; } };
}

// ---------- magos prontos ----------
const KEEP = { duelo: 8, retrato: 24 }, ready = new Map(), told = new Set(); let line = Promise.resolve();
// Avisa toda vez que um mago fica pronto.
export const onReady = fn => told.add(fn);
// Tela pequena não usa todos os pontos da foto: guardar menos poupa memória. Os retratos ficam inteiros.
const shrink = () => { const need = Math.min(2.5, Math.min(screen.width, screen.height) / 640) * Math.min(2, devicePixelRatio) * 1.4; return need > KINDS.duelo.k * .85 ? 1 : need / KINDS.duelo.k; };
// Pede um mago. s.im fica vazio até ele ficar pronto; s.done cumpre quando ficou (ou desistiu). Os mais antigos dão lugar aos novos.
export function sheet(kind, look, code) {
  const key = kind + look + code; let s = ready.get(key);
  if (s) { ready.delete(key); ready.set(key, s); return s; }
  const a = read(code); s = { im: null }; ready.set(key, s);
  if (typeof createImageBitmap === 'undefined' || !a) { s.done = Promise.resolve(); return s; }   // fora do navegador, nos testes
  const mine = () => ready.get(key) === s;
  const work = async () => {
    const m = mine() ? await build({ kind, look, a, shrink: kind === 'duelo' ? shrink() : 1 }) : null;
    if (m && mine()) { Object.assign(s, m); for (const fn of told) fn(); return; }
    // Não deu: tenta de novo daqui a pouco, se alguém ainda pedir.
    m?.im.close(); setTimeout(() => { if (mine()) ready.delete(key); }, 8000);
  };
  // Os magos do duelo são montados um de cada vez, mas baixados todos juntos, para a rede não ficar parada. Os retratos, na hora.
  if (kind === 'duelo') { for (const n of names(a)) get(kind, look, n); s.done = line = line.then(work); } else s.done = work();
  const same = [...ready.keys()].filter(q => q.startsWith(kind)); for (const q of same.slice(0, Math.max(0, same.length - KEEP[kind]))) { ready.get(q).im?.close(); ready.delete(q); }
  return s;
}
// Uma pose só do retrato, sem guardar: para as miniaturas da tela de personalizar. Quem pede fecha a imagem.
export const sketch = (look, code) => build({ kind: 'retrato', look, a: read(code), cols: 1 });
