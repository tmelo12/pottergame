import test from 'node:test';
import assert from 'node:assert/strict';
import { Game } from '../game.js';

const seeded = s => () => { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
test('15 partidas (lote 4) de autômatos sempre terminam, sem ninguém preso em parede', () => {
  const wins = {}, times = [];
  for (let s = 45; s < 60; s++) {
    const g = new Game(seeded(s)); for (let i = 0; i < 6; i++) g.addBot();
    g.start(); let n = 0;
    while (g.phase !== 'over' && n++ < 60 * 260) {
      g.tick(1 / 60);
      for (const p of g.alive) assert.equal(g.cell(p.x, p.y), 0);
      if (n % 60 === 0) JSON.stringify(g.snapshot());
    }
    assert.equal(g.phase, 'over'); times.push(g.clock);
    const w = g.player(g.result.winner)?.house ?? 'empate'; wins[w] = (wins[w] ?? 0) + 1;
  }
  times.sort((a, b) => a - b);
  console.log('vitórias', wins, 'duração mín/mediana/máx', times[0] | 0, times[7] | 0, times[14] | 0);
});
