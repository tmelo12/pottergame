// Testes de como as novidades convivem: sair da sala com a contagem e com os times.
import test from 'node:test';
import assert from 'node:assert/strict';
import { Game } from '../game.js';

const seeded = s => () => { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const run = (g, s) => { for (let i = 0; i < s * 60; i++) g.tick(1 / 60); };
const until = (g, phase) => { for (let i = 0; i < 60 * 30 && g.phase !== phase; i++) g.tick(1 / 60); assert.equal(g.phase, phase); };

test('junção: quem sai durante a contagem conta como eliminado, e o último de pé vence ao começar', () => {
  const g = new Game(seeded(3)); g.add('Ana'); g.add('Bia'); g.add('Caio');
  assert.ok(g.start()); until(g, 'count');
  const [a, b, c] = g.players;
  g.remove(b.id);
  assert.ok(g.events.some(e => e.k === 'quit' && e.id === b.id));
  g.remove(c.id);
  until(g, 'play'); run(g, .1);
  assert.equal(g.phase, 'over');
  assert.equal(g.result.winner, a.id);
});

test('junção: nos times, quando um time inteiro sai, a vitória é do time que ficou, para todos dele', () => {
  const g = new Game(seeded(5));
  for (const n of ['Ana', 'Bia', 'Caio', 'Davi']) g.add(n);
  g.setMode('times', 2);
  const [a, b, c, d] = g.players;
  g.pickTeam(a, 1); g.pickTeam(b, 1); g.pickTeam(c, 2); g.pickTeam(d, 2);
  assert.ok(g.start(), g.blocked); until(g, 'play');
  g.eventNext = g.spawnNext = 999;
  g.remove(c.id); run(g, .1);
  assert.equal(g.phase, 'play', 'ainda há alguém do time 2 de pé');
  g.remove(d.id); run(g, .1);
  assert.equal(g.phase, 'over');
  assert.equal(g.result.team, 1);
  assert.deepEqual([...g.result.winners].sort(), [a.id, b.id].sort());
});
