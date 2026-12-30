// Desenha o salão e tudo o que acontece nele. A partida e as imagens do tutorial usam este mesmo código.
import { W, H, CELL, COLS, ROWS, HOUSES, PETS, ITEMS, TEAMS, aimReach, boltRange } from './shared.js';
import * as art from './art.js';
import { CURSES, woes } from './curses.js';

export const calm = matchMedia('(prefers-reduced-motion:reduce)').matches;
export const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export const ell = (c, x, y, a, b = a) => { c.beginPath(); c.ellipse(x, y, a, b, 0, 0, 7); };
const WOE = Object.fromEntries(Object.entries(CURSES).map(([k, w]) => [k, new Path2D(w.icon)]));
// Até onde um mago enxerga no escuro ou na névoa. Zero quer dizer que enxerga tudo.
export const fog = (S, p) => (p.fx.escuro ? 150 : S.e?.type === 'nevoa' && S.e.on ? 210 : 0);

export const REACH = 46;   // raio do direcional de toque
export function pad(c, x, y, kx, ky, color, on, part) {
  const l = Math.max(1, Math.hypot(kx, ky));
  c.save(); c.globalAlpha = on ? 1 : .55; c.translate(x, y);
  art.piece(c, part, 'base', [-53, -53, 106, 106], c => { c.fillStyle = '#1d123655'; ell(c, 0, 0, REACH + 4); c.fill(); c.strokeStyle = '#ffffff90'; c.lineWidth = 2.5; c.stroke(); });
  c.translate(kx / l * REACH, ky / l * REACH); art.piece(c, part, 'dedo' + color, [-22, -22, 44, 44], c => { ell(c, 0, 0, 21); c.fillStyle = color; c.fill(); }); c.restore();
}

const TEAM_ICON = TEAMS.map(t => t && new Path2D(t.icon));
const BOOM = { runa: ['#ffe08a', '#fff', '#c59bff'], cinza: ['#ff7a3c', '#ffd27a'], raiz: ['#93c94f', '#d9f0a0'], estrela: ['#fff6c9', '#8fd6ff'] };
const ZONE = { cinza: '#ff7a3c', raiz: '#a5dd5a', estrela: '#fff0a8' };

export class Stage {
  // label(id) devolve o nome exibido sobre o mago. onStep avisa cada passo do mago "me".
  // quick: pontos da tela por unidade do salão. Acima de zero, a partida copia peças guardadas em vez de refazer as curvas.
  // sparks: fração das faíscas, menor em aparelho lento. badges: mostra sobre cada mago o símbolo do que o atrapalha.
  constructor(c, label, onStep = () => {}) {
    Object.assign(this, { c, label, onStep, avatar: () => undefined, me: 0, guide: null, theme: '', lite: false, badges: false, view: { s: 1, x: 0, y: 0 }, quick: 0, sparks: calm ? 1 / 3 : 1, rows: [], age: art.age });
    this.reset(new Uint8Array(COLS * ROWS));
  }
  reset(grid) {
    this.part?.free(); this.part = undefined;
    Object.assign(this, { grid, parts: [], texts: [], walk: new Map(), trail: new Map(), flash: new Map(), ready: [], cast: new Set(), ghost: {}, thrust: {} });
    const at = (x, y) => x >= 0 && y >= 0 && x < COLS && y < ROWS && grid[y * COLS + x] === 1;
    this.masks = grid.map((v, i) => { const x = i % COLS, y = Math.floor(i / COLS); return v === 1 ? at(x, y - 1) | at(x + 1, y) << 1 | at(x, y + 1) << 2 | at(x - 1, y) << 3 : 0; });
  }
  setFloor(theme, k, box = [0, 0, W, H]) { Object.assign(this, { theme, k, box, floor: art.floor(theme, k, box), back: box[2] === W ? art.back(theme, k) : null, ready: [] }); }
  // Folhas de peças e fileiras, prontas antes do duelo. Só refaz se a nitidez aumentar.
  prints(S) {
    const k = clamp(Math.ceil(this.quick * 2.4) / 2, 1, 4);
    if (!S || !this.quick || k <= this.part?.k) return;
    this.part?.free(); this.part = art.print(k);
    art.warm(this.part, S.p.map(p => ({ h: p.h, id: p.id, name: this.label(p.id), avatar: this.avatar(p.id) }))); for (let j = 0; j < ROWS; j++) this.row(j);
  }
  row(j) {
    if (!this.ready[j]) { this.ready[j] = true; this.rows[j] = art.row(this.rows[j], j, this.theme, this.grid, this.masks, this.k); }
    return this.rows[j];
  }

  // ---------- efeitos ----------
  burst(x, y, n, colors, sp = 160, life = .5, size = 4) {
    if (document.hidden) return;
    for (let i = 0; i < n * this.sparks; i++) { const a = Math.random() * 7, v = sp * (.3 + Math.random()); this.parts.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, t: 0, life: life * (.6 + Math.random() * .8), size: size * (.5 + Math.random()), col: colors[i % colors.length] }); }
  }
  // Um sprite de magia que cresce de s0 a s1 e some em life segundos. Sem a folha de efeitos, não aparece.
  glint(x, y, name, col, s0, s1, life, spin = 0) {
    if (document.hidden || !art.fx(name)) return;
    this.parts.push({ x, y, vx: 0, vy: 0, t: 0, life, spr: name, col, s0, s1, spin: calm ? 0 : spin, rot: Math.random() * 7 });
  }
  event({ k, x, y, ...e }) {
    if (k === 'crate') { this.grid[e.i] = 0; const j = Math.floor(e.i / COLS); if (this.ready[j]) art.mend(this.rows[j], e.i, this.theme, this.grid, this.masks, this.k); this.burst(x, y, 14, art.bookColors, 170, .6, 7); }
    if (k === 'crack') this.burst(x, y, 4, art.bookColors.slice(0, 2), 100, .35);
    if (k === 'puff') { this.burst(x, y, 5, [HOUSES[e.h].color], 90, .3); this.glint(x, y - 8, 'burst', HOUSES[e.h].color, 16, 46, .28, 4); }
    if (k === 'hit') { this.flash.set(e.id, performance.now() + 90); this.glint(x, y - 22, 'burst', '', 20, 62, .25, 5); if (!document.hidden) this.texts.push({ x, y: y - 50, s: '-' + e.n, t: 0, col: e.id === this.me ? '#ff8d80' : '#fff' }); }
    if (k === 'shield') { this.burst(x, y - 12, 12, ['#d5f3ff', '#fff'], 190, .4); this.glint(x, y - 20, 'ring', '#d5f3ff', 40, 96, .35); }
    if (k === 'dash') this.burst(x, y, 8, ['#ffffff90'], 70, .35, 6);
    if (k === 'boom') {
      this.burst(x, y, 26, BOOM[e.kind], e.r * 2.6, .5, 8);
      if (art.fx('ring')) { this.glint(x, y, 'ring', BOOM[e.kind][0], e.r * .9, e.r * 2.5, .38); this.glint(x, y, 'burst', BOOM[e.kind][1], e.r * .6, e.r * 1.7, .3, 3); }
      else this.parts.push({ x, y, vx: 0, vy: 0, t: 0, life: .3, ring: e.r, col: BOOM[e.kind][0] });
    }
    if (k === 'grand') { this.thrust[e.h] = 'longo'; this.burst(x, y, 40, [HOUSES[e.h].color, '#fff'], 360, .8, 8); this.glint(x, y - 10, 'aura', HOUSES[e.h].color, 60, 300, .7, 2); this.glint(x, y - 10, 'pent', HOUSES[e.h].color, 40, 190, .6, -3); }
    if (k === 'ko') this.burst(x, y, 34, ['#fff', '#d9a441', '#b9b2dc'], 240, 1, 7);
  }

  // ---------- desenho ----------
  // O contexto já chega transformado por view. w e h: tamanho visível, em pixels da página.
  draw(S, t, dt, w, h) {
    const { c } = this; if (this.age !== art.age) { this.part?.free(); Object.assign(this, { age: art.age, part: undefined, rows: [] }); this.setFloor(this.theme, this.k, this.box); }
    this.prints(S);
    c.save(); c.beginPath(); c.rect(0, -80, W, H + 80); c.clip();
    c.drawImage(this.floor, ...this.box); if (this.back && this.view.y > -8 * this.view.s) c.drawImage(this.back, 0, -80, W, 88);
    if (S) { this.world(S, t, dt, w, h); this.effects(dt); }
    c.restore();
  }

  world(S, t, dt, w, h) {
    const { c, view, grid, part } = this;
    const seen = { l: -view.x / view.s - 60, r: (w - view.x) / view.s + 60, t: -view.y / view.s - 60, b: (h - view.y) / view.s + 80 };
    const off = (x, y) => x < seen.l || x > seen.r || y < seen.t || y > seen.b;
    if (S.e?.type === 'gelo' && S.e.on) { c.fillStyle = '#c9ecff40'; c.fillRect(0, 0, W, H); }
    for (const [, x, y, rad, house, k] of S.r) {
      const col = HOUSES[house].color; c.save(); c.translate(x, y); c.globalAlpha = .16 + k * .2; c.fillStyle = col; ell(c, 0, 0, rad); c.fill();
      c.globalAlpha = .9; c.strokeStyle = col; c.lineWidth = 3; ell(c, 0, 0, rad); c.stroke(); ell(c, 0, 0, rad * k); c.stroke();
      const seal = art.fx('seal', col);
      if (seal) { c.save(); c.rotate(calm ? 0 : -t * .8); c.globalCompositeOperation = 'lighter'; c.globalAlpha = .55 + k * .45; const z = rad * 2.3; c.drawImage(seal, -z / 2, -z / 2, z, z); c.restore(); }
      c.rotate(t * 2); c.scale(1.6, 1.6); c.translate(-12, -12); art.piece(c, part, 'icone' + house, [0, 0, 24, 24], c => { c.fillStyle = '#fff'; c.fill(art.iconPath[house]); }); c.restore();
    }
    for (const [, x, y, rad, kind, k] of S.z) {
      const col = ZONE[kind];
      c.globalAlpha = .25; c.fillStyle = col; ell(c, x, y, rad * Math.max(.05, k)); c.fill(); c.globalAlpha = 1; c.strokeStyle = col; c.lineWidth = 3; c.setLineDash([12, 8]); ell(c, x, y, rad); c.stroke(); c.setLineDash([]);
    }
    for (const [id, x, y, type, left] of S.i) {
      if (off(x, y) || (left < 4 && t * 6 % 2 < .8)) continue;
      const pet = PETS[type], bad = ITEMS[type]?.good === false, bob = bad ? 0 : Math.sin(t * 3 + id) * 3;
      c.save(); c.translate(x, y + 3); if (!bad) art.halo(c, !!pet, t, part);
      c.translate(0, bob - 3); c.scale(1.35, 1.35); art.thing(c, type, t + id, part); c.restore();
    }
    for (const [, x, y, rad] of S.w) { c.strokeStyle = '#41b0ea'; c.lineWidth = 26; c.globalAlpha = .5; ell(c, x, y, rad); c.stroke(); c.globalAlpha = 1; c.strokeStyle = '#e8f8ff'; c.lineWidth = 5; ell(c, x, y, rad + 10); c.stroke(); }
    this.aimLane(S);

    const list = [], l = Math.max(-2, Math.floor(seen.l)), r = Math.min(W + 2, Math.ceil(seen.r));
    if (this.quick) { for (let j = 0; j < ROWS; j++) if (r > l && !off(l + 1, j * CELL + 20)) list.push([(j + 1) * CELL, j]); }
    else for (let i = 0; i < grid.length; i++) if (grid[i] && !off(i % COLS * CELL + 20, Math.floor(i / COLS) * CELL + 20)) list.push([(Math.floor(i / COLS) + 1) * CELL, i]);
    for (const p of S.p) if (p.al) list.push([p.y + 12, p]);
    list.sort((a, b) => a[0] - b[0]);
    for (const [y, o] of list) {
      if (typeof o !== 'number') { this.mage(o, t, dt); if (this.badges && o.id !== this.me && !o.fx.veu) this.badge(o, woes(S, o), 10); continue; }
      if (this.quick) c.drawImage(this.row(o), (l + 2) * this.k, 0, (r - l) * this.k, 66 * this.k, l, y - 62, r - l, 66);
      else art.block(c, this.theme, grid[o], o, this.masks[o], o % COLS * CELL - 2, y);
    }
    const cast = new Set();
    for (const [id, x, y, house, kind, a] of S.b) {
      cast.add(id);
      // Um feitiço que acabou de sair do cajado ganha um brilho de lançamento. O seu aparece na hora (id -1, ver predict.js);
      // quando o servidor confirma o mesmo feitiço logo depois, ele não brilha de novo.
      if (!kind && !this.cast.has(id)) {
        if (id < 0) this.ghost[house] = t;
        if (id < 0 || !(t - (this.ghost[house] ?? -9) < .6)) { this.thrust[house] = t + .16; this.glint(x, y - 8, 'core', HOUSES[house].color, 30, 70, .22, 6); }
      }
      if (off(x, y)) continue;
      const col = HOUSES[house].color; c.save(); c.translate(x, y - 8);
      if (!kind && art.fx('core')) { this.spell(id, house, a, t); c.restore(); continue; }
      if (kind === 'ciclone') { for (const pass of [0, 1]) { c.strokeStyle = pass ? '#e9eef5' : '#17102b'; c.lineWidth = pass ? 4 : 8; for (let i = 0; i < 4; i++) { ell(c, Math.sin(t * 9 + i) * 4, 12 - i * 11, 7 + i * 6, 4 + i); c.stroke(); } } }
      else {
        c.rotate(a);
        const g = kind === 'caco' && art.fx('glow', col);
        if (g) { c.globalCompositeOperation = 'lighter'; c.globalAlpha = .9; c.drawImage(g, -24, -24, 48, 48); c.globalAlpha = 1; c.globalCompositeOperation = 'source-over'; }
        art.bolt(c, kind, house, part);
      }
      c.restore();
    }
    this.cast = cast;
    if (S.e?.type === 'ponteiro') {
      c.save(); c.translate(W / 2, H / 2 - 12);
      if (S.e.on) { c.rotate(S.e.a); c.fillStyle = '#17102b55'; c.fillRect(0, 6, 620, 14); c.beginPath(); c.moveTo(0, -13); c.lineTo(560, -8); c.lineTo(560, -20); c.lineTo(622, 0); c.lineTo(560, 20); c.lineTo(560, 8); c.lineTo(0, 13); c.closePath(); c.fillStyle = '#d9a441'; c.fill(); c.strokeStyle = '#17102b'; c.lineWidth = 3; c.stroke(); }
      else { c.strokeStyle = '#d9a441'; c.lineWidth = 4; c.setLineDash([16, 12]); ell(c, 0, 12, 620); c.stroke(); }
      c.restore();
    }
    if (S.safe < 1.42) {
      c.save(); c.beginPath(); c.rect(0, -80, W, H + 80); c.ellipse(W / 2, H / 2, W / 2 * S.safe + .1, H / 2 * S.safe + .1, 0, 0, Math.PI * 2, true); c.fillStyle = '#140a29d0'; c.fill('evenodd');
      c.strokeStyle = '#ff6a5e'; c.lineWidth = 5; c.setLineDash([20, 12]); c.lineDashOffset = t * 30; ell(c, W / 2, H / 2, W / 2 * S.safe, H / 2 * S.safe); c.stroke(); c.restore();
    }
  }

  // Feitiço comum com a arte de magia: rastro de faíscas, halo na cor da casa, estrela branca girando no centro
  // e um redemoinho em volta. Uma sombra escura por baixo mantém o feitiço visível nos pisos claros.
  // O contexto já chega no centro do feitiço.
  spell(id, house, a, t) {
    const { c } = this, col = HOUSES[house].color, spin = calm ? 0 : t * 9 + id, glow = art.fx('glow', col);
    c.globalAlpha = .45; c.drawImage(art.fx('glow', '#17102b'), -24, -24, 48, 48);
    c.rotate(a); c.globalCompositeOperation = 'lighter';
    // cauda de cometa: o halo esticado para trás
    c.globalAlpha = .55; c.drawImage(glow, -62, -11, 70, 22);
    const spark = art.fx('spark', col);
    // Em aparelho lento (lite), o rastro fica mais curto e o redemoinho sai.
    for (let i = 1, n = this.lite ? 2 : 4; i <= n; i++) { const z = 36 - i * 5, wob = calm ? 0 : Math.sin(t * 22 + i * 1.9 + id) * 5; c.globalAlpha = .95 - i * .17; c.drawImage(spark, -i * 13 - z / 2, wob - z / 2, z, z); }
    c.globalAlpha = .9; c.drawImage(glow, -25, -25, 50, 50);
    if (!this.lite) { c.globalAlpha = .7; c.save(); c.rotate(spin * .7); c.drawImage(art.fx('twirl', col), -23, -23, 46, 46); c.restore(); }
    c.globalAlpha = 1; c.rotate(spin * .35); c.drawImage(art.fx('core', col), -29, -29, 58, 58); c.drawImage(art.fx('core'), -17, -17, 34, 34);
    c.globalCompositeOperation = 'source-over';
  }

  // Linha de mira no chão: guide = { a: direção, k: força de 0 a 1 }. Ela tem a largura que acerta um mago
  // e vai até onde o feitiço chega, ou até a primeira parede ou estante, onde ele some.
  aimLane(S) {
    const g = this.guide, p = g && S.p.find(q => q.id === this.me && q.al);
    if (!p) return;
    const { c, grid } = this, len = aimReach(grid, p, g.a), wall = len < boltRange(p.h), wide = 9;
    if (len < 34) return;
    c.save(); c.translate(p.x, p.y - 8); c.rotate(g.a); c.lineJoin = 'round';
    c.globalAlpha = .26 * g.k; c.fillStyle = HOUSES[p.h].color; c.beginPath(); c.roundRect(24, -wide, len - 24, wide * 2, wide); c.fill();
    c.globalAlpha = .8 * g.k; c.strokeStyle = '#fff'; c.lineWidth = 2; c.setLineDash([10, 8]);
    c.beginPath(); c.moveTo(30, -wide); c.lineTo(len - wide, -wide); c.moveTo(30, wide); c.lineTo(len - wide, wide); c.stroke(); c.setLineDash([]);
    // Ponta: onde o feitiço termina. Uma marca cheia quando bate numa parede, um aro quando acaba o alcance.
    c.globalAlpha = g.k; ell(c, len - wide, 0, wide);
    if (wall) { c.fillStyle = HOUSES[p.h].color; c.fill(); c.lineWidth = 3; c.strokeStyle = '#17102b'; c.stroke(); }
    else { c.lineWidth = 5; c.strokeStyle = '#17102b'; c.stroke(); c.lineWidth = 2.5; c.strokeStyle = '#fff'; c.stroke(); }
    c.restore(); c.globalAlpha = 1;
  }

  mage(p, t, dt) {
    const { c, walk, trail, part } = this, mine = p.id === this.me, fxs = p.fx;
    if (fxs.veu && !mine) return;
    const w = walk.get(p.id) ?? { x: p.x, y: p.y, w: 0 }, moved = Math.hypot(p.x - w.x, p.y - w.y);
    const foot = Math.floor(w.w / Math.PI); w.w = moved > .3 ? w.w + dt * 13 : 0; if (mine && w.w && Math.floor(w.w / Math.PI) !== foot) this.onStep(); w.x = p.x; w.y = p.y; walk.set(p.id, w);
    const size = fxs.mini ? .72 : fxs.giga ? 1.4 : 1.08;
    // O mago em 3D tem 16 direções. Perto da divisa entre duas, ele fica na que já estava, para não tremer.
    const off = Math.abs(Math.atan2(Math.sin(p.a - w.face), Math.cos(p.a - w.face))); if (!(off < art.TURN * .62)) w.face = Math.round(p.a / art.TURN) * art.TURN;
    // Até quando o cajado fica esticado: um instante a cada feitiço, um pouco mais no grande.
    if (this.thrust[p.h] === 'longo') this.thrust[p.h] = t + .45;
    if (p.pet === 'lesma') { c.fillStyle = '#b9b2ff22'; ell(c, p.x, p.y, 170); c.fill(); c.strokeStyle = '#b9b2ff66'; c.lineWidth = 2; c.stroke(); }
    c.save(); c.translate(p.x, p.y + 9);
    c.save(); c.translate(0, 2); c.scale(size, size); art.piece(c, part, 'sombra', [-20, -8, 40, 16], c => { c.fillStyle = '#0f082066'; ell(c, 0, 0, 19, 7); c.fill(); }); c.restore();
    // No modo em times, um aro no chão com a cor do time mostra quem é colega e quem é rival.
    if (p.tm) { const tc = TEAMS[p.tm].color; c.fillStyle = tc + '40'; ell(c, 0, 2, 22 * size, 9.5 * size); c.fill(); c.strokeStyle = tc; c.lineWidth = 3.5; c.stroke(); }
    if (mine) { c.strokeStyle = '#fff'; c.lineWidth = 3; ell(c, 0, 2, 25 * size, 11 * size); c.stroke(); }
    c.save(); c.scale(size, size); if (fxs.veu) c.globalAlpha = .45;
    art.wizard(c, { house: p.h, avatar: this.avatar(p.id), a: p.a, face: w.face, t: t + p.id * .37, walk: w.w, cast: t < this.thrust[p.h], flash: (this.flash.get(p.id) ?? 0) > performance.now(), seed: p.id }, part); c.restore();
    if (p.sh) { c.strokeStyle = '#d5f3ff'; c.lineWidth = 2 + p.sh * 1.5; c.fillStyle = '#d5f3ff25'; ell(c, 0, -20 * size, 31 * size, 36 * size); c.fill(); c.stroke(); }
    if (fxs.cristal) { c.fillStyle = '#f591bd70'; c.strokeStyle = '#fff'; c.lineWidth = 3; c.beginPath(); for (let i = 0; i < 6; i++) c.lineTo(Math.cos(i * 1.047) * 36, -20 + Math.sin(i * 1.047) * 42); c.closePath(); c.fill(); c.stroke(); }
    if (fxs.preso) { c.strokeStyle = '#6f9f3d'; c.lineWidth = 6; c.lineCap = 'round'; for (const k of [-14, 0, 14]) { c.beginPath(); c.moveTo(k * 1.4, 7); c.quadraticCurveTo(k - 9, -8, k + 5, -20); c.stroke(); } }
    if (fxs.lento) { c.fillStyle = '#d86bc9b0'; ell(c, 0, 4, 24, 8); c.fill(); }
    if (fxs.confuso) for (let i = 0; i < 3; i++) { c.fillStyle = '#ffe08a'; ell(c, Math.cos(t * 5 + i * 2.1) * 24, -66 * size + Math.sin(t * 5 + i * 2.1) * 7, 4.5); c.fill(); }
    // Em tela pequena o nome e a barra crescem para continuar legíveis.
    const y = -74 * size, z = clamp(.8 / this.view.s, 1, 1.45); c.translate(0, y); c.scale(z, z);
    c.fillStyle = '#17102b'; c.fillRect(-23, 0, 46, 8); c.fillStyle = p.hp < 30 ? '#ff5a5a' : HOUSES[p.h].color; c.fillRect(-21, 2, 42 * p.hp / p.m, 4);
    const n = this.label(p.id), tc = p.tm ? TEAMS[p.tm].color : '#fff'; c.translate(0, -5); art.words(c, n, 17, 4, tc, part);
    if (p.tm) { c.font = '700 17px Texto'; c.translate(-c.measureText(n).width / 2 - 19, -14.5); c.scale(.62, .62); c.lineWidth = 6; c.lineJoin = 'round'; c.strokeStyle = '#17102b'; c.fillStyle = tc; c.stroke(TEAM_ICON[p.tm]); c.fill(TEAM_ICON[p.tm], 'evenodd'); }
    c.restore();
    if (p.pet) {
      const q = trail.get(p.id) ?? { x: p.x, y: p.y }, gx = p.x - Math.cos(p.a) * 36, gy = p.y - 24 - Math.sin(p.a) * 14, k = 1 - Math.exp(-dt * 6);
      q.x += (gx - q.x) * k; q.y += (gy - q.y) * k; trail.set(p.id, q);
      if (p.pl > 3 || t * 6 % 2 > .8) { c.save(); c.translate(q.x, q.y + Math.sin(t * 5) * 3); if (p.x < q.x) c.scale(-1, 1); c.scale(1.15, 1.15); art.thing(c, p.pet, t, part); c.restore(); }
    } else trail.delete(p.id);
  }

  // Os símbolos do que atrapalha o mago p, lado a lado acima do nome. r: raio. aro: mostra em volta quanto tempo falta.
  badge(p, list, r, rim = false) {
    if (!list.length) return;
    const { c, part } = this, size = p.fx.mini ? .72 : p.fx.giga ? 1.4 : 1.08, z = clamp(.8 / this.view.s, 1, 1.45), gap = r * 2 + (rim ? 11 : 3);
    c.save(); c.translate(p.x, p.y + 9 - 74 * size); c.scale(z, z); c.translate((1 - list.length) * gap / 2, -26 - r - (rim ? 5 : 0));
    for (const [k, left] of list) {
      if (rim) { ell(c, 0, 0, r + 4.5); c.fillStyle = '#17102b'; c.fill(); if (left) { c.strokeStyle = '#fff'; c.lineWidth = 3.5; c.beginPath(); c.arc(0, 0, r + 2.2, -Math.PI / 2 - left * Math.PI * 2, -Math.PI / 2); c.stroke(); } }
      c.save(); c.scale(r / 16, r / 16); art.piece(c, part, 'ruim' + k, [-19, -19, 38, 38], c => { ell(c, 0, 0, 16); c.fillStyle = '#ff6a5e'; c.fill(); c.strokeStyle = '#17102b'; c.lineWidth = 3; c.stroke(); c.scale(.9, .9); c.translate(-12, -12); c.fillStyle = '#241433'; c.fill(WOE[k], 'evenodd'); }); c.restore();
      c.translate(gap, 0);
    }
    c.restore();
  }
  // Os do seu mago, maiores e com o tempo, por cima da névoa e do escuro.
  signs(S) { const p = S.p.find(q => q.id === this.me); if (p?.al) this.badge(p, woes(S, p, true), 16, true); }

  effects(dt) {
    const { c } = this, parts = this.parts = this.parts.filter(p => (p.t += dt) < p.life);
    if (parts.length > 700) parts.splice(0, parts.length - 700);
    for (const p of parts) {
      const k = 1 - p.t / p.life; c.globalAlpha = k;
      if (p.spr) { const z = p.s1 + (p.s0 - p.s1) * k; c.save(); c.translate(p.x, p.y); c.rotate(p.rot + p.spin * p.t); c.globalCompositeOperation = 'lighter'; c.drawImage(art.fx(p.spr, p.col), -z / 2, -z / 2, z, z); c.restore(); }
      else if (p.ring) { c.strokeStyle = p.col; c.lineWidth = 14 * k; ell(c, p.x, p.y, p.ring * (1.05 - k * .5)); c.stroke(); }
      else { p.x += p.vx * dt; p.y += p.vy * dt; p.vx *= .94; p.vy *= .94; c.fillStyle = p.col; const z = p.size * k; c.fillRect(p.x - z / 2, p.y - z / 2, z, z); }
    }
    c.globalAlpha = 1; this.texts = this.texts.filter(x => (x.t += dt) < .8);
    const size = Math.round(24 * clamp(.8 / this.view.s, 1, 1.4));
    for (const x of this.texts) { c.save(); c.globalAlpha = Math.min(1, 2 - x.t * 2.5); c.translate(x.x, x.y - x.t * 36); art.words(c, x.s, size, 5, x.col, this.part); c.restore(); }
    c.globalAlpha = 1;
  }

  // O que o mago "me" deixa de enxergar: névoa, escuro e tinta.
  veil(S, t) {
    const { c } = this, p = S.p.find(q => q.id === this.me);
    if (!p?.al) return;
    const R = fog(S, p);
    if (R) {
      const dark = p.fx.escuro, g = c.createRadialGradient(p.x, p.y, R * .6, p.x, p.y, R * 1.5), col = dark ? '10,4,24' : '176,180,214';
      g.addColorStop(0, `rgba(${col},0)`); g.addColorStop(1, `rgba(${col},${dark ? .985 : .96})`); c.fillStyle = g; c.fillRect(-W, -H, W * 3, H * 3);
    }
    if (p.fx.tinta) {
      c.globalAlpha = Math.min(1, p.fx.tinta); c.fillStyle = '#0d0820';
      for (let i = 0; i < 9; i++) { const a = i * 2.4 + p.id, d = 90 + i * 34; ell(c, p.x + Math.cos(a) * d + Math.sin(t + i) * 8, p.y + Math.sin(a) * d * .8, 48 + i * 7, 42 + i * 6); c.fill(); }
      c.globalAlpha = 1;
    }
  }
}
