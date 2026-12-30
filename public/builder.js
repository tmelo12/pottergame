// Junta as peças de um mago numa folha só, com as cores do avatar e o contorno em volta. Roda à parte da página, num trabalhador
// (Worker), para o jogo não travar enquanto isso. O aparelho antigo, sem esse recurso, monta na própria página, aos poucos (ver photos.js).
import { SHEETS } from './magos.js';
import { SKINS, TINTS } from './avatar.js';
const INK = '#17102b', TAU = Math.PI * 2, TILT = Math.cos(27 * Math.PI / 180), GREY = 186 / 255, EDGE = 1.35;
// k: pontos por unidade do jogo. turn: para onde olha a primeira fileira, em oitavos de meia-volta (0 de costas, 4 de perfil, 8 de frente).
// stamps: quantas cópias da silhueta fazem o contorno.
export const KINDS = { duelo: { k: 2, rows: 9, cols: 13, turn: 0, stamps: 8 }, retrato: { k: 6, rows: 1, cols: 3, turn: 4 + 8 / Math.PI, stamps: 24 } };

// ---------- como as peças se encaixam ----------
// O que é preso na cabeça só sobe e desce com ela. Destas peças basta uma foto por inclinação do corpo. Devolve qual foto usar e
// quanto ela sobe, em unidades do jogo.
const bob = i => (i < 3 ? Math.sin(i / 3 * TAU) * .4 + .2 : i < 9 ? Math.abs(Math.sin((i - 3) / 6 * TAU)) * 2 : i < 10 ? .2 : Math.abs(Math.sin((i - 10) / 3 * TAU)) * 2);
const LEAN = [0, 0, 0, 1, 1, 1, 1, 1, 1, 2, 3, 3, 3], FIRST = [0, 3, 9, 10], AHEAD = [0, 2.3, -1.7, .6];
export const still = i => [LEAN[i], (bob(i) - bob(FIRST[LEAN[i]])) * TILT];

// Cada cabelo tem uma abertura em volta do rosto: metade da largura dela e a que distância do meio da cabeça ela começa, em unidades do
// jogo. A barba e os óculos passam na frente do cabelo dentro da abertura e somem debaixo dele fora dela. Medidas tiradas do modelo.
export const OPEN = [null, [9.9, 4.8], [12, 3.8], [10.3, 3.3], [9.5, 6.2], [7, 9.7], [8, 8.5], [11.7, 4], [13, -4], [7.5, 8.6], [12, 0]];
// Em quais direções o brinco aparece na frente do cabelo. Onde não há nada, o cabelo cobre a orelha.
export const EAR = [[0, 9], [3, 6], [5, 9], null, null, null, null, null, [3, 9], null, [6, 9]];

// As peças de um avatar e a cor de cada camada delas, na ordem em que são juntadas. over: só uma faixa dela vem por cima do que já está lá (ver band).
export function pieces(a) {
  const skin = SKINS[a.skin][1], tint = TINTS[a.tint][1], L = [], add = (name, layer, color, over) => L.push({ name, layer, color, over }), hair = 'h' + a.hair.toString(36);
  const ear = over => { if (a.ear) add('j' + a.ear, 1, null, over); };
  const face = over => { ear(over && 'ear'); if (a.beard) { add('b' + a.beard, 1, tint, over); add('b' + a.beard, 2, null, over); ear(over ? 'both' : 'beard'); } if (a.glass) add('g' + a.glass, 1, null, over); };
  add('c' + a.sex, 1); add('c' + a.sex, 2, skin); if (a.paint) add('p' + a.paint, 1); add('e' + a.sex + a.eyes, 1); add('e' + a.sex + a.eyes, 2, tint); face();
  if (a.hair) { add(hair, 1, tint); add(hair, 2); face('open'); }
  return L;
}
export const names = a => [...new Set(pieces(a).map(p => p.name))];
// A faixa de uma peça que aparece nesta direção e nesta pose, de um lado ao outro. Vazia: [0, 0].
// open: na abertura do cabelo. ear: o brinco por cima do cabelo. beard: o brinco da orelha mais perto por cima da barba. both: por cima dos dois.
export function band(hair, over, turn, pose) {
  if (!over) return [-99, 99];
  if (over !== 'open') {
    if (over !== 'beard' && !(EAR[hair] && turn >= EAR[hair][0] && turn <= EAR[hair][1])) return [0, 0];
    return over === 'ear' || turn <= 4 ? [-99, 99] : turn < 7 ? [-99, 0] : [0, 0];
  }
  if (turn < 4) return [0, 0];
  const a = (turn - 4) * Math.PI / 8, [wide, from] = OPEN[hair], z = (from + AHEAD[LEAN[pose]]) * Math.cos(a), x = wide * Math.sin(a);
  return [z - x, turn < 6.3 ? 99 : z + x];
}
// Onde está cada fileira de uma camada: na folha da peça (y) e em relação ao chão sob o mago (l, t, w, h), em pontos.
export function rowsOf(sheet, layer, rows) {
  const out = []; let y = 0;
  for (let n = 1; n < sheet.length; n++) {
    const s = sheet[n]; if (!s) continue; const [from, ...b] = s, one = b.length === 4;
    for (let r = from; r < rows; r++) { const [l, t, w, h] = b.slice(one ? 0 : (r - from) * 4); if (n === layer) out[r] = { l, t, w, h, y }; y += h; }
  }
  return out;
}

// ---------- juntar ----------
// Telas de montagem fora da placa de vídeo: o celular pode derrubá-la ao trocar de aplicativo, e o mago pronto sumiria.
function make(w, h) {
  let e; if (typeof OffscreenCanvas !== 'undefined') e = new OffscreenCanvas(w, h); else { e = document.createElement('canvas'); e.width = w; e.height = h; }
  return [e, e.getContext('2d', { willReadFrequently: true })];
}
const drop = (...list) => { for (const e of list) e.width = e.height = 0; };
// Da claridade da foto (0 a 255) para a cor escolhida. O claro demais é amaciado, para não virar mancha branca, e o escuro ganha um brilho frio.
const ramps = {};
function ramp(hex) {
  const t = [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16) / 255), dark = Math.max(0, .55 - Math.max(...t)) * .34;
  return ramps[hex] ??= t.map((c, j) => Uint8ClampedArray.from({ length: 256 }, (_, i) => { const v = i / 255; let x = c * v / GREY + dark * [.8, .8, 1.25][j] * v ** 4; if (x > .8) x = .8 + .2 * (1 - Math.exp((.8 - x) / .2)); return x * 255; }));
}
async function dye(im, hex, top, w, spots, pause) {
  const last = spots.at(-1), [e, c] = make(w, last.y + last.h - top), [R, G, B] = ramp(hex); c.drawImage(im, 0, -top);
  for (const { y, h } of spots) {
    const d = c.getImageData(0, y - top, w, h), p = d.data;
    for (let i = 0; i < p.length; i += 4) if (p[i + 3]) { p[i] = R[p[i]]; p[i + 1] = G[p[i + 1]]; p[i + 2] = B[p[i + 2]]; }
    c.putImageData(d, 0, y - top); if (pause) await pause(c);
  }
  return e;
}
// Os retratos ficam abertos: são pequenos, e a tela de personalizar usa os mesmos o tempo todo. As fotos do duelo só abrem para montar o mago.
const open = new Map();
function photo(kind, look, name, blob) {
  if (!blob) return null; if (kind === 'duelo') return createImageBitmap(blob).catch(() => null);
  const key = look + name, p = open.get(key) ?? createImageBitmap(blob).catch(() => { open.delete(key); return null; });
  open.delete(key); open.set(key, p); if (open.size > 48) open.delete(open.keys().next().value); return p;
}

// Monta um mago. a: o avatar já lido. blobs: o arquivo de cada peça. shrink: redução da folha pronta. cols: quantas poses montar.
// pause: na página, dá a vez ao resto do jogo entre um pedaço e outro.
export async function assemble({ kind, look, a, shrink = 1, cols = KINDS[kind].cols }, blobs, pause) {
  const { k, rows, turn, stamps } = KINDS[kind], S = SHEETS[kind][look].pieces, L = pieces(a).filter(p => S[p.name]?.[p.layer]), ims = {}, parts = [];
  await Promise.all([...new Set(L.map(p => p.name))].map(async n => { ims[n] = await photo(kind, look, n, blobs[n]); }));
  if (!ims['c' + a.sex]) return null;   // sem o corpo não há mago
  for (const p of L) {
    const im = ims[p.name], twin = parts.find(q => q.name === p.name && q.layer === p.layer); if (!im) continue; if (twin) { parts.push({ ...twin, over: p.over }); continue; }
    // fixed: a peça tem menos poses que o mago e só sobe e desce com a cabeça.
    const at = rowsOf(S[p.name], p.layer, rows), used = at.filter(b => b), n = S[p.name][0], fixed = n < KINDS[kind].cols, top = p.color ? used[0].y : 0;
    parts.push({ ...p, at, fixed, top, im: p.color ? await dye(im, p.color, top, Math.max(...used.map(b => b.w)) * Math.min(n, cols), used, pause) : im });
  }
  // Cada fileira tem o tamanho da maior foto dela, com folga para o contorno e para o sobe e desce.
  const R = EDGE * k, pad = Math.ceil(R) + 1, up = Math.ceil((kind === 'duelo' ? 2 : .4) * TILT * k), cells = []; let W = 0, H = 0;
  for (let r = 0; r < rows; r++) {
    let l = 1e9, t = 1e9, x = -1e9, y = -1e9;
    for (const p of parts) { const b = p.at[r]; if (!b) continue; const m = p.fixed ? up : 0; l = Math.min(l, b.l); t = Math.min(t, b.t - m); x = Math.max(x, b.l + b.w); y = Math.max(y, b.t + b.h + Math.min(m, k)); }
    const w = x - l + pad * 2, h = y - t + pad * 2; cells.push({ l: l - pad, t: t - pad, w, h, y: H }); W = Math.max(W, w * cols); H += h;
  }
  const tall = Math.max(...cells.map(q => q.h)), [flat, c] = make(W, tall), [ink, o] = make(W, tall), [out, x] = make(Math.round(W * shrink), Math.round(H * shrink)), zx = out.width / W, zy = out.height / H;
  // No duelo tudo anda em pontos inteiros, que é bem mais rápido. O retrato é grande, e nele o contorno precisa ser liso.
  const whole = kind === 'duelo' ? Math.round : v => v; c.imageSmoothingEnabled = o.imageSmoothingEnabled = kind !== 'duelo'; x.imageSmoothingEnabled = shrink < 1; x.imageSmoothingQuality = 'high'; o.fillStyle = INK;
  for (const [r, q] of cells.entries()) {
    c.clearRect(0, 0, W, tall); o.clearRect(0, 0, W, tall);
    for (const p of parts) {
      const b = p.at[r]; if (!b) continue;
      // A pele completa o corpo ponto a ponto: as bordas dos dois se somam. As outras peças passam por cima.
      c.globalCompositeOperation = p.name[0] === 'c' && p.layer === 2 ? 'lighter' : 'source-over';
      for (let i = 0; i < cols; i++) {
        const [j, rise] = !p.fixed ? [i, 0] : kind === 'duelo' ? still(i) : [0, still(i)[1]], [from, to] = band(a.hair, p.over, turn + r, i), s = Math.max(0, Math.round(from * k) - b.l), w = Math.min(b.w, Math.round(to * k) - b.l) - s;
        if (w > 0) c.drawImage(p.im, j * b.w + s, b.y - p.top, w, b.h, i * q.w + b.l + s - q.l, b.t - q.t - whole(rise * k), w, b.h);
      }
    }
    c.globalCompositeOperation = 'source-over'; if (pause) await pause(c);
    // O contorno: a silhueta carimbada em volta, em tinta escura, por baixo do mago.
    const w = q.w * cols; for (let i = 0; i < stamps; i++) o.drawImage(flat, 0, 0, w, q.h, whole(Math.cos(i / stamps * TAU) * R), whole(Math.sin(i / stamps * TAU) * R), w, q.h);
    o.globalCompositeOperation = 'source-in'; o.fillRect(0, 0, W, tall); o.globalCompositeOperation = 'source-over'; o.drawImage(flat, 0, 0, w, q.h, 0, 0, w, q.h);
    x.drawImage(ink, 0, 0, w, q.h, 0, q.y * zy, w * zx, q.h * zy); if (pause) await pause(o);
  }
  for (const p of parts) if (p.color) drop(p.im);
  drop(flat, ink); if (kind === 'duelo') for (const n in ims) ims[n]?.close();
  const im = out.transferToImageBitmap?.() ?? await createImageBitmap(out); drop(out);
  return { im, zx, zy, k, cols, cells };
}

if (typeof WorkerGlobalScope !== 'undefined') onmessage = async e => {
  const { id, job, blobs } = e.data, m = await assemble(job, blobs).catch(() => null); postMessage({ id, m }, m ? [m.im] : []);
};
