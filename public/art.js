// A arte do jogo é desenhada aqui, por código, com duas exceções: os magos, fotografados de modelos 3D próprios (ver arte/),
// e a folha de efeitos de magia (magia.png), feita com sprites do Particle Pack de Kenney, de domínio público (CC0).
// Origem e licença em CREDITS.md.
import { W, H, CELL, COLS, HOUSES, THEMES } from './shared.js';
import { net, onReady, prepare, sheet, sketch, stock } from './photos.js';
import { HOUSE_LOOK, SKINS, TINTS, plain, read } from './avatar.js';
import { flag } from './crests.js';
export { net, prepare };
const INK = '#17102b', BRASS = '#d9a441';
export const iconPath = Object.fromEntries(Object.entries(HOUSES).map(([k, h]) => [k, new Path2D(h.icon)]));

const shape = (c, fill, lw = 2.5) => { c.fillStyle = fill; c.fill(); if (lw) { c.strokeStyle = INK; c.lineWidth = lw; c.lineJoin = 'round'; c.stroke(); } };
const poly = (c, pts) => { c.beginPath(); pts.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y))); c.closePath(); };
const oval = (c, x, y, a, b = a, r = 0) => { c.beginPath(); c.ellipse(x, y, a, b, r, 0, 7); };
const path = (c, d) => { const p = new Path2D(d); return (fill, lw = 2.5) => { c.fillStyle = fill; c.fill(p); if (lw) { c.strokeStyle = INK; c.lineWidth = lw; c.lineJoin = 'round'; c.stroke(p); } }; };

// ---------- peças guardadas ----------
// Refazer as curvas a cada quadro pesa em celular. Na partida, cada peça é pintada uma vez, com k pontos por unidade,
// e depois só copiada. Ficam todas em poucas folhas grandes: assim a placa de vídeo copia várias de uma vez.
// Sem as folhas (part vazio), a peça é desenhada na hora, como no tutorial.
const TAU = Math.PI * 2, make = (w, h, fn, k = 2) => { const e = document.createElement('canvas'); e.width = w * k; e.height = h * k; const c = e.getContext('2d'); c.scale(k, k); fn(c); return e; };
export function print(k) {
  const size = k > 2 ? 2048 : 1024, spots = new Map(), sheets = []; let x = 0, y = size, tall = 0;
  const part = (c, key, [bx, by, bw, bh], fn) => {
    let s = spots.get(key);
    if (!s) {
      const w = Math.ceil(bw * k), h = Math.ceil(bh * k); if (w > size) { fn(c); return; }
      if (x + w > size) { x = 0; y += tall + 2; tall = 0; }
      if (y + h > size) { const e = document.createElement('canvas'); e.width = e.height = size; sheets.push(e.getContext('2d')); x = y = tall = 0; }
      const m = sheets.at(-1); m.save(); m.beginPath(); m.rect(x, y, w, h); m.clip(); m.translate(x, y); m.scale(k, k); m.translate(-bx, -by); fn(m); m.restore();
      spots.set(key, s = [m.canvas, x, y, w, h]); x += w + 2; tall = Math.max(tall, h);
    }
    if (!part.quiet) c.drawImage(s[0], s[1], s[2], s[3], s[4], bx, by, s[3] / k, s[4] / k);
  };
  return Object.assign(part, { k, quiet: false, free() { for (const m of sheets) m.canvas.width = m.canvas.height = 0; } });
}
export const piece = (c, part, key, box, fn) => (part ? part(c, key, box, fn) : fn(c));
// Animação que se repete: n quadros guardados por volta, w radianos por segundo. Devolve o quadro e o instante dele.
const still = ([n, w], t) => { const i = Math.floor(t * w / TAU * n) % n; return [i, i * TAU / w / n]; };

// ---------- magos em 3D ----------
// Cada mago é um modelo 3D já fotografado em 9 direções, com 13 poses em cada uma; a esquerda é o espelho da direita.
// Copiar a foto pronta pesa menos no celular do que refazer as curvas. As fotos vêm em peças e são montadas para cada avatar
// (ver photos.js); até lá, vale o mago desenhado por código, logo abaixo.
export const TURN = TAU / 16;
const POSES = 13, idle = t => (Math.floor(t * 5) % 3 + 3) % 3;   // o relógio de uma cena pode começar um pouco antes do zero
// O avatar de um mago (ver avatar.js). O tutorial não manda nenhum: cada mago dele é sempre o mesmo aprendiz, em qualquer casa.
const who = ({ house, avatar, seed }) => avatar ?? (house && seed === undefined ? HOUSE_LOOK[house] : plain(seed));
let white;
function photo(c, { im, cell }, i, flash = false) {
  if (!im) return false;
  const [x, y, a, b, ...at] = cell(i);
  c.drawImage(im, x, y, a, b, ...at);
  if (flash) {
    white ??= document.createElement('canvas'); white.width = a; white.height = b; const q = white.getContext('2d');
    q.drawImage(im, x, y, a, b, 0, 0, a, b); q.globalCompositeOperation = 'source-in'; q.fillStyle = '#ffffffc8'; q.fillRect(0, 0, a, b);
    c.drawImage(white, ...at);
  }
  return true;
}
// Qual foto usar: direção (0 a 8, de costas a de frente) e pose, na ordem de arte/magos.html:
// parado (3), andando (6), lançando parado (1) e lançando ao andar (3).
export function shot(face, t, walk, cast) {
  const turn = Math.round(Math.asin(Math.sin(face)) / TURN) + 4, step = walk / TAU % 1;
  return turn * POSES + (cast ? (walk ? 10 + Math.floor(step * 3) : 9) : walk ? 3 + Math.floor(step * 6) : idle(t));
}
// Retrato grande de um mago, quase de frente, com a roupa da casa ou, sem casa, a de aprendiz.
const bust = o => sheet('retrato', o.house ?? 'aprendiz', who(o));
export const portrait = (c, o) => photo(c, bust(o), idle(o.t ?? 0), o.flash);
// Montam o mago antes da hora: o retrato (pose) e o do duelo (enlist). Dizem no fim se deu certo.
export const pose = o => bust(o).done.then(() => !!bust(o).im);
export const enlist = o => sheet('duelo', o.house, who(o)).done;
// Uma imagem parada do tutorial pede o mago uma vez só, e fica com o desenho por código. As cenas pedem a cada quadro: só na segunda
// vez as fotos são baixadas.
const asked = new Set();
function fighter(o) {
  const code = who(o), key = o.house + code; if (o.avatar || asked.has(key)) return sheet('duelo', o.house, code);
  asked.add(key); return { im: null };
}

// Um mago de pé num canvas da página, com k pontos por unidade do jogo. show troca de mago: até o novo ficar pronto, o anterior continua
// lá. Se não havia nenhum e a rede demora, entra o mago desenhado por código. play faz ele se mexer enquanto estiver na tela.
// O canvas fica fora da placa de vídeo, que o celular derruba às vezes.
export function figure(k = 4) {
  const e = document.createElement('canvas'); e.width = 80 * k; e.height = 86 * k;
  const c = e.getContext('2d', { willReadFrequently: true }); c.imageSmoothingQuality = 'high'; c.setTransform(k, 0, 0, k, 40 * k, 72 * k);
  let now, next, i = 0, beat, lost = false;
  const draw = () => {
    if (!now || !(lost || bust(now).im)) return;
    c.clearRect(-40, -72, 80, 86); if (!portrait(c, { ...now, t: i / 5 + .1 })) wizard(c, { ...now, a: .3, t: i / 5 });
  };
  return { e,
    // then: chamada quando o mago novo aparece (pode ser duas vezes: o desenhado e a foto).
    show(o, then) {
      if (next && next.house === o.house && next.avatar === o.avatar) return; next = o;
      const s = bust(o), set = () => { if (next !== o) return; now = o; lost = !s.im; draw(); then?.(); };
      if (s.im) set(); else { s.done.then(set); if (!now) setTimeout(() => { if (!s.im) set(); }, 1500); }
    },
    play() { beat ??= setInterval(() => { if (e.offsetParent) { i++; draw(); } else beat = clearInterval(beat); }, 200); } };
}
// Uma miniatura do aprendiz, para a tela de personalizar. Devolve quem a desenha, ou null. Quem pede solta a imagem depois.
export async function snapshot(code) { const s = await sketch('aprendiz', code); return s && { draw: c => photo(c, s, 0), free: () => s.im.close() }; }
export const stockThumbs = () => stock('retrato', 'aprendiz');

// ---------- magos por código ----------
// Cada casa tem uma silhueta de chapéu própria, reconhecível sem depender da cor.
const HATS = {
  brasa(c, h, t) {
    const w = Math.sin(t * 7) * 2;
    path(c, `M-14 -26C-20 -40 -9 -44 -10 -56C-2 -52 -1 -46 -2 -42C2 -48 ${2 + w} -58 ${6 + w} -64C8 -52 18 -44 14 -26Z`)(h.color);
    path(c, `M-6 -27C-9 -37 -2 -40 1 -47C3 -40 9 -36 7 -27Z`)('#ffd27a', 0);
  },
  mare(c, h) {
    path(c, 'M-17 -26C-20 -46 -8 -56 2 -55C16 -54 21 -40 17 -26Z')(h.color);
    c.strokeStyle = h.dark; c.lineWidth = 2.5; c.beginPath();
    c.arc(3, -40, 9, 2.4, 7.5); c.moveTo(6, -40); c.arc(3, -40, 3, 0, 5); c.stroke();
  },
  raiz(c, h) {
    path(c, 'M-22 -27C-22 -46 -10 -54 0 -54S22 -46 22 -27Q0 -33 -22 -27Z')(h.color);
    for (const [x, y, r] of [[-11, -38, 4], [3, -46, 3.5], [11, -36, 4.5]]) { oval(c, x, y, r, r * .85); shape(c, '#f3eed0', 0); }
  },
  vento(c, h, t) {
    path(c, 'M-15 -26Q0 -40 15 -26Z')(h.dark);
    c.save(); c.translate(0, -45); c.rotate(t * 3);
    for (let i = 0; i < 4; i++) { c.rotate(Math.PI / 2); path(c, 'M0 0V-17Q13 -13 9 0Z')(i % 2 ? h.color : '#a9b8d4', 2); }
    oval(c, 0, 0, 3.5); shape(c, BRASS, 2); c.restore();
  },
  eclipse(c, h) {
    path(c, 'M-15 -26Q0 -36 15 -26Z')(h.dark);
    path(c, 'M-17 -58C-26 -36 -10 -27 0 -27S26 -36 17 -58C17 -44 8 -39 0 -39S-17 -44 -17 -58Z')(h.color);
    oval(c, 0, -49, 4); shape(c, '#ffe9a8', 2);
  },
  quartzo(c, h) {
    for (const [x, y, r] of [[-11, 17, -.35], [11, 17, .35], [0, 28, 0]]) {
      c.save(); c.translate(x, -25); c.rotate(r); poly(c, [[-6, 0], [-7, -y + 7], [0, -y - 2], [7, -y + 7], [6, 0]]); shape(c, h.color);
      poly(c, [[0, -1], [0, -y], [5, -y + 7], [4, -1]]); c.fillStyle = h.dark + '88'; c.fill(); c.restore();
    }
  },
};
const GRAY = { color: '#777ba8', dark: '#484c78' }, SPIN = { brasa: [8, 7], vento: [24, 6] };

// a: para onde o cajado aponta. face: a mesma direção, já arredondada para uma das 16 fotos (ver mage, em stage.js).
export function wizard(c, { house, avatar, a = 0, face = a, t = 0, walk = 0, cast = false, flash = false, seed = 0 }, part) {
  const code = who({ house, avatar, seed }); c.save(); if (Math.cos(face) < -1e-6) c.scale(-1, 1);
  const done = house ? photo(c, fighter({ house, avatar, seed }), shot(face, t, walk, cast), flash) : portrait(c, { avatar: code, t, flash }); c.restore();
  if (done) return;
  const h = HOUSES[house] ?? GRAY, me = read(code), side = Math.cos(a) < 0 ? -1 : 1, hop = Math.abs(Math.sin(walk)) * 4;
  c.save(); c.translate(0, -hop);
  const staff = () => {
    c.save(); c.translate(Math.cos(a) * 15, -10 + Math.sin(a) * 9); c.rotate(a);
    piece(c, part, `cajado${house}${flash}`, [-14, -8, 40, 16], c => {
      c.strokeStyle = INK; c.lineWidth = 7; c.lineCap = 'round'; c.beginPath(); c.moveTo(-8, 0); c.lineTo(15, 0); c.stroke();
      c.strokeStyle = '#b98556'; c.lineWidth = 3; c.stroke(); oval(c, 18, 0, 5); shape(c, flash ? '#fff' : h.color, 2);
    });
    c.restore();
  };
  if (Math.sin(a) < -.2) staff();
  const sway = part ? Math.round(Math.sin(walk) * 2) : Math.sin(walk) * 2;
  piece(c, part, `corpo${house}${code}${sway}${flash}`, [-24, -38, 48, 48], c => {
    path(c, `M-10 -20C-16 -10 -19 -2 ${-18 + sway} 3Q-9 7 0 4T${18 + sway} 3C19 -2 16 -10 10 -20Z`)(flash ? '#fff' : h.dark);
    path(c, `M-5 -18L${-7 + sway} 4Q0 6 ${7 + sway} 4L5 -18Z`)(h.color, 0);
    c.fillStyle = BRASS; c.fillRect(-11, -13, 22, 3.5);
    const tint = flash ? '#fff' : TINTS[me.tint][1]; if (me.hair) { oval(c, 0, -21, 17.5, 13.5); shape(c, tint); }
    oval(c, 0, -22, 14, 12); shape(c, flash ? '#fff' : SKINS[me.skin][1]); if (me.beard) { c.beginPath(); c.ellipse(0, -22, 13, 11, 0, .35, Math.PI - .35); shape(c, tint, 0); }
  });
  const blink = (t + seed * 1.7) % 4 < .12 ? .6 : 3.4;
  c.save(); c.translate(Math.cos(a) * 4, Math.sin(a) * 2);
  piece(c, part, 'olhos' + blink, [-9, -25, 18, 10], c => { c.fillStyle = INK; for (const s of [-5, 5]) { oval(c, s, -20, 2.2, blink); c.fill(); } }); c.restore();
  c.save(); c.scale(side, 1);
  const [turn, at] = part ? still(SPIN[house] ?? [1, 1], t) : [0, t];
  piece(c, part, `chapeu${house}${turn}`, [-30, -70, 60, 50], c => { if (HATS[house]) HATS[house](c, h, at); else path(c, 'M-17 -24C-20 -42 -8 -52 0 -54S20 -42 17 -24Q0 -36 -17 -24Z')(h.dark); });
  c.restore();
  if (Math.sin(a) >= -.2) staff();
  c.restore();
}

export const PET_ART = {
  coruja(c, t) {
    const f = Math.sin(t * 9) * 5;
    path(c, `M-8 -4Q-19 ${-10 - f} -16 5Z`)('#8a6a52', 2); path(c, `M8 -4Q19 ${-10 - f} 16 5Z`)('#8a6a52', 2);
    oval(c, 0, 0, 10, 12); shape(c, '#c79c72', 2);
    for (const s of [-4.5, 4.5]) { oval(c, s, -4, 4.6); shape(c, '#fff4cf', 1.5); oval(c, s, -4, 1.9); shape(c, INK, 0); }
    poly(c, [[-2, -1], [2, -1], [0, 4]]); shape(c, BRASS, 1);
  },
  dragao(c, t) {
    const f = Math.sin(t * 11) * 6;
    path(c, `M-2 -3L-15 ${-13 - f}L-11 3Z`)('#e87a4e', 2); path(c, `M4 -3L15 ${-13 - f}L13 3Z`)('#e87a4e', 2);
    path(c, 'M-8 6Q-18 9 -16 0')('#0000', 3);
    oval(c, 0, 3, 9, 8); shape(c, '#4fae8b', 2); oval(c, 4, -5, 8, 6.5); shape(c, '#4fae8b', 2);
    poly(c, [[-1, -10], [0, -16], [3, -11]]); shape(c, '#ffe2a3', 1.5); oval(c, 6, -6, 1.8, 2.4); shape(c, INK, 0);
  },
  sapo(c, t) {
    const s = 1 + Math.sin(t * 4) * .06; c.save(); c.scale(s, 2 - s);
    for (const x of [-9, 9]) { oval(c, x, 7, 5, 3.5); shape(c, '#6f9f3d', 2); }
    oval(c, 0, 2, 12, 8.5); shape(c, '#8fc653', 2);
    for (const x of [-6, 6]) { oval(c, x, -6, 4.5); shape(c, '#8fc653', 2); oval(c, x, -6, 1.8); shape(c, INK, 0); }
    c.strokeStyle = INK; c.lineWidth = 1.6; c.beginPath(); c.arc(0, 0, 6, .4, 2.7); c.stroke(); c.restore();
  },
  lesma(c, t) {
    const s = Math.sin(t * 3) * 1.5;
    path(c, `M-14 9Q-10 2 2 3Q8 2 ${9 + s} -7Q17 -6 14 5Q13 10 6 10Z`)('#cfd6f5', 2);
    oval(c, -3, -1, 8.5); shape(c, '#8b86d8', 2); c.strokeStyle = '#e9e6ff'; c.lineWidth = 2; c.beginPath(); c.arc(-3, -1, 4.5, 0, 4.6); c.stroke();
    oval(c, 12 + s * .5, -3, 1.5); shape(c, INK, 0);
  },
  gralha(c, t) {
    const f = Math.sin(t * 12) * 6;
    path(c, `M-3 -2Q-14 ${-12 - f} -17 2Z`)('#3b3a66', 2); oval(c, 0, 2, 10, 7.5, .2); shape(c, '#54538c', 2);
    path(c, `M2 0Q8 ${-15 - f} -8 ${-10 - f}Z`)('#6d6cad', 2); oval(c, 7, -5, 6); shape(c, '#54538c', 2);
    poly(c, [[12, -7], [20, -3], [12, -2]]); shape(c, BRASS, 1.5); oval(c, 8, -6, 1.8); shape(c, '#fff', 0);
  },
  raposa(c, t) {
    const s = Math.sin(t * 6) * 3;
    path(c, `M-6 5Q-20 ${8 + s} -16 ${-7 + s}Q-10 -2 -3 1Z`)('#e98a3c', 2); oval(c, 0, 4, 9, 6.5); shape(c, '#e98a3c', 2);
    poly(c, [[-1, -7], [0, -17], [6, -9], [12, -16], [13, -6], [6, 3]]); shape(c, '#e98a3c', 2);
    poly(c, [[2, -2], [10, -2], [6, 3]]); shape(c, '#fff2df', 0); oval(c, 3, -5, 1.6); shape(c, INK, 0); oval(c, 9.5, -5, 1.6); shape(c, INK, 0);
  },
};
export const ITEM_ART = {
  cha(c, t) {
    path(c, 'M8 -3Q18 -4 15 4Q12 8 6 7')('#0000', 3); path(c, 'M-11 -5H10Q10 11 -1 11T-11 -5Z')('#f4efe2', 2); oval(c, -.5, -5, 10.5, 3.5); shape(c, '#b5642f', 2);
    c.strokeStyle = '#ffffffb0'; c.lineWidth = 2; c.beginPath(); for (const x of [-4, 3]) { c.moveTo(x, -10); c.quadraticCurveTo(x + Math.sin(t * 4) * 4, -14, x, -19); } c.stroke();
  },
  cometa(c) { path(c, 'M-13 13Q-10 -8 13 -14Q13 8 -6 7Z')('#7fd4e8', 2); path(c, 'M-13 13Q-3 -1 8 -9')('#0000', 1.8); poly(c, [[10, -20], [12, -15], [17, -13], [12, -11], [10, -6], [8, -11], [3, -13], [8, -15]]); shape(c, '#ffe08a', 1.5); },
  espelho(c, t) { c.fillStyle = BRASS; c.fillRect(-2.5, 6, 5, 11); oval(c, 0, -3, 12); shape(c, BRASS, 2); oval(c, 0, -3, 8.5); shape(c, '#cfeaf5', 1.5); c.save(); c.rotate(.6); c.fillStyle = '#fff'; c.fillRect(-5 + Math.sin(t * 2) * 3, -9, 3, 12); c.restore(); },
  vela(c, t) { for (const [x, y] of [[-8, 0], [8, 0], [0, -5]]) { c.beginPath(); c.rect(x - 3, y - 2, 6, 13 - y); shape(c, '#f4efe2', 1.8); oval(c, x, y - 7 + Math.sin(t * 9 + x), 3, 5); shape(c, '#ffb13d', 1.5); } },
  relogio(c) { oval(c, 0, -14, 3.5); shape(c, BRASS, 2); oval(c, 0, 0, 12); shape(c, BRASS, 2); oval(c, 0, 0, 9); shape(c, '#f4efe2', 1.5); c.strokeStyle = INK; c.lineWidth = 2; c.beginPath(); c.moveTo(0, -6); c.lineTo(0, 0); c.lineTo(5, 2); c.stroke(); },
  bolo(c, t) { path(c, 'M-12 -2H12L9 12H-9Z')('#b0603f', 2); path(c, 'M-13 -1Q-13 -12 0 -13T13 -1Q8 4 4 -1Q0 5 -4 -1Q-8 4 -13 -1Z')(`hsl(${t * 60 % 360} 65% 74%)`, 2); oval(c, 0, -14, 3.5); shape(c, '#e8485c', 1.5); },
  tinta(c, t) { path(c, 'M-15 5Q-19 -6 -7 -7Q-3 -16 5 -9Q18 -10 14 1Q19 11 7 10Q-2 16 -6 10Q-14 13 -15 5Z')('#0d0820', 0); for (const x of [-4, 5]) { oval(c, x, -1, 3, (t % 3 < .15) ? .5 : 3.5); shape(c, '#c9b7ff', 0); } },
  geleia(c, t) { const s = Math.sin(t * 3) * 2; path(c, `M-16 9Q-15 ${-10 - s} 0 ${-10 - s}T16 9Q0 14 -16 9Z`)('#d86bc9', 2); c.strokeStyle = INK; c.lineWidth = 1.8; c.beginPath(); c.moveTo(-8, 1); c.lineTo(-3, 1); c.moveTo(3, 1); c.lineTo(8, 1); c.stroke(); },
};
const LOOP = { coruja: [16, 9], dragao: [16, 11], sapo: [16, 4], lesma: [16, 3], gralha: [16, 12], raposa: [16, 6], cha: [16, 4], espelho: [16, 2], vela: [16, 9], geleia: [16, 3], bolo: [24, TAU / 6] };
export function thing(c, type, t, part) {
  const draw = PET_ART[type] ?? ITEM_ART[type]; if (!draw) return;
  if (!part) { draw(c, t); return; }
  // A tinta só pisca: dois quadros bastam.
  const [i, at] = type === 'tinta' ? (t % 3 < .15 ? [0, 0] : [1, 1]) : still(LOOP[type] ?? [1, 1], t);
  part(c, type + i, [-24, -24, 48, 48], c => draw(c, at));
}
// Pinta de antemão o que a partida costuma usar, para nada engasgar no meio do duelo.
export function warm(part, mages) {
  const c = make(1, 1, () => {}).getContext('2d'), each = ([n, w], fn) => { for (let i = 0; i < n; i++) fn((i + .5) * TAU / w / n); };
  part.quiet = true;
  for (const { h, id, name, avatar } of mages) {
    for (const flash of [false, true]) for (let s = -2; s < 3; s++) wizard(c, { house: h, avatar, walk: Math.asin(s / 2), seed: id, flash }, part);
    each(SPIN[h] ?? [1, 1], t => wizard(c, { house: h, avatar, t, seed: id }, part)); bolt(c, '', h, part); words(c, name, 17, 4, '#fff', part);
  }
  for (const type of Object.keys({ ...PET_ART, ...ITEM_ART })) { each(LOOP[type] ?? [1, 1], t => thing(c, type, t, part)); }
  thing(c, 'tinta', 0, part); for (const pet of [false, true]) halo(c, pet, 0, part);
  part.quiet = false;
}
export function halo(c, pet, t, part) {
  const R = 25, disc = c => { oval(c, 0, 0, R); c.fillStyle = pet ? '#ffe08a45' : '#ffffff2e'; c.fill(); }, pen = c => { c.strokeStyle = '#ffe08a'; c.lineWidth = 2.5; };
  if (!part) { disc(c); if (pet) { pen(c); c.setLineDash([6, 5]); c.lineDashOffset = -t * 14; c.stroke(); } return; }
  part(c, 'halo' + pet, [-28, -28, 56, 56], disc);
  if (pet) { c.save(); c.rotate(t * 14 / R); part(c, 'aro', [-28, -28, 56, 56], c => { pen(c); c.setLineDash([TAU * R / 14 * 6 / 11, TAU * R / 14 * 5 / 11]); oval(c, 0, 0, R); c.stroke(); }); c.restore(); }
}
export function bolt(c, kind, house, part) {
  const col = HOUSES[house].color;
  const draw = kind === 'caco' ? c => { poly(c, [[13, 0], [0, 6], [-9, 0], [0, -6]]); c.fillStyle = col; c.fill(); c.strokeStyle = '#fff'; c.lineWidth = 2; c.stroke(); }
    : c => { c.globalAlpha = .45; c.fillStyle = col; c.beginPath(); c.moveTo(4, -7); c.lineTo(-30, 0); c.lineTo(4, 7); c.fill(); c.globalAlpha = 1; oval(c, 3, 0, 8); c.fill(); c.strokeStyle = INK; c.lineWidth = 2; c.stroke(); oval(c, 4, 0, 4); c.fillStyle = '#fff'; c.fill(); };
  piece(c, part, (kind === 'caco' ? 'caco' : 'raio') + house, [-32, -12, 48, 24], draw);
}
// Texto com contorno, centralizado em x = 0 e apoiado em y = 0.
export function words(c, text, size, edge, color, part) {
  const draw = c => { c.font = `700 ${size}px Texto`; c.textAlign = 'center'; c.lineWidth = edge; c.lineJoin = 'round'; c.strokeStyle = INK; c.strokeText(text, 0, 0); c.fillStyle = color; c.fillText(text, 0, 0); };
  if (!part) { draw(c); return; }
  const w = Math.ceil(text.length * size * .5 + edge + 2) * 2, h = Math.ceil(size * .8) * 2;
  part(c, `texto${size}${color}${text}`, [-w / 2, -Math.ceil(size * 1.1), w, h], draw);
}
// Aviso na borda da tela: seta na direção a e o símbolo de quem está para lá.
// name separa marcas da mesma cor com símbolos diferentes (nos times, rivais do mesmo time têm casas diferentes).
export function marker(c, a, col, icon, part, rule = 'nonzero', name = '') {
  c.save(); c.rotate(a); piece(c, part, 'seta' + col, [6, -12, 18, 24], c => { poly(c, [[20, 0], [9, -9], [9, 9]]); c.fillStyle = col; c.fill(); }); c.restore();
  piece(c, part, 'marca' + col + name, [-16, -16, 32, 32], c => {
    oval(c, 0, 0, 13); c.fillStyle = '#1d1236'; c.fill(); c.strokeStyle = col; c.lineWidth = 2.5; c.stroke(); c.fillStyle = col;
    if (icon) { c.scale(.66, .66); c.translate(-12, -12); c.fill(icon, rule); } else { oval(c, 0, 0, 5); c.fill(); }
  });
}

// Livros: sempre as mesmas encadernações antigas, na mesma ordem. Só o alinhamento da pilha varia.
const BOOK = { couro: '#80583b', couroEscuro: '#5e3f2a', vinho: '#66312f', garrafa: '#35503d', papel: '#d8c8a0', ouro: '#b9954f' };
export const bookColors = [BOOK.couro, BOOK.papel, BOOK.vinho, BOOK.garrafa];
const PILES = [[0, 1.5, -1], [-1.5, 1, .5], [1, -1.5, 1]], books = off => make(44, 56, c => {
  c.fillStyle = '#0003'; c.fillRect(3, 46, 39, 8);
  const spine = (x, y, w, col) => {
    c.beginPath(); c.roundRect(x, y, w, 11, 2); shape(c, col, 2);
    c.fillStyle = BOOK.ouro; for (const g of [5, 8, w - 9, w - 6]) c.fillRect(x + g, y + 1.5, 1.4, 8);
  };
  spine(4 + off[0], 43, 35, BOOK.garrafa);
  // o livro do meio mostra as folhas
  const x = 5 + off[1]; c.beginPath(); c.roundRect(x, 33, 34, 11, 2); shape(c, BOOK.vinho, 2);
  c.fillStyle = BOOK.papel; c.fillRect(x + 2, 35, 30, 7); c.fillStyle = '#9c8a63'; c.fillRect(x + 2, 37, 30, 1); c.fillRect(x + 2, 39.5, 30, 1);
  const t = 4 + off[2]; spine(t, 23, 35, BOOK.couroEscuro);
  c.beginPath(); c.roundRect(t, 7, 35, 17, 2); shape(c, BOOK.couro, 2);
  c.strokeStyle = BOOK.ouro; c.lineWidth = 1.4; c.strokeRect(t + 4, 10.5, 27, 10); poly(c, [[t + 17.5, 12], [t + 21, 15.5], [t + 17.5, 19], [t + 14, 15.5]]); c.fillStyle = BOOK.ouro; c.fill();
});

// Paredes: células vizinhas se emendam. mask: 1 norte, 2 leste, 4 sul, 8 oeste.
const DECO = {
  relogio(c, T) { oval(c, 20, 20, 11); c.strokeStyle = T.trim; c.lineWidth = 2.5; c.stroke(); c.beginPath(); c.moveTo(20, 12); c.lineTo(20, 20); c.lineTo(26, 23); c.stroke(); },
  estufa(c) { for (const [r, col] of [[-.9, '#5d8a4c'], [.9, '#5d8a4c'], [0, '#7fae5e']]) { c.save(); c.translate(20, 29); c.rotate(r); path(c, 'M0 0Q-8 -9 0 -21Q8 -9 0 0Z')(col, 2); c.restore(); } },
  adega(c, T) { oval(c, 20, 20, 12); shape(c, '#7a5138', 2); c.strokeStyle = '#4c3122'; c.lineWidth = 1.5; c.beginPath(); for (const x of [-5, 0, 5]) { c.moveTo(20 + x, 9.5); c.lineTo(20 + x, 30.5); } c.stroke(); oval(c, 20, 20, 12); c.strokeStyle = T.trim; c.lineWidth = 2; c.stroke(); },
  terraco(c) { path(c, 'M4 28Q7 14 17 15Q24 5 31 14Q38 17 36 28Q20 34 4 28Z')('#ffffff', 0); path(c, 'M8 28Q20 33 34 27Q28 24 20 26Q13 23 8 28Z')('#bccbe6', 0); },
  cisterna(c, T) { c.strokeStyle = T.trim; c.lineWidth = 2; for (const r of [4, 9, 13]) { oval(c, 20, 20, r, r * .8); c.stroke(); } },
};
const walls = new Map(), crate = n => { if (!walls.has(n)) walls.set(n, books(PILES[n])); return walls.get(n); };
export function wall(theme, mask, deco) {
  const key = theme + mask + deco;
  if (!walls.has(key)) walls.set(key, make(44, 66, c => {
    const T = THEMES[theme], n = mask & 1, e = mask & 2, s = mask & 4, w = mask & 8, x0 = w ? -1 : 0, x1 = e ? 41 : 40;
    c.translate(2, 2);
    c.fillStyle = T.top; c.fillRect(x0, n ? -1 : 0, x1 - x0, 42);
    c.fillStyle = '#ffffff2b'; if (!n) c.fillRect(x0, 0, x1 - x0, 4); if (!w) c.fillRect(0, 0, 4, 40);
    if (deco) DECO[theme](c, T);
    if (!s) {
      c.fillStyle = T.front; c.fillRect(x0, 40, x1 - x0, 20); c.fillStyle = '#0000002b'; c.fillRect(x0, 52, x1 - x0, 8); c.fillRect(19, 43, 1.5, 9);
      c.fillStyle = T.trim; c.fillRect(x0, 38, x1 - x0, 4);
    }
    c.strokeStyle = INK; c.lineWidth = 2.5; c.lineCap = 'square'; c.beginPath();
    const foot = s ? 40 : 60;
    if (!n) { c.moveTo(0, 0); c.lineTo(40, 0); } if (!s) { c.moveTo(0, 60); c.lineTo(40, 60); }
    if (!w) { c.moveTo(0, 0); c.lineTo(0, foot); } if (!e) { c.moveTo(40, 0); c.lineTo(40, foot); } c.stroke();
  }));
  return walls.get(key);
}

// Ao trocar de aplicativo, o celular pode derrubar a placa de vídeo, e as imagens guardadas somem. Esquecer todas faz
// cada uma ser pintada de novo no próximo uso.
export let age = 0;
export function forget() { walls.clear(); age++; }

// Uma parede ou pilha de livros da célula i, com a base em y.
export function block(c, theme, v, i, mask, x, y) {
  if (v === 1) c.drawImage(wall(theme, mask, !mask || (i % COLS * 7 + (Math.floor(i / COLS) + 1) * 5) % 3 === 0), x, y - 62, 44, 66); else c.drawImage(crate(i % 3), x, y - 53, 44, 56);
}
// A fileira inteira em uma imagem só. Aproveita a tela "e" quando já existe.
export function row(e, j, theme, grid, masks, k) {
  e ??= document.createElement('canvas'); const w = (W + 4) * k, h = 66 * k, c = e.getContext('2d');
  if (e.width !== w || e.height !== h) { e.width = w; e.height = h; } else { c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, w, h); }
  c.setTransform(k, 0, 0, k, 2 * k, 0); for (let x = 0, i = j * COLS; x < COLS; x++, i++) if (grid[i]) block(c, theme, grid[i], i, masks[i], x * CELL - 2, 62);
  return e;
}
// Refaz só o pedaço da fileira em volta da célula i, de onde um livro sumiu.
export function mend(e, i, theme, grid, masks, k) {
  const c = e.getContext('2d'), x = i % COLS, l = x * CELL - 2;
  c.save(); c.beginPath(); c.rect(l, 0, 44, 66); c.clip(); c.clearRect(l, 0, 44, 66);
  for (let n = Math.max(0, x - 1); n < Math.min(COLS, x + 2); n++) { const q = i - x + n; if (grid[q]) block(c, theme, grid[q], q, masks[q], n * CELL - 2, 62); }
  c.restore();
}

const ring = (c, r, w) => { c.lineWidth = w; oval(c, 0, 0, r); c.stroke(); };
// Cada ambiente tem um calçamento e um desenho incrustado próprios.
const PAVE = {
  relogio(c, tint) { for (let y = 0; y < H; y += 80) for (let x = -(y / 40 % 4) * 20; x < W; x += 80) { tint(.055); c.fillRect(x + 1, y + 1, 78, 78); } },
  estufa(c, tint) { for (let j = 0; j * 72 < H + 48; j++) for (let x = j % 2 ? 41.6 : 0; x < W + 48; x += 83.1) { tint(.07); c.beginPath(); for (let k = 0; k < 6; k++) c.lineTo(x + Math.sin(k * Math.PI / 3) * 46, j * 72 + Math.cos(k * Math.PI / 3) * 46); c.fill(); } },
  adega(c, tint) { for (let j = 0; j * 40 <= H; j++) for (let x = j % 2 ? 40 : 0; x <= W; x += 80) { tint(.07); poly(c, [[x, j * 40 - 38], [x + 38, j * 40], [x, j * 40 + 38], [x - 38, j * 40]]); c.fill(); } },
  terraco(c, tint, rnd) { for (let y = 0; y < H; y += 80) for (let x = -60, w; x < W; x += w) { w = 70 + rnd() * 110; tint(.075); c.fillRect(x + 1.5, y + 1.5, w - 3, 77); } c.fillStyle = '#ffffff55'; for (let i = 0; i < 260; i++) { oval(c, rnd() * W, rnd() * H, 1 + rnd() * 2); c.fill(); } },
  cisterna(c, tint) { for (let y = 0; y < H; y += 40) for (let x = 0; x < W; x += 40) { const v = Math.sin(x / 95 + y / 210) + Math.cos(y / 75 - x / 260); c.fillStyle = v > 0 ? `rgba(190,240,255,${v * .035})` : `rgba(0,10,30,${-v * .06})`; c.fillRect(x + 1, y + 1, 38, 38); } },
};
const INLAY = {
  relogio(c, T, rnd) {
    ring(c, 440, 5); ring(c, 424, 1.5); ring(c, 300, 3); ring(c, 150, 3); ring(c, 142, 1);
    for (let i = 0; i < 72; i++) { c.save(); c.rotate(i * Math.PI / 36); c.lineWidth = i % 6 ? 1.5 : 5; c.beginPath(); c.moveTo(0, -424); c.lineTo(0, i % 6 ? -412 : -396); c.stroke(); c.restore(); }
    c.lineWidth = 2; oval(c, 120, -60, 300); c.stroke();
    for (const sx of [-1, 1]) for (let k = 0; k < 2; k++) {
      let x = sx * 520, y = -340 + k * 480; c.fillStyle = '#f2ecff';
      for (let i = 0; i < 6; i++) { const nx = x + sx * (25 + rnd() * 55), ny = y + (rnd() - .4) * 90; c.lineWidth = 1.2; c.beginPath(); c.moveTo(x, y); c.lineTo(nx, ny); c.stroke(); oval(c, x, y, 3.5); c.fill(); x = nx; y = ny; }
      oval(c, x, y, 5); c.fill();
    }
  },
  estufa(c) {
    ring(c, 440, 5); ring(c, 90, 3);
    for (let i = 0; i < 12; i++) {
      c.save(); c.rotate(i * Math.PI / 6); c.lineWidth = 2.5; oval(c, 0, -262, 66, 172); c.stroke(); c.beginPath(); c.moveTo(0, -90); c.lineTo(0, -434); c.lineWidth = 1.2;
      for (let k = 0; k < 5; k++) { const y = -150 - k * 50, w = 44 - Math.abs(k - 2) * 8; c.moveTo(-w, y - 30); c.lineTo(0, y); c.lineTo(w, y - 30); } c.stroke();
      path(c, 'M0 -440Q-16 -462 0 -490Q16 -462 0 -440Z')('#7fae5e88', 0); c.restore();
    }
  },
  adega(c) {
    ring(c, 440, 5); ring(c, 428, 1.5);
    for (let i = 0, r = 428; i < 9; i++, r *= .84) { c.lineWidth = i % 2 ? 1.5 : 3; c.beginPath(); for (let k = 0; k < 4; k++) c.lineTo(Math.cos(i * .22 + k * Math.PI / 2) * r, Math.sin(i * .22 + k * Math.PI / 2) * r); c.closePath(); c.stroke(); }
  },
  terraco(c) {
    for (let i = 0; i < 6; i++) {
      c.save(); c.rotate(i * Math.PI / 3); c.lineWidth = 5; c.beginPath(); c.moveTo(0, 0); c.lineTo(0, -430); c.stroke(); c.lineWidth = 3; c.beginPath();
      for (const [y, l] of [[110, 60], [190, 110], [270, 84], [345, 52]]) { c.moveTo(-l * .87, -y - l * .5); c.lineTo(0, -y); c.lineTo(l * .87, -y - l * .5); } c.stroke(); c.restore();
    }
  },
  cisterna(c) {
    ring(c, 440, 4);
    for (const [x, y, n] of [[-470, -190, 7], [430, 190, 8], [40, -60, 6], [-180, 290, 4], [560, -300, 4]]) for (let i = 1; i <= n; i++) { c.lineWidth = 3.4 - i * .3; oval(c, x, y, i * 40, i * 34); c.stroke(); }
  },
};
// O recorte serve às imagens do tutorial, que não precisam do piso inteiro.
export function floor(theme, k = 2, [x, y, w, h] = [0, 0, W, H]) {
  const T = THEMES[theme];
  return make(w, h, c => {
    c.translate(-x, -y);
    let s = 7; const rnd = () => (s = s * 16807 % 2147483647) / 2147483647;
    const tint = a => { c.fillStyle = `rgba(${rnd() < .5 ? '255,255,255' : '10,0,40'},${rnd() * a})`; };
    c.fillStyle = T.floor; c.fillRect(0, 0, W, H);
    PAVE[theme](c, tint, rnd);
    c.beginPath(); c.rect(0, 0, W, H); c.clip();
    c.translate(W / 2, H / 2); c.strokeStyle = T.inlay; c.globalAlpha = theme === 'relogio' ? .5 : .32;
    INLAY[theme](c, T, rnd);
    c.globalAlpha = .7; c.fillStyle = T.inlay; oval(c, 0, 0, 14); c.fill();
  }, k);
}

// Parede do fundo do salão, acima do piso, com as bandeiras das seis casas. Ocupa de y = -80 a 8.
export function back(theme, k = 2) {
  const T = THEMES[theme], names = Object.keys(HOUSES), bay = W / names.length;
  return make(W, 88, c => {
    c.translate(0, 80);
    c.fillStyle = T.top; c.fillRect(0, -80, W, 24); c.fillStyle = '#ffffff2b'; c.fillRect(0, -80, W, 4);
    c.fillStyle = T.front; c.fillRect(0, -56, W, 56); c.fillStyle = '#17102b30'; c.fillRect(0, -56, W, 56);
    c.fillStyle = '#17102b2b'; for (let j = 0; j < 4; j++) { c.fillRect(0, -44 + j * 14, W, 1.5); for (let x = j % 2 * 20; x < W; x += 40) c.fillRect(x, -44 + j * 14 - 14, 1.5, 14); }
    c.fillStyle = T.trim; c.fillRect(0, -58, W, 4); c.fillStyle = INK; c.fillRect(0, -54, W, 1.5); c.fillRect(0, -1.5, W, 1.5); c.fillStyle = '#17102b38'; c.fillRect(0, 0, W, 8);
    // Pilares separam as bandeiras.
    for (let i = 0; i <= names.length; i++) { const x = Math.max(0, Math.min(W - 18, i * bay - 9)); c.fillStyle = T.top; c.fillRect(x, -60, 18, 60); c.fillStyle = '#ffffff2b'; c.fillRect(x, -60, 4, 60); c.strokeStyle = INK; c.lineWidth = 2.5; c.strokeRect(x, -60, 18, 60); }
    names.forEach((h, i) => flag(c, h, { x: (i + .5) * bay, y: -55, w: 36, calm: true }));
  }, k);
}

// ---------- efeitos de magia ----------
// Os sprites da folha são brancos. Cada um ganha a cor da casa uma única vez e fica guardado num canvas pequeno,
// então desenhar um feitiço custa só algumas cópias de imagem por quadro, mesmo no celular.
const FX = { core: [0, 0, 64], glow: [64, 0, 64], spark: [128, 0, 64], twirl: [192, 0, 64], burst: [256, 0, 64], ring: [320, 0, 64],
  seal: [0, 64, 128], aura: [128, 64, 128], pent: [256, 64, 128] };
let magic = null;
// Avisa quando esta folha chega e toda vez que um mago fica pronto, para as imagens paradas do tutorial se redesenharem.
// Tem then, como uma promessa, mas chama a função mais de uma vez.
export const fxReady = { then(fn) { if (magic) fn(); told.add(fn); onReady(fn); } }; const told = new Set();
if (typeof Image !== 'undefined') { const im = new Image(); im.onload = () => { magic = im; for (const fn of told) fn(); }; im.src = '/magia.png'; }
const tinted = new Map();
// Devolve o sprite name pintado com color (sem cor, fica branco), ou null enquanto a folha ainda não chegou.
// Quem chama desenha a versão antiga, feita por código, nesse meio tempo.
export function fx(name, color = '') {
  if (!magic) return null;
  const key = name + color;
  let e = tinted.get(key);
  if (!e) {
    const [x, y, s] = FX[name];
    e = document.createElement('canvas'); e.width = e.height = s; const c = e.getContext('2d');
    c.drawImage(magic, x, y, s, s, 0, 0, s, s);
    if (color) { c.globalCompositeOperation = 'source-atop'; c.fillStyle = color; c.fillRect(0, 0, s, s); }
    tinted.set(key, e);
  }
  return e;
}
