import test from 'node:test';
import assert from 'node:assert/strict';
import { Game } from '../game.js';
import { BOLT, boltRange } from '../public/shared.js';

const seeded = s => () => { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
function arena(n = 2) {
  const g = new Game(seeded(3));
  for (let i = 0; i < n; i++) g.add('J' + i);
  g.start(); g.grid.fill(0); g.phase = 'play'; g.eventNext = 999; g.spawnNext = 999;
  for (const p of g.players) Object.assign(p, { house: 'raiz', shield: 0, hp: 1000, maxHp: 1000 });
  return g;
}
const run = (g, s) => { for (let i = 0; i < Math.round(s * 60); i++) g.tick(1 / 60); };
const fires = g => g.events.filter(e => e.k === 'fire').length;

test('tiro: o feitiço comum ficou mais rápido, com o mesmo alcance e o mesmo empurrão de antes', () => {
  assert.ok(BOLT.speed > 560 && BOLT.speed <= 720, 'um pouco mais rápido, não muito');
  assert.ok(Math.abs(boltRange('raiz') - 560 * 1.3) < 15, 'alcance quase igual ao antigo (728)');
  assert.equal(boltRange('eclipse'), boltRange('raiz') * BOLT.fast);
  const g = arena(); const [a, b] = g.players;
  Object.assign(a, { x: 300, y: 300 }); Object.assign(b, { x: 900, y: 900 });
  g.bolt(a, 0); assert.equal(g.bolts[0].vx, BOLT.speed);
  a.house = 'eclipse'; g.bolt(a, 0); assert.equal(g.bolts[1].vx, BOLT.speed * BOLT.fast);
  // Acerta um mago a 120 px e confere o empurrão: igual ao do feitiço a 560 (560 * 0,3 = 168).
  g.bolts = []; a.house = 'raiz'; Object.assign(b, { x: 420, y: 300, kx: 0, ky: 0 });
  g.bolt(a, 0); g.tick(1 / 60); while (g.bolts.length) g.tick(1 / 60);
  assert.ok(b.hp < 1000);
  assert.ok(b.kx > 120 && b.kx <= 168, `empurrão ${b.kx}`);
});

test('tiro: soltar a mira lança um feitiço só, na direção escolhida, mesmo virado para outro lado', () => {
  const g = arena(); const [a, b] = g.players;
  Object.assign(a, { x: 300, y: 300 }); Object.assign(b, { x: 300, y: 450 });
  g.setInput(a, { a: Math.PI, f: false }); g.events = [];
  g.pressKey(a, 'shot', Math.PI / 2); run(g, 1);
  assert.equal(fires(g), 1);
  assert.ok(b.hp < 1000, 'acertou o rival logo abaixo');
});

test('tiro: soltar durante a recarga não perde o tiro; ele sai assim que o feitiço recarrega', () => {
  const g = arena(); const [a] = g.players;
  Object.assign(a, { x: 300, y: 300 }); g.events = [];
  g.pressKey(a, 'shot', 0); g.tick(1 / 60);
  const first = a.fireAt;
  run(g, .2); g.pressKey(a, 'shot', 1); run(g, .1);
  assert.equal(fires(g), 1, 'ainda recarregando');
  run(g, .2);
  assert.equal(fires(g), 2, 'saiu quando recarregou');
  assert.ok(Math.abs(a.fireAt - first - BOLT.every) < .03);
  run(g, 1);
  assert.equal(fires(g), 2, 'um toque, um tiro');
});

test('tiro: o tiro único é ignorado fora da partida, por quem caiu e sem direção válida', () => {
  const g = arena(); const [a] = g.players;
  g.pressKey(a, 'shot', 'x'); g.pressKey(a, 'shot'); g.pressKey(a, 'shot', NaN);
  assert.equal(a.press.shot, undefined);
  g.phase = 'ready'; g.pressKey(a, 'shot', 0); assert.equal(a.press.shot, undefined);
  g.phase = 'play'; a.alive = false; g.pressKey(a, 'shot', 0); assert.equal(a.press.shot, undefined);
});

test('tiro: segurar o botão continua atirando no mesmo ritmo de antes', () => {
  const g = arena(); const [a] = g.players;
  Object.assign(a, { x: 300, y: 300 }); g.events = [];
  g.setInput(a, { a: 0, f: true }); run(g, 2);
  assert.equal(fires(g), 5);
});

test('tiro: no modo em times, o tiro único atravessa o colega e acerta o rival atrás', () => {
  const g = new Game(seeded(5)); g.setMode('times', 2);
  for (let i = 0; i < 3; i++) g.add('J' + i);
  const [a, m, r] = g.players; g.pickTeam(a, 1); g.pickTeam(m, 1); g.pickTeam(r, 2);
  g.start(); g.grid.fill(0); g.phase = 'play'; g.eventNext = 999; g.spawnNext = 999;
  for (const p of g.players) Object.assign(p, { house: 'raiz', shield: 0, hp: 1000, maxHp: 1000 });
  Object.assign(a, { x: 300, y: 300 }); Object.assign(m, { x: 400, y: 300 }); Object.assign(r, { x: 520, y: 300 });
  g.pressKey(a, 'shot', 0); run(g, .5);
  assert.equal(m.hp, 1000); assert.ok(r.hp < 1000);
});

test('linha de mira: vai até onde o feitiço de verdade some, na parede ou no fim do alcance', async () => {
  const { aimReach, COLS, CELL } = await import('../public/shared.js');
  const g = arena(); const [a, b] = g.players;
  Object.assign(b, { x: 1500, y: 900 }); Object.assign(a, { x: 300, y: 300 });
  // Sem paredes no caminho: o alcance inteiro da casa.
  assert.equal(aimReach(g.grid, { x: a.x, y: a.y, h: 'raiz' }, 0), boltRange('raiz'));
  assert.equal(aimReach(g.grid, { x: a.x, y: a.y, h: 'eclipse' }, 0), boltRange('eclipse'));
  // Uma parede a 6 células: a linha para nela, e o feitiço de verdade some no mesmo lugar.
  for (let j = 0; j < 24; j++) g.grid[j * COLS + 13] = 1;
  for (const ang of [0, .3, -.4]) {
    const reach = aimReach(g.grid, { x: a.x, y: a.y, h: 'raiz' }, ang);
    g.bolts = []; g.bolt(a, ang); let last = null;
    while (g.bolts.length) { last = { x: g.bolts[0].x, y: g.bolts[0].y }; g.tick(1 / 60); }
    const flew = Math.hypot(last.x - a.x, last.y - a.y);
    assert.ok(reach < boltRange('raiz') && Math.abs(flew - reach) < CELL / 2, `ângulo ${ang}: linha ${reach}, feitiço ${flew}`);
  }
});
