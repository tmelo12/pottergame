import test from 'node:test';
import assert from 'node:assert/strict';
import { Game } from '../game.js';
import { Ahead, Spells, fly } from '../public/predict.js';
import { cell } from '../public/walk.js';
import { BOLT } from '../public/shared.js';

const seeded = s => () => { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
// Servidor e navegador em tempo simulado, com uma rede entre eles. trip(rng) devolve os ms de cada viagem; stall, [de, até] sem passar nada.
function world({ trip = () => 5, stall = [0, 0], seed = 1, empty = true, start = 0 } = {}) {
  const rng = seeded(seed), g = new Game(seeded(seed + 9)); const p = g.add('Lia'), q = g.add('Rui'); g.start(); g.think = () => {};
  while (g.phase !== 'ready') g.tick(1 / 60);
  if (empty) { g.grid.fill(0); g.crateHp.clear(); Object.assign(p, { x: 800, y: 480 }); Object.assign(q, { x: 100, y: 100 }); }
  if (!start) while (g.phase !== 'play') g.tick(1 / 60);
  g.eventNext = g.spawnNext = 1e9;
  const w = { g, p, q, t: 1000, dash: [], shot: [], shown: [], input: { dx: 0, dy: 0, a: 0, f: false }, n: 0, S: null, old: null, got: [] };
  w.ahead = new Ahead(m => w.dash.push([w.t, m.x, m.y]), (m, c) => { w.shot.push([w.t, c]); w.cast?.(m, c); });
  const queue = [], last = { up: 0, down: 0 };
  const post = (way, f) => { let at = Math.max(last[way], w.t + trip(rng)); if (at >= stall[0] && at < stall[1]) at = stall[1]; last[way] = at; queue.push({ at, f }); queue.sort((a, b) => a.at - b.at); };
  w.send = k => { w.ahead.spot(w.t); const i = { ...w.input, n: ++w.n, k, c: w.ahead.lag === null ? undefined : w.ahead.c }; w.ahead.sent(i, w.t); const m = JSON.parse(JSON.stringify(i)); post('up', () => g.setInput(p, m)); };
  let due = 0, tick = 0, frame = 0, beat = 0;
  w.run = (ms, each = () => {}) => {
    for (const end = w.t + ms; w.t < end; w.t++) {
      while (queue[0]?.at <= w.t) queue.shift().f();
      if (w.t >= tick) { const d = 9 + Math.floor(rng() * 8); g.tick((w.t - (w.was ?? w.t - 10)) / 1000); w.was = w.t; tick = w.t + d;
        if (w.t >= due) { due = w.t + 33; const S = JSON.parse(JSON.stringify({ ...g.snapshot(), me: p.alive ? g.selfState(p) : undefined })); post('down', () => { w.got.push(...S.ev); w.old = w.S; w.S = S; w.ahead.fix(S, p.id, g.grid, w.t); }); } }
      if (w.t >= beat) { beat = w.t + 25; w.send(); }
      if (w.t >= frame) { frame = w.t + 16; const s = w.ahead.spot(w.t); if (s) { const f = { t: w.t, ...s, c: w.ahead.c, real: { x: p.x, y: p.y } }; w.shown.push(f); each(f); } }
    }
  };
  return w;
}
const wifi = { bom: r => 2 + r() * 3, médio: r => 12 + r() ** 2 * 25, ruim: r => 30 + r() ** 2 * 60 };

for (const [name, trip] of Object.entries(wifi)) test(`o seu mago responde em um quadro e anda sem tranco: Wi-Fi ${name}`, () => {
  const w = world({ trip }); w.run(800); const slow = [], jolt = [];
  for (let i = 0; i < 24; i++) {
    const [dx, dy] = [[1, 0], [0, 1], [-1, 0], [0, -1]][i % 4], from = w.ahead.spot(w.t), t0 = w.t; let hit = 0, prev = null;
    Object.assign(w.input, { dx, dy }); w.send();
    w.run(420, f => { if (!hit && (f.x - from.x) * dx + (f.y - from.y) * dy > .5) hit = f.t - t0; if (prev) jolt.push(Math.hypot(f.x - prev.x, f.y - prev.y)); prev = f; });
    Object.assign(w.input, { dx: 0, dy: 0 }); w.send(); w.run(260, f => { jolt.push(Math.hypot(f.x - prev.x, f.y - prev.y)); prev = f; }); slow.push(hit);
  }
  // Andando a 205 por segundo, um quadro de 16 ms percorre 3,3. O dobro disso já seria um tranco visível.
  assert.ok(Math.max(...slow) <= 40, `demorou ${Math.max(...slow)} ms`); assert.ok(Math.max(...jolt) < 7, `tranco de ${Math.max(...jolt)}`);
  w.run(700); const { x, y } = w.shown.at(-1); assert.ok(Math.hypot(x - w.p.x, y - w.p.y) < .5, 'parado, os dois concordam');
});

test('andando reto, a previsão acerta onde o servidor vai estar quando o comando chegar', () => {
  const w = world({ trip: wifi.médio }); w.run(500); w.input.dx = -1; w.send(); w.run(500);
  const seen = [], real = []; w.run(1500, f => { seen.push([f.c, f.x]); real.push([w.g.clock, w.p.x]); });
  for (const [c, x] of seen.slice(0, 70)) { const i = real.findIndex(r => r[0] >= c); if (i > 0) assert.ok(Math.abs(real[i][1] - x) < 8, `${x} e ${real[i][1]}`); }
});

test('a rede trava: o mago segue, espera meio segundo no máximo e se acerta sem salto', () => {
  const w = world({ trip: wifi.bom, stall: [2000, 2350] }); w.run(500); w.input.dx = 1; w.send(); let prev = null, top = 0, still = 0;
  w.run(1500, f => { if (prev) { const d = Math.hypot(f.x - prev.x, f.y - prev.y); top = Math.max(top, d); if (f.t > 1700 && d < 1) still++; } prev = f; });
  assert.ok(top < 9, `salto de ${top}`); assert.equal(still, 0);
  const far = world({ trip: wifi.bom, stall: [2000, 3500] }); far.run(500); far.input.dx = 1; far.send(); let x = 0; far.run(1900, f => { if (f.t < 2050) x = f.x; });
  assert.ok(far.shown.at(-1).x - x < 125, 'sem notícia, não anda para sempre');
});

test('a rede trava no meio das curvas e do impulso: o mago não é puxado de volta', () => {
  for (const [name, stall, seed] of [['trava curta', 150, 2], ['trava longa', 340, 3], ['trava longa', 340, 4]]) {
    const w = world({ trip: wifi.ruim, seed, stall: [2500, 2500 + stall] }); w.run(1300); let pull = 0, prev = null, jolt = 0;
    const look = f => { pull = Math.max(pull, Math.hypot(w.ahead.ex, w.ahead.ey)); if (prev) jolt = Math.max(jolt, Math.hypot(f.x - prev.x, f.y - prev.y)); prev = f; };
    for (const [dx, dy, k] of [[1, 0], [0, 1], [-1, 0], [0, -1], [1, 0], [-1, 0, seed === 4 ? 'dash' : undefined], [0, 1], [1, 0]]) { Object.assign(w.input, { dx, dy }); w.send(k); w.run(190, look); }
    Object.assign(w.input, { dx: 0, dy: 0 }); w.send(); w.run(700, look);
    // Sem isso, meia volta com a rede parada por 340 ms valeria um puxão de uns 100.
    assert.ok(pull < 9, `${name}: puxou ${pull}`); assert.ok(jolt < 13, `${name}: tranco de ${jolt}`); assert.ok(Math.hypot(prev.x - w.p.x, prev.y - w.p.y) < .5, name);
    assert.equal(w.got.filter(e => e.k === 'dash').length, seed === 4 ? 1 : 0); assert.equal(w.dash.length, seed === 4 ? 1 : 0);
  }
});

test('girando o dedo sem parar, a posição do servidor e os empurrões continuam valendo', () => {
  for (const [name, trip] of Object.entries(wifi)) for (const seed of [1, 2, 3]) {
    const w = world({ trip, seed }); w.run(600); let a = 0, off = 0; const spin = ms => w.run(ms, f => { a += .1; Object.assign(w.input, { dx: Math.cos(a), dy: Math.sin(a) }); off = Math.hypot(f.x - f.real.x, f.y - f.real.y); });
    spin(1500); assert.ok(off < 45, `${name}: longe ${off}`); w.p.kx += 900; w.p.ky -= 500; spin(500); assert.ok(off < 45, `${name}: o empurrão não apareceu, longe ${off}`);
    Object.assign(w.input, { dx: 0, dy: 0 }); w.send(); w.run(700); const s = w.shown.at(-1); assert.ok(Math.hypot(s.x - w.p.x, s.y - w.p.y) < .5, name);
  }
});

test('comando atrasado: empurrão e troca de lugar que vieram depois dele continuam valendo', () => {
  const g = new Game(seeded(4)), p = g.add('Lia'); g.add('Rui'); g.start(); g.think = () => {}; while (g.phase !== 'play') g.tick(1 / 60);
  g.grid.fill(0); g.eventNext = g.spawnNext = 1e9; Object.assign(p, { x: 400, y: 400 }); const go = (o, c) => g.setInput(p, { n: 1, a: 0, f: false, dx: 0, dy: 0, ...o, c });
  for (let i = 0; i < 30; i++) g.tick(1 / 60); const c0 = g.clock; for (let i = 0; i < 6; i++) g.tick(1 / 60); p.ky += 300; for (let i = 0; i < 6; i++) g.tick(1 / 60); const y = p.y; assert.ok(y > 415);
  go({ dx: 1 }, c0); assert.ok(p.x > 420 && p.x < 445, `andou ${p.x - 400} pelos 200 ms perdidos`); assert.ok(Math.abs(p.y - y) < 1, 'o empurrão continua');
  const x1 = p.x; go({ dx: 1 }, c0); assert.equal(p.x, x1, 'o mesmo comando não anda duas vezes');
  Object.assign(p, { x: 1200, y: 700, vx: 0, vy: 0, kx: 0, ky: 0 }); g.tick(1 / 60); go({ dx: -1 }, c0); assert.ok(Math.hypot(p.x - 1200, p.y - 700) < 12, 'não volta para antes da troca');
  const far = p.x; for (let i = 0; i < 60; i++) g.tick(1 / 60); go({ dx: 1 }, g.clock - 9); assert.ok(p.x - far < 0 && Math.abs(p.x - far) < 230, 'o passado tem limite'); assert.ok(p.past.length <= 26);
});

test('comando atrasado perto de um impulso: ele não some nem se repete', () => {
  const g = new Game(seeded(6)), p = g.add('Lia'); g.add('Rui'); g.start(); g.think = () => {}; while (g.phase !== 'play') g.tick(1 / 60);
  g.grid.fill(0); g.eventNext = g.spawnNext = 1e9; Object.assign(p, { x: 400, y: 400 }); const seen = [], step = n => { for (let i = 0; i < n; i++) { g.tick(1 / 60); seen.push(...g.snapshot().ev.filter(e => e.k === 'dash')); } };
  step(30); p.dashAt = g.clock + .1; const c0 = g.clock; g.setInput(p, { n: 1, dx: 1, dy: 0, a: 0, f: false, k: 'dash', c: c0 }); step(9); assert.equal(seen.length, 1, 'começou assim que pôde'); const end = p.dashUntil;
  g.setInput(p, { n: 2, dx: 0, dy: 1, a: 0, f: false, c: c0 + .04 }); step(1); assert.equal(seen.length, 1, 'não se repete'); assert.ok(Math.abs(p.dashUntil - end) < .001, 'não some'); assert.ok(p.vy > 600 && Math.abs(p.vx) < 1, 'e segue o rumo novo');
});

test('impulso e feitiço saem na hora, uma vez só, e batem com o que o servidor fez', () => {
  for (const [name, trip] of Object.entries(wifi)) {
    const w = world({ trip, seed: 5 }); w.run(600); w.input.dx = 1; w.run(300);
    const t0 = w.t, x0 = w.ahead.spot(w.t).x; w.send('dash'); w.run(170); assert.ok(w.dash[0][0] - t0 <= 17, name); assert.ok(w.ahead.spot(w.t).x - x0 > 70, `${name}: o impulso aparece logo`);
    w.run(1200); w.input.dx = 0; w.input.f = true; w.send(); w.run(2000); w.input.f = false; w.send(); w.run(900);
    const count = k => w.got.filter(e => e.k === k && e.id === w.p.id).length;
    assert.equal(w.dash.length, 1, name); assert.equal(count('dash'), 1, name);
    assert.ok(count('fire') >= 5); assert.ok(Math.abs(w.shot.length - count('fire')) <= (name === 'ruim' ? 1 : 0), `${name}: ${w.shot.length} e ${count('fire')}`);
    assert.ok(Math.hypot(w.ahead.spot(w.t).x - w.p.x) < .5);
  }
});

test('um toque rápido no botão de atirar lança o feitiço nos dois lados', () => {
  const w = world({ trip: wifi.bom }); w.run(500); w.input.f = true; w.send(); w.t += 1; w.input.f = false; w.send(); w.run(400);
  assert.equal(w.shot.length, 1); assert.equal(w.got.filter(e => e.k === 'fire').length, 1);
});

test('contagem: três segundos sem ninguém andar, e o mago sai assim que ela acaba', () => {
  const w = world({ trip: wifi.médio, start: 1 }); assert.equal(w.g.phase, 'ready'); assert.ok(w.g.clock <= -2.98);
  w.input.dx = 1; w.input.f = true; w.run(2600); assert.equal(w.g.phase, 'ready'); assert.equal(w.p.x, 800); assert.ok(w.shown.every(f => f.x === 800 && f.c < 0)); assert.equal(w.shot.length, 0);
  let zero = 0; w.run(900, f => { if (!zero && f.c >= 0) zero = f.t; if (zero && f.t > zero + 60) assert.ok(f.x > 802); });
  assert.equal(w.g.phase, 'play'); assert.ok(zero); assert.ok(w.p.x > 850); assert.ok(w.shot[0][0] - zero <= 17); assert.equal(w.got.filter(e => e.k === 'go').length, 1);
});

test('na contagem ninguém apanha, corre nem gasta feitiço', () => {
  const g = new Game(seeded(3)); for (let i = 0; i < 6; i++) g.addBot(); g.start(); while (g.phase !== 'ready') g.tick(1 / 60);
  const p = g.players[0], before = JSON.stringify(g.players.map(p => [p.x, p.y, p.hp])); for (const k of ['rune', 'dash', 'grand']) g.pressKey(p, k); g.setInput(p, { dx: 1, dy: 0, a: 0, f: true, n: 1, k: 'dash' });
  const t0 = g.time; while (g.phase === 'ready') { g.tick(1 / 60); if (g.phase === 'ready') assert.equal(JSON.stringify(g.players.map(p => [p.x, p.y, p.hp])), before); }
  assert.ok(Math.abs(g.time - t0 - 3) < .03); assert.equal(g.bolts.length + g.runes.length, 0); assert.equal(p.grand, true); assert.deepEqual(p.press, {});
});

test('no gelo e com o passo lento, a previsão escorrega e pesa igual ao servidor', () => {
  for (const [name, set] of [['gelo', w => { w.g.event = { type: 'gelo', on: true, at: 0, end: 1e9 }; }], ['lento', w => { w.p.fx.lento = 1e9; }], ['veloz', w => { w.p.fx.veloz = 1e9; }], ['confuso', w => { w.p.fx.confuso = 1e9; }],
    ['lesma por perto', w => { w.q.pet = { type: 'lesma', until: 1e9 }; Object.assign(w.q, { x: 850, y: 540 }); }]]) {
    const w = world({ trip: () => 90 }); set(w); w.run(500); w.input.dx = 1; w.send(); w.run(400); w.input.dx = 0; w.input.dy = 1; w.send(); w.run(500);
    const real = w.shown.map(f => [f.c, f.x, f.y]), log = []; w.run(300, () => log.push([w.g.clock, w.p.x, w.p.y])); let n = 0;
    for (const [c, x, y] of log) { const f = real.findLast(r => r[0] <= c); if (f && c - f[0] < .017) { n++; assert.ok(Math.hypot(f[1] - x, f[2] - y) < 5, `${name}: ${f} e ${x}, ${y}`); } }
    assert.ok(n > 1, name);
  }
});

test('com paredes, livros, gelo e empurrões, a previsão não atravessa nada e volta a concordar', () => {
  for (let seed = 1; seed <= 6; seed++) {
    const w = world({ trip: wifi.médio, seed, empty: false }), r = seeded(seed * 7); let top = 0;
    if (seed % 2) w.g.event = { type: 'gelo', on: true, at: 0, end: 1e9 };
    for (let i = 0; i < 40; i++) {
      const a = r() * 7; Object.assign(w.input, { dx: Math.cos(a), dy: Math.sin(a), a }); w.send(r() < .3 ? 'dash' : undefined);
      if (r() < .2) { w.p.kx += 260 * Math.cos(a * 2); w.p.ky += 260 * Math.sin(a * 2); }
      w.run(150 + r() * 250, f => { assert.equal(cell(w.g.grid, w.ahead.me.x, w.ahead.me.y), 0); top = Math.max(top, Math.hypot(f.x - w.p.x, f.y - w.p.y)); });
    }
    Object.assign(w.input, { dx: 0, dy: 0 }); w.run(2600); const s = w.shown.at(-1); assert.ok(Math.hypot(s.x - w.p.x, s.y - w.p.y) < 1, `partida ${seed}`); assert.ok(top < 130, `partida ${seed}: ${top}`);
  }
});

test('o feitiço de um rival é desenhado onde o servidor diz que ele estará, e para na parede', () => {
  const w = world({ trip: wifi.bom }), { g, q } = w; Object.assign(q, { x: 300, y: 200 }); w.run(300); g.bolt(q, .4); const b = g.bolts[0], x0 = b.x, y0 = b.y, c0 = g.clock; w.run(150);
  const id = b.id, old = w.old.b.find(o => o[0] === id), now = w.S.b.find(o => o[0] === id), [x, y] = fly(now, old, w.S.c - w.old.c, .1, g.grid, []), d = BOLT.speed * (w.S.c + .1 - c0) * (q.house === 'eclipse' ? BOLT.fast : 1);
  assert.ok(Math.hypot(x - x0 - Math.cos(.4) * d, y - y0 - Math.sin(.4) * d) < 6);
  g.grid[5 * 40 + 20] = 1; const wall = fly([1, 700, 220, 'mare', '', 0], null, 0, .4, g.grid, []); assert.ok(wall[0] < 800 && wall[0] > 785); assert.equal(wall[2], true);
  const mage = fly([1, 100, 500, 'mare', '', 0], null, 0, .4, g.grid, [{ al: true, h: 'raiz', x: 200, y: 505, fx: {} }]); assert.ok(mage[0] > 170 && mage[0] < 200);
});

test('o seu feitiço aparece na hora e vira o verdadeiro sem pular nem aparecer dobrado', () => {
  for (const [name, trip] of Object.entries(wifi)) {
    const w = world({ trip, seed: 3 }), sp = new Spells(); w.cast = (m, c) => sp.cast(m, c); w.run(600); w.input.a = .3; w.input.f = true; w.send(); const path = [];
    const t0 = w.t; w.run(330, () => { const mages = [{ id: w.p.id, h: w.p.house, x: w.p.x, y: w.p.y, al: true, fx: {} }], l = sp.list(w.S, w.old, w.ahead.c, w.t, w.g.grid, mages, w.p.house); path.push(l.map(b => [b[1], b[2]])); });
    assert.ok(path[1].length === 1, `${name}: apareceu no segundo quadro`); assert.ok(path.slice(1).every(l => l.length === 1), `${name}: ${path.map(l => l.length)}`);
    const step = path.slice(2).map((l, i) => Math.hypot(l[0][0] - path[i + 1][0][0], l[0][1] - path[i + 1][0][1])), v = 560 * .016 * (w.p.house === 'eclipse' ? 1.25 : 1);
    for (const s of step) assert.ok(s > v * .3 && s < v * 2.2, `${name}: ${step.map(s => s.toFixed(1))}`);
  }
});
