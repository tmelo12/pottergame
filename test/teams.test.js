import test from 'node:test';
import assert from 'node:assert/strict';
import { Game } from '../game.js';

const seeded = s => () => { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const run = (g, s) => { for (let i = 0; i < s * 60; i++) g.tick(1 / 60); };
function room(n, size = 2, seed = 1) {
  const g = new Game(seeded(seed));
  for (let i = 0; i < n; i++) g.add('J' + i);
  g.setMode('times', size);
  return g;
}
// Começa a partida num salão vazio, sem eventos nem objetos, para o teste controlar tudo.
function play(g) {
  assert.ok(g.start(), g.blocked);
  g.grid.fill(0); g.phase = 'play'; g.eventNext = 999; g.spawnNext = 999;
  for (const p of g.players) { p.shield = 0; p.house = 'raiz'; }
  return g;
}

test('times: quem não escolhe vai para o time com menos gente, e os times ficam equilibrados', () => {
  for (const [n, size, want] of [[2, 2, [1, 1]], [3, 2, [2, 1]], [4, 2, [2, 2]], [5, 2, [2, 2, 1]], [6, 2, [2, 2, 2]], [4, 3, [2, 2]], [5, 3, [3, 2]], [6, 3, [3, 3]]]) {
    const g = room(n, size);
    assert.equal(g.blocked, '', `${n} em times de ${size}`);
    const count = [0, 0, 0, 0];
    for (const t of g.teamPlan().plan.values()) count[t]++;
    assert.deepEqual(count.filter(Boolean).sort().reverse(), want, `${n} em times de ${size}`);
  }
});

test('times: a escolha de cada um é respeitada e um time cheio não aceita mais ninguém', () => {
  const g = room(4, 2); const [a, b, c, d] = g.players;
  g.pickTeam(a, 3); g.pickTeam(b, 3); g.pickTeam(c, 3);
  assert.deepEqual([a.team, b.team, c.team], [3, 3, 0]);
  g.pickTeam(c, 9); g.pickTeam(c, 1.5); g.pickTeam(c, '2');
  assert.equal(c.team, 0);
  play(g);
  assert.deepEqual([a.team, b.team], [3, 3]);
  assert.equal(c.team, d.team);
  assert.notEqual(c.team, 3);
});

test('times: não começa com todos no mesmo time, nem fora da sala de espera', () => {
  const g = room(3, 3);
  for (const p of g.players) g.pickTeam(p, 1);
  assert.match(g.blocked, /mesmo time/);
  assert.equal(g.start(), false);
  g.pickTeam(g.players[2], 2);
  assert.equal(g.blocked, '');
  assert.ok(g.start());
  g.setMode('solo'); g.pickTeam(g.players[0], 2); g.shuffleTeams();
  assert.equal(g.mode, 'times'); assert.equal(g.players[0].team, 1);
});

test('times: trocar de times de 2 para 3 desfaz o time que deixou de existir', () => {
  const g = room(6, 2); const [a, b, c, d, e] = g.players;
  g.pickTeam(a, 1); g.pickTeam(b, 1); g.pickTeam(c, 3); g.pickTeam(d, 2); g.pickTeam(e, 2);
  g.setMode('times', 3);
  assert.deepEqual([a.team, b.team, c.team, d.team, e.team], [1, 1, 0, 2, 2]);
  g.pickTeam(c, 1); g.pickTeam(g.players[5], 1);
  g.setMode('times', 2);
  assert.equal(g.members(1).length, 2);
  assert.equal(g.players[5].team, 0);
});

test('times: sortear divide todos em times equilibrados', () => {
  const g = room(5, 2, 7); g.shuffleTeams();
  const count = [1, 2, 3].map(t => g.members(t).length).sort();
  assert.deepEqual(count, [1, 2, 2]);
  g.setMode('times', 3); g.shuffleTeams();
  assert.deepEqual([g.members(1).length, g.members(2).length].sort(), [2, 3]);
});

test('times: feitiço passa pelo colega sem ferir e acerta o rival atrás dele', () => {
  const g = room(3, 2); const [a, b, c] = g.players;
  g.pickTeam(a, 1); g.pickTeam(b, 1); g.pickTeam(c, 2);
  play(g);
  Object.assign(a, { x: 300, y: 300 }); Object.assign(b, { x: 380, y: 300 }); Object.assign(c, { x: 470, y: 300 });
  b.shield = 1;
  g.setInput(a, { a: 0, f: true }); run(g, .4);
  assert.equal(b.hp, b.maxHp); assert.equal(b.shield, 1);
  assert.ok(c.hp < c.maxHp);
});

test('times: runa e grandes feitiços poupam o colega, mas a própria runa ainda fere quem armou', () => {
  const g = room(3, 2); const [a, b, c] = g.players;
  g.pickTeam(a, 1); g.pickTeam(b, 1); g.pickTeam(c, 2);
  play(g);
  for (const p of [a, b, c]) Object.assign(p, { x: 500, y: 400 });
  b.x = 530; c.x = 560;
  g.pressKey(a, 'rune'); run(g, 1.7);
  assert.equal(b.hp, b.maxHp); assert.ok(a.hp < a.maxHp); assert.ok(c.hp < c.maxHp);
  for (const h of ['brasa', 'mare', 'raiz', 'vento', 'eclipse', 'quartzo']) {
    const t = room(3, 2); const [x, y, z] = t.players;
    t.pickTeam(x, 1); t.pickTeam(y, 1); t.pickTeam(z, 2);
    play(t); x.house = h; y.hp = y.maxHp = z.hp = z.maxHp = 1000;
    Object.assign(x, { x: 500, y: 300 }); Object.assign(y, { x: 600, y: 300 }); Object.assign(z, { x: 640, y: 420 });
    t.pressKey(x, 'grand'); run(t, 5);
    assert.equal(y.hp, 1000, h);
    assert.ok(!y.fx.escuro && !y.fx.preso, h);
    if (h !== 'eclipse') assert.ok(z.hp < 1000, h); else assert.ok(z.fx.escuro, h);
  }
});

test('times: vence o time que ainda tem alguém de pé, e cada membro ganha uma vitória', () => {
  const g = room(4, 2); const [a, b, c, d] = g.players;
  g.pickTeam(a, 1); g.pickTeam(b, 1); g.pickTeam(c, 2); g.pickTeam(d, 2);
  play(g);
  g.kill(a, c); g.tick(1 / 60);
  assert.equal(g.phase, 'play');
  g.kill(c, b); g.tick(1 / 60);
  assert.equal(g.phase, 'play');
  g.kill(d, b); g.tick(1 / 60);
  assert.equal(g.phase, 'over');
  assert.equal(g.result.team, 1);
  assert.deepEqual(g.result.winners.sort(), [a.id, b.id].sort());
  assert.deepEqual([a.wins, b.wins, c.wins, d.wins], [1, 1, 0, 0]);
  assert.deepEqual(g.result.rows.slice(0, 2).map(r => r.id), [b.id, a.id]);
  const st = g.roomState();
  assert.equal(st.mode, 'times');
  assert.deepEqual(st.players.map(p => p.wins), [1, 1, 0, 0]);
});

test('solo: o ranking soma uma vitória só para o último de pé, partida após partida', () => {
  const g = new Game(seeded(3)); const a = g.add('Ana'), b = g.add('Bia'), c = g.add('Cid');
  for (let round = 0; round < 2; round++) {
    play(g);
    g.kill(b, a); g.kill(c, a); g.tick(1 / 60);
    assert.equal(g.result.team, 0); assert.deepEqual(g.result.winners, [a.id]);
    run(g, 11); assert.equal(g.phase, 'lobby');
  }
  assert.deepEqual([a.wins, b.wins, c.wins], [2, 0, 0]);
  assert.equal(g.snapshot().p.length, 0);
});

test('times: autômatos em times terminam a partida sem atacar colegas', () => {
  for (const [size, seed] of [[2, 4], [3, 5], [2, 6]]) {
    const g = new Game(seeded(seed)); for (let i = 0; i < 6; i++) g.addBot();
    g.setMode('times', size);
    assert.ok(g.start());
    const pairs = [];
    const hurt = g.hurt.bind(g);
    let friendly = 0;
    g.hurt = (p, dmg, owner, raw) => {
      const o = g.player(owner), ok = hurt(p, dmg, owner, raw);
      if (ok && o && o !== p) { pairs.push([o.team, p.team]); if (o.team === p.team) friendly++; }
      return ok;
    };
    let n = 0;
    while (g.phase !== 'over' && n++ < 60 * 260) { g.tick(1 / 60); for (const p of g.alive) assert.equal(g.cell(p.x, p.y), 0); }
    assert.equal(g.phase, 'over', `times de ${size}`);
    assert.ok(pairs.length > 0);
    assert.equal(friendly, 0);
    assert.ok(g.result.winners.length >= 1 || g.result.winner === 0);
    for (const id of g.result.winners) assert.equal(g.player(id).wins, 1);
  }
});
