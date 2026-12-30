import test from 'node:test';
import assert from 'node:assert/strict';
import { Game, COUNTDOWN } from '../game.js';

const seeded = s => () => { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const DT = 1 / 60;
// Sala com dois humanos e um robô, já passada a revelação das casas
function counting(seed = 1) {
  const g = new Game(seeded(seed));
  g.add('A'); g.add('B'); g.addBot();
  assert.ok(g.start());
  let n = 0;
  while (g.phase === 'reveal' && n < 1000) { g.tick(DT); n++; }
  return { g, n };
}

test('a contagem dura 3 s e vem logo após os 6 s da revelação', () => {
  assert.equal(COUNTDOWN, 3);
  const { g, n } = counting();
  assert.equal(g.phase, 'count');
  assert.ok(Math.abs(n * DT - 6) <= DT + 1e-9, `revelação durou ${n * DT}s`);
  let t = 0;
  while (g.phase === 'count' && t < 10) {
    assert.ok(g.snapshot().n > 0);
    g.tick(DT); t += DT;
  }
  assert.equal(g.phase, 'play');
  assert.ok(t >= 2.95, `virou 'play' cedo demais: ${t}s`);
  assert.ok(t <= COUNTDOWN + DT + 1e-9, `contagem passou de 3 s: ${t}s`);
});

test('durante a contagem nada se mexe; no "Já!" sai um go e a entrada vale', () => {
  const { g } = counting(7);
  const [a, b] = g.players;
  for (const p of g.players) g.setInput(p, { dx: 1, dy: 0, a: 0, f: true });
  const pos = g.players.map(p => [p.x, p.y]);
  const evs = [], ns = [];
  while (g.phase === 'count') {
    for (const p of g.players) for (const k of ['dash', 'rune', 'grand']) g.pressKey(p, k);
    assert.equal(g.hurt(b, 50, a.id), false);
    g.tick(DT);
    const s = g.snapshot();
    evs.push(...s.ev.map(e => e.k));
    if (g.phase === 'count') ns.push(s.n);
    else assert.equal(s.n, undefined);
  }
  assert.deepEqual(g.players.map(p => [p.x, p.y]), pos);
  assert.equal(g.bolts.length, 0); assert.equal(g.runes.length, 0);
  assert.equal(g.clock, 0);
  for (const p of g.players) { assert.equal(p.grand, true); assert.deepEqual(p.press, {}); assert.equal(p.hp, p.maxHp); }
  for (const k of ['warn', 'fire', 'grand', 'hit']) assert.ok(!evs.includes(k), `evento ${k} na contagem`);
  assert.equal(evs.filter(k => k === 'go').length, 1);
  assert.equal(evs.at(-1), 'go');
  // n desce de ~3 até perto de 0, sem subir
  assert.ok(ns[0] > 2.9 && ns[0] <= 3, `começou em ${ns[0]}`);
  assert.ok(ns.at(-1) < .1, `terminou em ${ns.at(-1)}`);
  for (let i = 1; i < ns.length; i++) assert.ok(ns[i] <= ns[i - 1]);
  // Já em 'play', a mesma entrada faz o jogador andar
  assert.equal(g.phase, 'play');
  const x0 = a.x;
  g.setInput(a, { dx: 1, dy: 0, a: 0, f: false });
  for (let i = 0; i < 30; i++) g.tick(DT);
  assert.ok(g.clock > 0);
  assert.notEqual(a.x, x0);
  assert.equal(g.snapshot().n, undefined);
});
