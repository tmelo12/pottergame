import test from 'node:test';
import assert from 'node:assert/strict';
import { generateMap, WALL, BOOKS } from '../map.js';
import { Game } from '../game.js';
import { CELL, COLS, ROWS, THEMES } from '../public/shared.js';

const seeded = s => () => { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const maps = Array.from({ length: 400 }, (_, s) => generateMap(seeded(s)));
const count = (m, v) => m.grid.filter(x => x === v).length;

test('400 sorteios dão paredes diferentes e usam todos os ambientes, simetrias e estilos', () => {
  const walls = new Set(maps.map(m => m.grid.map(v => (v === WALL ? 1 : 0)).join('')));
  assert.ok(walls.size >= 398, `só ${walls.size} mapas diferentes`);
  assert.equal(new Set(maps.map(m => m.theme)).size, Object.keys(THEMES).length);
  assert.equal(new Set(maps.map(m => m.sym)).size, 5);
  assert.equal(new Set(maps.map(m => m.style)).size, 4);
});
test('todo ponto livre é alcançável e ninguém nasce cercado por parede ou livro', () => {
  for (const m of maps) {
    const seen = new Set(), at = p => Math.floor(p.y / CELL) * COLS + Math.floor(p.x / CELL), queue = [at(m.spawns[0])];
    seen.add(queue[0]);
    for (const i of queue) for (const j of [i % COLS ? i - 1 : -1, i % COLS < COLS - 1 ? i + 1 : -1, i - COLS, i + COLS])
      if (j >= 0 && j < m.grid.length && m.grid[j] !== WALL && !seen.has(j)) { seen.add(j); queue.push(j); }
    assert.equal(seen.size, m.grid.length - count(m, WALL));
    assert.equal(m.grid[at(m.core)], 0);
    for (const s of m.spawns) for (let y = -80; y <= 80; y += 40) for (let x = -80; x <= 80; x += 40) {
      const c = Math.floor((s.x + x) / CELL), r = Math.floor((s.y + y) / CELL);
      if (Math.hypot(x, y) < 100 && c >= 0 && r >= 0 && c < COLS && r < ROWS) assert.equal(m.grid[r * COLS + c], 0);
    }
  }
});
// Distância andando, em células, sem quebrar livros nem cortar quina.
function walk(grid, from, ok = () => true) {
  const far = new Float64Array(grid.length).fill(Infinity), queue = [from]; far[from] = 0;
  for (const i of queue) for (let y = -1; y <= 1; y++) for (let x = -1; x <= 1; x++) {
    const c = i % COLS + x, r = Math.floor(i / COLS) + y, j = r * COLS + c, v = far[i] + Math.hypot(x, y);
    if (c < 0 || r < 0 || c >= COLS || r >= ROWS || grid[j] || !ok(c, r) || (x && y && (grid[j - x] || grid[j - y * COLS])) || v >= far[j] - 1e-9) continue;
    far[j] = v; queue.push(j);
  }
  return far;
}
test('ninguém nasce perto ou à vista de um rival, a borda não é atalho e o centro tem entrada livre para todos', () => {
  const near = [], band = (c, r) => Math.min(c, r, COLS - 1 - c, ROWS - 1 - r) < 5;
  for (const m of maps) {
    const at = p => Math.floor(p.y / CELL) * COLS + Math.floor(p.x / CELL), home = m.spawns.map(at);
    home.forEach((h, i) => {
      const far = walk(m.grid, h), rim = walk(m.grid, h, band);
      near.push(Math.min(...home.filter(o => o !== h).map(o => far[o])));
      assert.ok(far[at(m.core)] < 30, 'chega ao centro sem quebrar livros');
      for (const o of home) if (o !== h) assert.equal(rim[o], Infinity, 'sem corredor livre pela borda até outro jogador');
      m.spawns.forEach((b, j) => {
        const a = m.spawns[i], d = Math.hypot(a.x - b.x, a.y - b.y);
        if (j <= i || d > 728) return;
        let hidden = false;
        for (let k = 0; k < d; k += 6) if (m.grid[at({ x: a.x + (b.x - a.x) * k / d, y: a.y + (b.y - a.y) * k / d })]) hidden = true;
        assert.ok(hidden, 'à vista e ao alcance de um feitiço já no início');
      });
    });
  }
  near.sort((a, b) => a - b);
  console.log('andando até o jogador mais perto, em células: mín', near[0].toFixed(1), '| mediana', near[near.length >> 1].toFixed(1));
  assert.ok(near[0] >= 16.5);
});
test('com menos jogadores, ou em times, os rivais nascem nos lugares mais distantes', () => {
  const start = (n, times, seed) => { const g = new Game(seeded(seed)); if (times) g.setMode('times', times); for (let i = 0; i < n; i++) g.add('J' + i); assert.ok(g.start()); return g; };
  const gap = (g, a, b) => Math.hypot(a.x - b.x, a.y - b.y) / CELL;
  for (let s = 0; s < 25; s++) {
    const duo = start(2, 0, s); assert.ok(gap(duo, ...duo.players) > 24, 'dois jogadores ficam em lados opostos');
    // Três jogadores: nenhum par ocupa lugares vizinhos se existe combinação melhor.
    const trio = start(3, 0, s), used = trio.players.map(p => trio.spawns.findIndex(q => q.x === p.x && q.y === p.y)), worst = ids => Math.min(...ids.flatMap((a, i) => ids.slice(i + 1).map(b => trio.spawns[a].far[b])));
    for (let a = 0; a < 6; a++) for (let b = a + 1; b < 6; b++) for (let c = b + 1; c < 6; c++) assert.ok(worst([a, b, c]) <= worst(used) + 1e-9);
    assert.equal(new Set(start(6, 2, s).players.map(p => p.x + '|' + p.y)).size, 6);
  }
});
test('quantidade de paredes e livros fica dentro do jogável, e os pontos de partida ficam longe um do outro', () => {
  const w = maps.map(m => count(m, WALL)).sort((a, b) => a - b), b = maps.map(m => count(m, BOOKS)).sort((x, y) => x - y);
  let near = 1e9;
  for (const m of maps) for (const p of m.spawns) for (const q of m.spawns) if (p !== q) near = Math.min(near, Math.hypot(p.x - q.x, p.y - q.y));
  console.log('paredes mín/mediana/máx', w[0], w[200], w[399], '| livros', b[0], b[200], b[399], '| menor distância entre magos', Math.round(near));
  assert.ok(w[0] >= 20 && w[399] <= 130 && b[0] >= 70 && b[399] <= 230 && near >= 460);
});
test('duas partidas seguidas nunca repetem mapa nem ambiente', () => {
  const g = new Game(seeded(9)); g.addBot(); g.addBot();
  let last = null;
  for (let i = 0; i < 40; i++) {
    g.phase = 'lobby'; g.start();
    const now = g.mapState();
    if (last) { assert.notEqual(now.grid, last.grid); assert.notEqual(now.theme, last.theme); }
    last = now;
  }
});
