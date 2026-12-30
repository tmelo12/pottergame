import test from 'node:test';
import assert from 'node:assert/strict';
import { Game } from '../game.js';
import { HOUSES, CELL, COLS } from '../public/shared.js';

const seeded = s => () => { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
function arena(n = 2, seed = 1) {
  const g = new Game(seeded(seed));
  for (let i = 0; i < n; i++) g.add('J' + i);
  g.start(); g.grid.fill(0); g.phase = 'play'; g.eventNext = 999; g.spawnNext = 999;
  return g;
}
const run = (g, s) => { for (let i = 0; i < s * 60; i++) g.tick(1 / 60); };

test('seis jogadores recebem casas diferentes e o sétimo é recusado', () => {
  const g = arena(6);
  assert.equal(new Set(g.players.map(p => p.house)).size, 6);
  assert.equal(g.add('sete'), null);
});
test('feitiço causa dano e nunca fere quem lançou', () => {
  const g = arena(); const [a, b] = g.players;
  a.house = b.house = 'raiz'; a.shield = b.shield = 0;
  Object.assign(a, { x: 300, y: 300 }); Object.assign(b, { x: 420, y: 300 });
  g.setInput(a, { a: 0, f: true }); run(g, .35);
  assert.ok(b.hp < b.maxHp); assert.equal(a.hp, a.maxHp);
});
test('cada grande feitiço funciona e só pode ser usado uma vez', () => {
  for (const h of Object.keys(HOUSES)) {
    const g = arena(); const [a, b] = g.players;
    a.house = h; b.house = 'eclipse'; b.shield = 0; b.hp = b.maxHp = 1000;
    Object.assign(a, { x: 500, y: 300 }); Object.assign(b, { x: 620, y: 300 });
    g.pressKey(a, 'grand'); g.tick(1 / 60);
    assert.equal(a.grand, false, h);
    if (h === 'eclipse') assert.ok(b.fx.escuro && a.fx.veu);
    run(g, 5);
    if (h !== 'eclipse') assert.ok(b.hp < 1000, h);
    g.events = []; g.pressKey(a, 'grand'); run(g, .2);
    assert.ok(!g.events.some(e => e.k === 'grand'), h);
  }
});
test('escudo devolve o feitiço', () => {
  const g = arena(); const [a, b] = g.players;
  a.house = b.house = 'raiz'; a.shield = 0; b.shield = 1;
  Object.assign(a, { x: 300, y: 300 }); Object.assign(b, { x: 420, y: 300 });
  g.setInput(a, { a: 0, f: true }); g.tick(1 / 60); g.setInput(a, { a: 0, f: false }); run(g, .8);
  assert.equal(b.hp, b.maxHp); assert.ok(a.hp < a.maxHp);
});
test('familiares e itens aplicam seus efeitos', () => {
  const g = arena(); const [a, b] = g.players; a.hp = 40;
  g.collect(a, { type: 'sapo' }); assert.equal(a.hp, 70);
  g.collect(a, { type: 'coruja' }); run(g, 1); assert.ok(a.hp > 72);
  g.collect(a, { type: 'gralha' }); assert.ok(g.has(b, 'confuso'));
  g.collect(a, { type: 'relogio' }); assert.ok(g.has(b, 'lento') && !g.has(a, 'lento'));
  g.collect(a, { type: 'tinta' }); assert.ok(g.has(a, 'tinta'));
});
test('nunca há mais de seis itens no chão, venham dos livros, do sorteio ou das estrelas', () => {
  const g = arena(); for (const p of g.players) Object.assign(p, { x: 40, y: 40 }); g.think = () => {}; g.rng = () => .1;
  for (let i = 0; i < 12; i++) { const c = 5 * COLS + 5 + i; g.grid[c] = 2; g.crateHp.set(c, 1); g.breakCrate(c); }
  assert.equal(g.items.length, 6); g.spawnNext = 0; run(g, .1); assert.equal(g.items.length, 6);
  g.zones.push({ id: 1, x: 900, y: 700, r: 60, born: g.clock, at: g.clock, dmg: 0, owner: 0, kind: 'estrela' }); run(g, .1); assert.equal(g.items.length, 6);
});
test('a hora do chá sempre traz três chás, mesmo com o chão cheio', () => {
  for (const cheio of [0, 4, 6]) {
    const g = arena(); for (const p of g.players) Object.assign(p, { x: 40, y: 40 }); g.think = () => {};
    for (let i = 0; i < cheio; i++) g.drop(900 + i * 60, 700, 'vela');
    g.bag = ['cha']; g.eventNext = g.clock + .05; run(g, .2);
    assert.equal(g.items.filter(i => i.type === 'cha').length, 3, `${cheio} antes`); assert.equal(g.items.length, Math.min(6, cheio + 3)); assert.ok(g.items.every(i => i.until > g.clock));
  }
});
test('entrada inválida não corrompe a posição', () => {
  const g = arena(); const [a] = g.players;
  g.setInput(a, { dx: 'x', dy: null, a: Infinity, f: 1 }); run(g, .2);
  assert.ok(Number.isFinite(a.x) && Number.isFinite(a.y));
});

test('sair da sala no salão libera o lugar e passa o comando a quem chegou depois', () => {
  const g = new Game(seeded(3));
  const a = g.add('Ana'), b = g.add('Bia'); g.addBot();
  assert.equal(g.host, a.id);
  assert.equal(g.remove(a.id), true);
  assert.equal(g.host, b.id);
  assert.equal(g.players.length, 2);
  for (let i = 0; i < 5; i++) assert.ok(g.add('N' + i));
  assert.equal(g.humans.length, 6);
  assert.equal(g.remove(999), false);
});
test('sair no meio do duelo elimina sem dar ponto, e quem sobra sozinho vence', () => {
  const g = arena(3); const [a, b, c] = g.players;
  g.events = [];
  g.remove(a.id); g.tick(1 / 60);
  assert.equal(g.phase, 'play');
  assert.ok(g.events.some(e => e.k === 'quit' && e.id === a.id && e.name === 'J0'));
  assert.ok(!g.events.some(e => e.k === 'ko'));
  assert.equal(b.kills + c.kills, 0);
  assert.equal(g.alive.length, 2);
  g.remove(b.id); g.tick(1 / 60);
  assert.equal(g.phase, 'over');
  assert.equal(g.result.winner, c.id);
  assert.equal(c.wins, 1);
  assert.deepEqual(g.result.rows.map(r => r.id), [c.id]);
});
test('sair durante o sorteio das casas também conta, e o último humano a sair esvazia a sala', () => {
  const g = new Game(seeded(5));
  const a = g.add('Ana'), b = g.add('Bia'); g.addBot();
  g.start(); assert.equal(g.phase, 'reveal');
  g.remove(a.id);
  assert.ok(g.events.some(e => e.k === 'quit' && e.id === a.id));
  assert.equal(g.fighters.length, 2);
  g.remove(b.id);
  assert.equal(g.phase, 'lobby');
  assert.equal(g.players.length, 0);
  assert.equal(g.events.length, 0);
});
test('quem só assiste sai sem mexer na partida', () => {
  const g = arena(2); const v = g.add('Visita');
  assert.equal(v.inMatch, false);
  g.events = []; g.remove(v.id); g.tick(1 / 60);
  assert.equal(g.phase, 'play'); assert.equal(g.alive.length, 2);
  assert.ok(!g.events.some(e => e.k === 'quit'));
});

test('cada pilha de livros sorteia 1 ou 2 de vida no servidor, e as duas aparecem', () => {
  const seen = new Set();
  for (let s = 1; s <= 40; s++) {
    const g = new Game(seeded(s)); g.add('A'); g.add('B'); g.start();
    assert.ok(g.crateHp.size > 0);
    for (const [i, hp] of g.crateHp) { assert.equal(g.grid[i], 2); assert.ok(hp === 1 || hp === 2, `vida ${hp}`); seen.add(hp); }
  }
  assert.deepEqual([...seen].sort(), [1, 2]);
});
test('feitiços de verdade derrubam qualquer pilha em no máximo 2 disparos', () => {
  for (const life of [1, 2]) {
    const g = arena(); const [a, b] = g.players, cell = 12 * COLS + 10;
    g.grid[cell] = 2; g.crateHp.clear(); g.crateHp.set(cell, life);
    Object.assign(a, { x: 7.5 * CELL, y: 12.5 * CELL, house: 'raiz', shield: 0 }); Object.assign(b, { x: 35 * CELL, y: 3 * CELL });
    let shots = 0; const bolt = g.bolt.bind(g); g.bolt = (...v) => { shots++; return bolt(...v); };
    g.setInput(a, { a: 0, f: true });
    for (let n = 0; n < 600 && g.grid[cell]; n++) g.tick(1 / 60);
    assert.equal(g.grid[cell], 0, `pilha com vida ${life} não caiu`);
    assert.equal(shots, life, `vida ${life}: ${shots} disparos`);
  }
});
