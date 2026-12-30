// "Como jogar": oito passos com imagens animadas. As cenas de duelo são partidas em miniatura, com as
// regras e o desenho do próprio jogo. Só os magos seguem um roteiro.
import { CELL, COLS, ROWS, HOUSES, PETS, ITEMS } from './shared.js';
import * as art from './art.js';
import { Stage, calm, clamp, ell, pad } from './stage.js';
import { Game } from './game.js';

const $ = s => document.querySelector(s), VW = 480, VH = 270, DT = 1 / 60;
const INK = '#17102b', VOID = '#1d1236', SLATE = '#3d4168', DEEP = '#2a2450', BRASS = '#d9a441', MOON = '#f2ecff', MUTE = '#b9b2dc', DARK = '#241433';
const span = (t, a, b) => clamp((t - a) / (b - a), 0, 1), soft = k => k * k * (3 - 2 * k), names = Object.keys(HOUSES);
const touch = () => document.body.classList.contains('touch');
const rolls = s => () => (s = s * 16807 % 2147483647) / 2147483647;

// ---------- peças desenhadas por cima das cenas ----------
function panel(c, x, y, w, h, r, fill, line = INK, lw = 3) { c.beginPath(); c.roundRect(x, y, w, h, r); c.fillStyle = fill; c.fill(); if (line) { c.strokeStyle = line; c.lineWidth = lw; c.stroke(); } }
function words(c, s, x, y, size, { color = MOON, face = '700 $px Texto', align = 'center', edge = 0 } = {}) {
  c.font = face.replace('$', size); c.textAlign = align; c.lineJoin = 'round';
  if (edge) { c.strokeStyle = INK; c.lineWidth = edge; c.strokeText(s, x, y); } c.fillStyle = color; c.fillText(s, x, y);
}
const TITLE = '600 $px Titulo';
function key(c, x, y, s, down) { panel(c, x, y + 5, 34, 34, 7, '#120a26'); panel(c, x, y + (down ? 4 : 0), 34, 34, 7, down ? BRASS : SLATE); words(c, s, x + 17, y + (down ? 28 : 24), 20, { color: down ? DARK : MOON }); }
function mouse(c, x, y, down) {
  panel(c, x, y, 48, 70, 23, MOON); c.save(); c.clip(); c.fillStyle = down ? BRASS : '#cfc6ea'; c.fillRect(x, y, 24, 30); c.restore();
  c.strokeStyle = INK; c.lineWidth = 2.5; c.beginPath(); c.moveTo(x + 24, y); c.lineTo(x + 24, y + 30); c.moveTo(x, y + 30); c.lineTo(x + 48, y + 30); c.stroke(); c.beginPath(); c.roundRect(x, y, 48, 70, 23); c.stroke();
}
function cross(c, x, y) { for (const [col, lw] of [[INK, 6], ['#fff', 2.5]]) { c.strokeStyle = col; c.lineWidth = lw; ell(c, x, y, 13); c.stroke(); c.beginPath(); for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { c.moveTo(x + a * 7, y + b * 7); c.lineTo(x + a * 20, y + b * 20); } c.stroke(); } }
// side: -1 polegar esquerdo, 1 polegar direito. x e y são a ponta do dedo.
function thumb(c, x, y, side, down) {
  c.save(); c.translate(x, y); c.rotate(-side * .5); if (down) c.scale(.94, .94);
  panel(c, -20, -14, 40, 200, 20, '#a86f4a'); panel(c, -11, -7, 22, 22, [11, 11, 7, 7], '#e3b592', INK, 2); c.restore();
}
const glyph = {}; const GLYPH = k => glyph[k] ??= new Path2D($(`#skills [data-k=${k}] path`).getAttribute('d'));
function icon(c, k, house, x, y, size, color) { c.save(); c.translate(x - size / 2, y - size / 2); c.scale(size / 24, size / 24); c.fillStyle = color; c.fill(k === 'grand' ? art.iconPath[house] : GLYPH(k), k === 'rune' ? 'evenodd' : 'nonzero'); c.restore(); }
// O botão que aparece na partida: barra embaixo no computador, redondo no celular.
function skill(c, k, p, hot) {
  const gold = k === 'grand', spent = gold && !p.g, name = { rune: 'Runa', dash: 'Impulso', grand: HOUSES[p.h].grand }[k], hint = { rune: 'E', dash: 'Espaço', grand: 'Q' }[k];
  const left = clamp(k === 'rune' ? p.cr / 2.2 : k === 'dash' ? p.cd / 2.5 : 0, 0, 1), fill = spent ? DEEP : gold ? BRASS : SLATE, ink = spent ? MUTE : gold ? DARK : MOON;
  if (touch()) {
    const r = gold ? 48 : 43, x = 424, y = 212; ell(c, x, y, hot ? r * .92 : r); c.fillStyle = fill; c.fill(); c.strokeStyle = hot ? '#fff' : INK; c.lineWidth = 4; c.stroke();
    icon(c, k, p.h, x, gold ? y : y - 12, gold ? 44 : 28, ink); if (!gold) words(c, name, x, y + 21, 17);
    if (left) { c.save(); ell(c, x, y, r); c.clip(); c.fillStyle = '#0f0820b0'; c.fillRect(x + r - r * 2 * left, y - r, r * 2 * left, r * 2); c.restore(); }
    return;
  }
  c.font = '700 20px Texto'; const a = c.measureText(name).width, b = c.measureText(hint).width + 18, w = 62 + a + 12 + b, x = (VW - w) / 2, y = hot ? 223 : 219;
  panel(c, x, y, w, 40, [6, 6, 15, 15], fill, hot ? '#fff' : INK); icon(c, k, p.h, x + 26, y + 20, 22, ink); words(c, name, x + 46, y + 27, 20, { color: ink, align: 'left' });
  if (spent) { c.fillStyle = MUTE; c.fillRect(x + 46, y + 20, a, 2.5); }
  if (left) { c.save(); c.beginPath(); c.roundRect(x, y, w, 40, [6, 6, 15, 15]); c.clip(); c.fillStyle = '#0f0820b0'; c.fillRect(x + w * (1 - left), y, w * left, 40); c.restore(); }
  panel(c, x + 58 + a, y + 7, b, 26, 5, DEEP, null); words(c, hint, x + 58 + a + b / 2, y + 27, 20);
}
function strip(c, title, text, y = 0, x = VW / 2) {
  c.font = '600 30px Titulo'; const a = title ? c.measureText(title).width : 0; c.font = '700 20px Texto'; const w = Math.max(a, c.measureText(text).width) + 36, h = title ? 64 : 34;
  panel(c, x - w / 2, y - 4, w, h + 4, [4, 4, 18, 18], '#1d1236d8', null); if (title) words(c, title, x, y + 30, 30, { face: TITLE }); words(c, text, x, y + h - 10, 20);
}

// ---------- duelos em miniatura ----------
const walk = (p, x, y) => { const dx = x - p.x, dy = y - p.y, d = Math.hypot(dx, dy) || 1, k = Math.min(1, d / 26) / d; p.input.dx = d < 2 ? 0 : dx * k; p.input.dy = d < 2 ? 0 : dy * k; };
const face = (p, q, fire = false) => { p.input.a = Math.atan2(q.y - p.y, q.x - p.x); p.input.f = fire; };

class Duel {
  constructor(c, def) {
    Object.assign(this, { c, def, turn: -1, clock: 0, acc: 0, stage: new Stage(c, id => (id === 1 ? 'Você' : this.g.player(id)?.name ?? '')) });
    const z = def.zoom ?? 1; this.stage.setFloor(def.theme, 2, [...def.from, Math.ceil(VW / z), Math.ceil(VH / z)]);
    this.restart();
  }
  restart() {
    const { def } = this, cast = def.cast(++this.turn), g = this.g = new Game(rolls(11 + this.turn)), grid = new Uint8Array(COLS * ROWS);
    Object.assign(this, { t: 0, used: -9 }); def.rows?.forEach((row, j) => [...row].forEach((ch, i) => { if (ch !== '.') grid[(def.cell[1] + j) * COLS + def.cell[0] + i] = ch === '#' ? 1 : 2; }));
    g.buildMap = () => { g.grid = grid; g.spawns = cast.map(() => ({ x: 0, y: 0 })); grid.forEach((v, i) => { if (v === 2) g.crateHp.set(i, 2); }); };
    for (const [name] of cast) g.add(name);
    g.start(); g.phase = 'play'; g.eventNext = g.spawnNext = 1e9; g.drop = () => {};
    g.players.forEach((p, i) => { const [, house, x, y, more] = cast[i]; Object.assign(p, { house, x, y, hp: 100, maxHp: 100, shield: 0, a: i ? Math.PI : 0 }, more); p.input.a = p.a; });
    this.stage.reset(Uint8Array.from(grid)); this.stage.me = 1; this.stage.guide = null; def.setup?.(this, g); this.S = g.snapshot();
  }
  at(s) { return this.t >= s && this.t - DT < s; }
  in(a, b) { return this.t >= a && this.t < b; }
  press(p, k, a) { this.g.pressKey(p, k, a); this.used = this.t; }
  get hot() { return this.t - this.used < .3; }
  advance(dt) {
    dt *= this.def.rate?.(this) ?? 1; this.clock += dt; this.acc += dt;
    while (this.acc >= DT) {
      this.acc -= DT; if (this.t > this.def.len) this.restart();
      this.t += DT; this.def.play(this, this.g, ...this.g.players); this.g.tick(DT); this.S = this.g.snapshot(); this.S.ev.forEach(e => this.stage.event(e));
    }
    return dt;
  }
  frame(dt, k, dpr) {
    const { c, def, stage } = this, z = def.zoom ?? 1, [sx, sy] = def.screen ?? [0, 0], step = this.advance(dt);
    c.setTransform(dpr * k, 0, 0, dpr * k, 0, 0); c.fillStyle = VOID; c.fillRect(0, 0, VW, VH); def.under?.(c, this);
    c.save(); if (def.screen) { c.beginPath(); c.roundRect(...def.screen); c.clip(); }
    const v = stage.view = { s: z * k, x: (sx - def.from[0] * z) * k, y: (sy - def.from[1] * z) * k };
    c.setTransform(dpr * v.s, 0, 0, dpr * v.s, dpr * v.x, dpr * v.y); stage.draw(this.S, this.clock, step, VW * k, VH * k); def.mark?.(c, this); if (def.dark) stage.veil(this.S, this.clock); c.restore();
    c.setTransform(dpr * k, 0, 0, dpr * k, 0, 0); def.over?.(c, this, this.S.p[0]); fade(c, this.t, def.len);
  }
}
class Sketch {
  constructor(c, def) { Object.assign(this, { c, def, t: 0, turn: 0, clock: 0 }); if (def.floor) this.floor = art.floor(...def.floor); }
  frame(dt, k, dpr) {
    this.t += dt; this.clock += dt; if (this.t > this.def.len) { this.t = 0; this.turn++; }
    const { c } = this; c.setTransform(dpr * k, 0, 0, dpr * k, 0, 0); c.fillStyle = VOID; c.fillRect(0, 0, VW, VH); this.def.paint(c, this.t, this); fade(c, this.t, this.def.len);
  }
}
function fade(c, t, len) { const a = Math.max(1 - t / .22, (t - len + .22) / .22); if (a > 0) { c.globalAlpha = Math.min(1, a); c.fillStyle = VOID; c.fillRect(0, 0, VW, VH); c.globalAlpha = 1; } }

const qr = new Image(); qr.src = '/qr.svg';
const drawQr = (c, x, y, s) => { c.fillStyle = '#fff'; c.fillRect(x, y, s, s); if (qr.complete && qr.naturalWidth) c.drawImage(qr, x, y, s, s); };
const HOUSE_ORDER = ['mare', 'brasa', 'eclipse', 'raiz', 'vento', 'quartzo'], PET_ORDER = ['dragao', 'sapo', 'coruja', 'raposa', 'lesma', 'gralha'];

const SCENES = {
  entrar: { len: 8.2, still: 2, floor: ['relogio', 2, [560, 200, VW, VH]], paint(c, t, sketch) {
    const seat = (x, y, s, name, id) => { c.save(); c.translate(x, y); c.scale(s, s); c.fillStyle = '#0f082066'; ell(c, 0, 2, 19, 7); c.fill(); art.wizard(c, { house: null, a: .5, t: sketch.clock, seed: id }); c.restore(); if (name) words(c, name, x, y + 26, 20); };
    const arrive = span(t, 5.1, 5.45), pop = arrive ? 1.15 * (1 + Math.sin(arrive * Math.PI) * .25) * Math.min(1, arrive * 3) : 0;
    c.drawImage(sketch.floor, 0, 0, VW, VH); c.fillStyle = '#1d1236a8'; c.fillRect(0, 0, VW, VH);
    c.fillStyle = '#5e3f2a'; c.fillRect(0, 230, VW, 40); c.fillStyle = '#80583b'; c.fillRect(0, 230, VW, 9); c.fillStyle = INK; c.fillRect(0, 227, VW, 3);
    panel(c, 138, 196, 52, 32, 0, '#2f3357'); panel(c, 104, 218, 120, 14, 6, SLATE);
    panel(c, 16, 14, 296, 190, 12, SLATE); panel(c, 27, 25, 274, 168, 4, VOID, INK, 2.5);
    words(c, 'Duelo em Umbravale', 40, 56, 28, { face: TITLE, align: 'left' }); drawQr(c, 40, 72, 108);
    seat(193, 150, 1.15, 'Nêmora', 2); if (pop) seat(262, 150, pop, 'Lia', 1); else { c.globalAlpha = .22; seat(262, 150, 1.15, '', 0); c.globalAlpha = 1; }
    if (arrive > 0 && arrive < 1) { c.strokeStyle = BRASS; c.lineWidth = 6 * (1 - arrive); ell(c, 262, 128, 20 + arrive * 34); c.stroke(); }
    const scan = t < 2.7;
    if (scan) { const a = soft(span(t, .4, .9)) * (1 - span(t, 2.4, 2.7)); c.globalAlpha = a * .22; c.fillStyle = BRASS; c.beginPath(); c.moveTo(356, 122); c.lineTo(148, 72); c.lineTo(148, 180); c.fill(); c.globalAlpha = 1; }
    panel(c, 350, 8, 116, 236, 19, DEEP); c.save(); c.beginPath(); c.roundRect(359, 22, 98, 208, 8); c.clip();
    if (scan) {
      c.fillStyle = '#343a63'; c.fillRect(359, 22, 98, 208); drawQr(c, 372, 90, 72);
      const g = 60 - soft(span(t, .5, 1.3)) * 18, on = t > 1.3; c.strokeStyle = on ? BRASS : MOON; c.lineWidth = 4; c.lineCap = 'round'; c.beginPath();
      for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { const x = 408 + a * g, y = 126 + b * g; c.moveTo(x - a * 14, y); c.lineTo(x, y); c.lineTo(x, y - b * 14); } c.stroke();
      if (on) { panel(c, 363, 186, 90, 32, 16, BRASS, null); words(c, 'Abrir link', 408, 208, 19, { color: DARK }); }
    } else if (t < 5.1) {
      c.fillStyle = VOID; c.fillRect(359, 22, 98, 208); words(c, 'Seu nome', 367, 62, 19, { color: MUTE, align: 'left' }); panel(c, 367, 72, 82, 34, 5, DEEP, SLATE, 2);
      const s = 'Lia'.slice(0, Math.floor(span(t, 3, 4.2) * 3.99)); words(c, s + (t * 2 % 1 < .5 ? '|' : ''), 375, 96, 20, { align: 'left' });
      const down = t > 4.75; panel(c, 367, down ? 125 : 122, 82, 56, [5, 5, 15, 15], down ? '#eebc5c' : BRASS, null); words(c, 'Entrar', 408, down ? 149 : 146, 20, { color: DARK }); words(c, 'no salão', 408, down ? 170 : 167, 20, { color: DARK });
    } else { c.fillStyle = VOID; c.fillRect(359, 22, 98, 208); seat(408, 146, 1.6, '', 1); words(c, 'Lia', 408, 182, 24); words(c, 'Pronto', 408, 206, 20, { color: MUTE }); }
    c.restore(); if (t > 4.2 && t < 5.4) { const k = soft(span(t, 4.2, 4.7)) - soft(span(t, 5, 5.4)); thumb(c, 416 + (1 - k) * 60, 162 + (1 - k) * 120, 1, t > 4.75 && t < 5); }
  } },

  casa: { len: 5.6, still: 4.4, paint(c, t, sketch) {
    const h = HOUSE_ORDER[sketch.turn % 6], H = HOUSES[h], i = names.indexOf(h), done = span(t, 3, 3.35), spin = 1 - (1 - span(t, .4, 3)) ** 3, r = 114, x0 = 136, y0 = 135;
    c.strokeStyle = BRASS; c.lineWidth = 6; ell(c, x0, y0, r); c.stroke();
    names.forEach((k, j) => { const a = j * Math.PI / 3 - Math.PI / 2; c.globalAlpha = k === h ? 1 : 1 - done * .78; icon(c, 'grand', k, x0 + Math.cos(a) * r * .75, y0 + Math.sin(a) * r * .75, 34 * (k === h ? 1 + done * .45 : 1), HOUSES[k].color); }); c.globalAlpha = 1;
    c.save(); c.translate(x0, y0); c.rotate(spin * (4 * Math.PI + i * Math.PI / 3)); c.beginPath(); c.moveTo(0, -r * .56); c.lineTo(8, 0); c.lineTo(-8, 0); c.closePath(); c.fillStyle = BRASS; c.fill(); ell(c, 0, 0, 8); c.fill(); c.restore();
    if (done > 0 && done < 1) { c.strokeStyle = H.color; c.lineWidth = 8 * (1 - done); ell(c, 362, 150, 40 + done * 70); c.stroke(); }
    c.save(); c.translate(362, 200 - Math.sin(done * Math.PI) * 12); c.scale(1.9, 1.9); c.fillStyle = '#0f082066'; ell(c, 0, 2, 19, 7); c.fill(); art.wizard(c, { house: done ? h : null, a: done ? .4 : 2.7, t: sketch.clock, seed: 1, flash: done > 0 && done < .4 }); c.restore();
    c.globalAlpha = done; words(c, `Casa ${H.name}`, 362, 54, 44, { face: TITLE, color: H.color }); words(c, H.grand, 362, 246, 22); c.globalAlpha = 1;
  } },

  teclado: { len: 6.4, still: .95, theme: 'relogio', from: [540, 300], zoom: .9, cell: [13, 7], rows: ['##...........##', '#.............#', '...............', '...............', '...............', '...............', '......bb.......', '#.....bbb.....#'],
    cast: () => [['Você', 'eclipse', 715, 410], ['Turíbio', 'brasa', 985, 430]],
    play(d, g, me, foe) {
      const s = d.t % 3.2; [me.input.dx, me.input.dy] = s < .3 ? [0, 0] : s < 1.05 ? [1, 0] : s < 1.5 ? [0, 1] : s < 2.25 ? [-1, 0] : s < 2.7 ? [0, -1] : [0, 0];
      walk(foe, 985, 432 + Math.sin(d.t * 1.7) * 34); face(foe, me); face(me, foe, (s > .45 && s < 1.5) || (s > 1.9 && s < 2.9));
      d.stage.guide = { a: me.input.a, k: me.input.f ? .95 : .5 };
    },
    over(c, d) {
      const [me, foe] = d.g.players, { dx, dy, f } = me.input; cross(c, (foe.x - 540) * .9, (foe.y - 318) * .9);
      words(c, 'Anda', 74, 174, 20, { edge: 5 }); key(c, 57, 184, 'W', dy < -.5); key(c, 18, 224, 'A', dx < -.5); key(c, 57, 224, 'S', dy > .5); key(c, 96, 224, 'D', dx > .5);
      words(c, 'Mira e atira', 466, 174, 20, { edge: 5, align: 'right' }); mouse(c, 410, 188, f);
    } },

  polegares: { len: 7.2, still: 5.45, theme: 'estufa', from: [500, 300], zoom: .64, screen: [30, 20, 420, 230, 12], cell: [12, 7], rows: ['.................', '..#..............', '.#...........bb..', '..............b..', '.................', '.................', '.................', '.................', '.................'],
    cast: () => [['Você', 'raiz', 690, 500], ['Nêmora', 'mare', 885, 480], ['Basílio', 'quartzo', 880, 630]],
    setup(d) { Object.assign(d, { stick: [0, 0], pull: [0, 0], aiming: false, tap: false }); },
    // 2,4 a 4,6 s: toques rápidos, cada um um tiro automático. Depois, duas miras de arrastar e soltar.
    play(d, g, me, a, b) {
      const s = d.t, k = d.stick = s < .4 ? [0, 0] : s < 1.1 ? [.9, -.3] : s < 1.8 ? [-.6, .8] : s < 2.3 ? [0, 0] : s < 5.2 ? [Math.sin((s - 2.3) * 2.4) * .4, Math.cos((s - 2.3) * 2.4) * -.7] : s < 6.4 ? [-.55, -.15] : [0, 0];
      [me.input.dx, me.input.dy] = k; me.input.f = false;
      const taps = [2.7, 3.3, 3.9], drags = [[4.75, 5.6], [5.85, 6.5]], drag = drags.find(([x, y]) => s >= x && s < y);
      d.tap = taps.some(x => s >= x - .1 && s < x + .06);
      for (const x of taps) if (d.at(x)) d.press(me, 'shot', Math.atan2(a.y - me.y, a.x - me.x));
      for (const [, y] of drags) if (d.at(y)) d.press(me, 'shot', me.input.a);
      d.aiming = !!drag;
      if (drag) {
        // O dedo começa um pouco ao lado e acerta a direção antes de soltar.
        const off = .55 * (1 - soft(span(s, drag[0], drag[0] + .55))), grow = soft(span(s, drag[0], drag[0] + .15));
        me.input.a = Math.atan2(b.y - me.y, b.x - me.x) + off; d.pull = [Math.cos(me.input.a) * .95 * grow, Math.sin(me.input.a) * .95 * grow];
      } else { d.pull = [0, 0]; if (s > 2.4 && s < 4.6) me.input.a = Math.atan2(a.y - me.y, a.x - me.x); else if (k[0]) me.input.a = Math.atan2(k[1], k[0]); }
      d.stage.guide = drag ? { a: me.input.a, k: 1 } : null;
      walk(a, 885, 484 + Math.sin(s * 1.5) * 14); face(a, me); walk(b, 880 + Math.sin(s * 1.3) * 26, 630); face(b, me);
    },
    under(c) { panel(c, 6, 6, 468, 258, 36, DEEP); },
    over(c, d) {
      const at = (x, y, [kx, ky], gold, on) => { c.save(); c.translate(x, y); c.scale(.6, .6); pad(c, 0, 0, kx, ky, gold ? BRASS : MOON, on); c.restore(); return [x + kx * 27, y + ky * 27]; };
      for (const [k, x, y, r] of [['dash', 332, 219, 18], ['rune', 347, 170, 18], ['grand', 395, 133, 21]]) { ell(c, x, y, r); c.fillStyle = k === 'grand' ? BRASS : SLATE; c.fill(); c.strokeStyle = INK; c.lineWidth = 1.5; c.stroke(); icon(c, k, 'raiz', x, y, r, k === 'grand' ? DARK : MOON); }
      const moving = Math.hypot(...d.stick) > .1, down = d.aiming || d.tap, l = at(85, 195, d.stick, false, moving), r = at(395, 195, d.pull, true, down), s = d.t;
      c.strokeStyle = INK; c.lineWidth = 2.5; c.beginPath(); c.roundRect(30, 20, 420, 230, 12); c.stroke();
      thumb(c, l[0] - 2, l[1] + 8 + (s < .4 ? (1 - soft(s / .4)) * 60 : 0), -1, moving); const out = 1 - soft(span(s, 2, 2.4)) + soft(span(s, 6.6, 7)); if (out < 1) thumb(c, r[0] + 2 + out * 40, r[1] + 8 + out * 90, 1, down);
      strip(c, '', s < 2.1 ? 'Polegar esquerdo: anda' : s < 4.6 ? 'Toque rápido: tiro automático' : 'Arraste para mirar e solte', 22);
    } },

  impulso: { len: 5, still: 1.94, theme: 'terraco', from: [560, 330], cell: [14, 8], rows: ['##..........##', '#............#', '..............', '..............', '..............', '..............'],
    cast: () => [['Você', 'mare', 655, 475], ['Turíbio', 'brasa', 960, 450]], setup(d) { d.ghosts = []; },
    rate: d => (d.in(1.84, 2.06) ? .2 : 1),
    play(d, g, me, foe) {
      face(foe, me, d.in(.3, .34) || d.in(1.58, 1.62)); face(me, foe, d.in(2.4, 3.3));
      if (d.at(1.86)) d.press(me, 'dash');
      if (g.clock < me.dashUntil && Math.round(d.t * 60) % 2 === 0) d.ghosts.push({ x: me.x, y: me.y, a: me.a, t: d.t });
      if (d.at(2)) d.stage.texts.push({ x: me.x - 62, y: me.y - 92, s: 'Sem dano', t: 0, col: '#d5f3ff' });
      walk(foe, 960, 450); if (d.t > 3.4) walk(me, 655, 475);
    },
    mark(c, d) { for (const o of d.ghosts) { const k = 1 - (d.t - o.t) / .3; if (k <= 0) continue; c.save(); c.globalAlpha = k * .4; c.translate(o.x, o.y + 9); c.scale(1.08, 1.08); art.wizard(c, { house: 'mare', a: o.a, t: d.clock, seed: 1 }); c.restore(); } },
    over(c, d, p) { skill(c, 'dash', p, d.hot); } },

  runa: { len: 4.8, still: 1.9, theme: 'adega', from: [540, 330], zoom: .95, cell: [13, 8], rows: ['##...........##', '......bbb......', '...............', '...............', '...............', '.....bb..b.....', '##...........##'],
    cast: () => [['Você', 'raiz', 620, 470], ['Turíbio', 'brasa', 1000, 465]],
    play(d, g, me, foe) {
      if (d.t < .95) walk(me, 790, 470); else if (d.t < 2.6) walk(me, 625, 475); else me.input.dx = me.input.dy = 0;
      if (d.at(.95)) d.press(me, 'rune'); if (d.in(1, 2.4)) walk(foe, 836, 468); else if (d.t > 2.7) walk(foe, 985, 500); face(foe, me); face(me, foe, d.in(2.9, 3.7)); if (d.in(.95, 1.7)) me.input.a = Math.PI;
    },
    over(c, d, p) { skill(c, 'rune', p, d.hot); } },

  grande: { len: 4, still: 1.7, dark: true, theme: 'cisterna', from: [500, 330], zoom: .8, cell: [12, 8], rows: ['.........b....#.', '........bb....#.', '................', '................', '................', '................', '................', '..#...........#.', '..#...........#.'],
    cast: n => { const h = HOUSE_ORDER[n % 6], [a, b] = names.filter(k => k !== h); return [['Você', h, 690, 510], ['Turíbio', a, 960, 422], ['Quitéria', b, 925, 584]]; },
    play(d, g, me, a, b) {
      const night = me.house === 'eclipse'; if (d.at(.7)) d.press(me, 'grand');
      walk(a, 960 + Math.sin(d.t * 2) * 12, 422); walk(b, 925 - Math.sin(d.t * 2) * 14, 584); face(a, me); face(b, me); face(me, a, night && d.t > 1.7);
      if (night) { walk(me, 690 + span(d.t, .8, 2.2) * 80, 510 - span(d.t, .8, 2.2) * 30); a.input.a = d.t * 3; d.stage.me = d.t > 1.5 ? 2 : 1; }
    },
    over(c, d, p) { skill(c, 'grand', p, d.hot); if (d.stage.me === 2) strip(c, '', 'O rival só enxerga isto', 0, 150); else words(c, HOUSES[p.h].grand, 24, 40, 36, { face: TITLE, color: HOUSES[p.h].color, edge: 6, align: 'left' }); } },

  livros: { len: 5.4, still: 2.2, theme: 'estufa', from: [560, 330], cell: [14, 8], rows: ['##..........##', '#......bb....#', '......bbb.....', '......bb......', '.......b......', '..............', '##..........##'],
    cast: () => [['Você', 'quartzo', 660, 460, { hp: 60 }], ['Turíbio', 'brasa', 985, 530]],
    setup(d, g) { g.rng = () => .1; g.drop = (x, y) => Game.prototype.drop.call(g, x, y, PET_ORDER[d.turn % 6]); },
    play(d, g, me, foe) {
      face(foe, me); if (d.t < 1.3) face(me, { x: 820, y: 460 }, d.in(.35, .8)); else if (!me.pet) { walk(me, 822, 460); me.input.a = 0; } else { walk(me, 715, 528); face(me, foe, d.t > 2.8 && d.t < 4.4); }
      walk(foe, 985, 534 + Math.sin(d.t * 1.6) * 16);
    },
    over(c, d) { const pet = d.g.players[0].pet; if (pet) strip(c, '', `${PETS[pet.type].name}: ${PETS[pet.type].text}`, VH - 36); } },

  vencer: { len: 7, still: 1.9, theme: 'relogio', from: [480, 300], zoom: .75, cell: [12, 7], rows: ['.................', '.bb..............', '..............b..', '.................', '.................', '.................', '.................', '..bb.............', '.........b.......'],
    cast: () => [['Você', 'vento', 690, 500], ['Turíbio', 'brasa', 900, 515, { hp: 24 }], ['Nêmora', 'mare', 1070, 620, { hp: 12 }]],
    play(d, g, me, a, b) {
      g.safe = .58 - span(d.t, 0, 3.4) * .2; walk(me, 690 + Math.sin(d.t * 1.8) * 24, 505 + Math.cos(d.t * 1.8) * 26); face(me, a, d.in(2.6, 4.5)); walk(a, 895, 515 + Math.sin(d.t * 2.1) * 28); face(a, me, d.in(.7, 1.4)); face(b, a); walk(b, 1068, 618);
      if (g.phase === 'over') { d.won ??= d.t; for (const s of [0, .35, .7, 1.05]) if (d.at(d.won + s + DT)) d.stage.burst(700 + s * 190, 420 - (s * 100 % 60), 26, [BRASS, '#fff', HOUSES.vento.color], 260, 1, 7); }
    },
    setup(d) { d.won = undefined; },
    over(c, d) { if (d.won) { const k = soft(span(d.t, d.won + .15, d.won + .5)); c.globalAlpha = k; words(c, 'Você venceu o duelo', VW / 2, 66 - k * 10, 46, { face: TITLE, edge: 8 }); c.globalAlpha = 1; } else if (d.t > .3) strip(c, 'O salão está desabando', 'Corra para o centro'); } },
};

// ---------- exibição: só anima o que está na tela ----------
const views = [...document.querySelectorAll('#guide [data-scene]')].map(cv => ({ cv, c: cv.getContext('2d'), def: SCENES[cv.dataset.scene], on: false, run: null, w: 0 }));
let paused = calm, last = 0, raf = 0;
export { views };   // os testes conferem as cenas por aqui
function paint(v, dt) { v.run ??= new (v.def.play ? Duel : Sketch)(v.c, v.def); v.run.frame(dt, v.w / VW, v.dpr); }
// Parada, a imagem mostra o momento que melhor explica o passo.
function hold(v) { if (!v.run) { paint(v, 0); while (v.run.t < v.def.still) paint(v, 1 / 30); } else paint(v, 0); }
function loop(now) {
  const dt = Math.min(.05, (now - last) / 1000), live = views.filter(v => v.on && v.w); last = now; raf = 0;
  if (paused || !live.length) return;
  for (const v of live) paint(v, dt);
  raf = requestAnimationFrame(loop);
}
function wake() { if (paused) for (const v of views) { if (v.on && v.w) hold(v); } else if (!raf) { last = performance.now(); raf = requestAnimationFrame(loop); } }
function label() { $('#still').textContent = paused ? 'Animar imagens' : 'Pausar imagens'; }
$('#still').onclick = () => { paused = !paused; label(); wake(); };

const go = (sel, focus) => { $(sel).scrollIntoView({ behavior: calm ? 'auto' : 'smooth', block: 'start' }); $(focus)?.focus({ preventScroll: true }); };
$('#learn').onclick = () => go('#guide', '#guideTitle');
$('#back').onclick = $('#top').onclick = () => go('#front', $('#join').hidden ? '#learn' : '#name');
// No meio do tutorial, um botão flutuante leva de volta ao salão. Ele some no último passo, onde já há um.
const lobby = $('#lobby'), guide = $('#guide');
let near = false;
const float = () => document.body.classList.toggle('inguide', lobby.scrollTop > guide.offsetTop + 120 && !near);
lobby.addEventListener('scroll', float, { passive: true });
new IntersectionObserver(([e]) => { near = e.isIntersecting; float(); }, { root: lobby }).observe($('#back'));

const el = (tag, text) => { const e = document.createElement(tag); if (text != null) e.textContent = text; return e; };
const picture = (w, h, draw) => { const e = el('canvas'); e.width = w * 2; e.height = h * 2; const c = e.getContext('2d'); c.scale(2, 2); draw(c); return e; };
for (const [k, h] of Object.entries(HOUSES)) {
  const li = el('li'), text = el('p'); text.append(el('b', h.name), ` ${h.passive} `, el('b', h.grand), `: ${h.grandText[0].toLowerCase()}${h.grandText.slice(1)}`);
  li.append(picture(48, 60, c => { c.translate(19, 54); c.scale(.8, .8); art.wizard(c, { house: k, a: .4, t: 1, seed: 1 }); }), text); $('#houses').append(li);
}
for (const [k, v] of Object.entries({ ...PETS, ...ITEMS })) { const li = el('li'), text = el('p'); text.append(el('b', v.name), ` ${v.text}`); li.append(picture(48, 48, c => { c.translate(24, 25); art.thing(c, k, 1); }), text); $('#codex').append(li); }
fetch('/endereco').then(r => r.text()).catch(() => location.origin).then(url => { for (const e of document.querySelectorAll('.address')) e.textContent = url; });

label();
art.fxReady.then(() => { if (paused) wake(); });
const seen = new IntersectionObserver(list => { for (const e of list) views.find(v => v.cv === e.target).on = e.isIntersecting; wake(); }, { root: $('#lobby'), rootMargin: '60px 0px' });
const sized = new ResizeObserver(list => {
  for (const e of list) { const v = views.find(x => x.cv === e.target), w = e.contentRect.width; v.w = w; v.dpr = Math.min(2, devicePixelRatio || 1); v.cv.width = Math.round(w * v.dpr); v.cv.height = Math.round(w * v.dpr * VH / VW); }
  if (paused) wake();
});
Promise.all([...document.fonts].map(f => f.load())).catch(() => {}).then(() => { for (const v of views) { sized.observe(v.cv); seen.observe(v.cv); } });
