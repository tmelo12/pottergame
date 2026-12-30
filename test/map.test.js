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
test('quantidade de paredes e livros fica dentro do jogável, e os pontos de partida ficam longe um do outro', () => {
  const w = maps.map(m => count(m, WALL)).sort((a, b) => a - b), b = maps.map(m => count(m, BOOKS)).sort((x, y) => x - y);
  let near = 1e9;
  for (const m of maps) for (const p of m.spawns) for (const q of m.spawns) if (p !== q) near = Math.min(near, Math.hypot(p.x - q.x, p.y - q.y));
  console.log('paredes mín/mediana/máx', w[0], w[200], w[399], '| livros', b[0], b[200], b[399], '| menor distância entre magos', Math.round(near));
  assert.ok(w[0] >= 20 && w[399] <= 130 && b[0] >= 70 && b[399] <= 230 && near >= 380);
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
