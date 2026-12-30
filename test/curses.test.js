import test from 'node:test';
import assert from 'node:assert/strict';
import { Game } from '../game.js';
import { EVENTS } from '../public/shared.js';
import { CURSES, Herald, woes } from '../public/curses.js';

const seeded = s => () => { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
// Uma partida parada, com Ana (1), Bia (2) e Caio (3) longe um do outro. ler() devolve o que cada um vê na notícia seguinte.
function sala(mode) {
  const g = new Game(seeded(3)); for (const n of ['Ana', 'Bia', 'Caio', ...(mode ? ['Davi'] : [])]) g.add(n);
  if (mode) { g.mode = mode; g.teamSize = 2; g.players.forEach((p, i) => { p.team = i < 2 ? 1 : 2; }); }
  g.start(); g.grid.fill(0); g.crateHp.clear(); g.phase = 'play'; g.time = g.phaseEnd = 0; g.clock = 1; g.eventNext = g.spawnNext = 1e9; g.think = () => {};
  g.players.forEach((p, i) => Object.assign(p, { x: 200 + i * 400, y: 300, hp: 100, maxHp: 100, shield: 0, inv: 0, house: 'brasa' }));
  const nome = id => g.player(id).name, vigias = g.players.map(() => new Herald()); let antes = null;
  const ler = () => { const S = JSON.parse(JSON.stringify(g.snapshot())), r = g.players.map((p, i) => vigias[i].read(antes, S, p.id, nome).map(h => `${h.name}: ${h.text}`)); antes = S; return Object.assign(r, { S }); };
  ler(); return { g, p: g.players, ler, passa(s) { for (let i = 0; i < Math.round(s * 60); i++) g.tick(1 / 60); return ler(); } };
}
const nada = [[], [], []];

test('o relógio parado avisa todos os rivais, com o nome de quem pegou, e só uma vez', () => {
  const { g, p, ler, passa } = sala(); g.collect(p[0], { type: 'relogio' });
  assert.deepEqual([...ler()], [[], ['Lentidão: Ana pegou o Relógio parado'], ['Lentidão: Ana pegou o Relógio parado']]);
  for (let i = 0; i < 5; i++) assert.deepEqual([...passa(1)], nada);
});

test('nos times, o colega de quem causou não é avisado', () => {
  const { g, p, ler } = sala('times'); g.collect(p[0], { type: 'relogio' });
  assert.deepEqual([...ler()].map(l => l.length), [0, 0, 1, 1]);
});

test('o que você mesmo pega, a gralha e os grandes feitiços dizem de onde veio', () => {
  let s = sala(); s.g.collect(s.p[1], { type: 'tinta' }); assert.deepEqual([...s.ler()], [[], ['Visão manchada: Você pegou a Tinta viva'], []]);
  s.g.collect(s.p[2], { type: 'geleia' }); assert.deepEqual([...s.ler()], [[], [], ['Lentidão: Você pegou a Geleia sonolenta']]);
  s = sala(); s.g.collect(s.p[2], { type: 'gralha' }); assert.deepEqual([...s.ler()], [[], ['Direção invertida: Gralha de Caio'], []]);
  s = sala(); s.p[0].house = 'eclipse'; s.g.castGrand(s.p[0]); assert.deepEqual([...s.ler()], [[], ['Escuridão: Ana lançou Noite Súbita'], ['Escuridão: Ana lançou Noite Súbita']]);
  // As raízes só alcançam quem está perto.
  s = sala(); s.p[0].house = 'raiz'; s.g.castGrand(s.p[0]); assert.deepEqual([...s.ler()], [[], ['Pés presos: Ana lançou Jardim Faminto'], []]);
});

test('pegar de novo enquanto ainda vale avisa outra vez', () => {
  const { g, p, ler, passa } = sala(); g.collect(p[0], { type: 'relogio' }); ler(); passa(2);
  g.collect(p[1], { type: 'geleia' }); assert.deepEqual(ler()[1], ['Lentidão: Você pegou a Geleia sonolenta']);
});

test('se o aviso de quem causou se perde na rede, a mensagem ainda aparece', () => {
  const { g, p } = sala(), v = new Herald(), nome = () => { throw Error('não há nome'); }; const antes = g.snapshot();
  g.collect(p[0], { type: 'relogio' }); Object.assign(p[0], { house: 'eclipse' }); g.castGrand(p[0]); g.collect(p[0], { type: 'gralha' });
  const S = g.snapshot(); S.ev = []; assert.deepEqual(v.read(antes, S, 2, nome).map(h => h.text), [CURSES.lento.text, CURSES.confuso.text, CURSES.escuro.text]);
  // Também para quem volta à partida e não tem notícia anterior.
  assert.equal(v.read(undefined, S, 2, nome).length, 3);
});

test('perto da lesma lunar avisa uma vez, e só avisa de novo depois de um bom tempo longe', () => {
  const { g, p, passa } = sala(); p[0].pet = { type: 'lesma', until: 1e9 }; const vai = x => { p[1].x = x; };
  vai(260); assert.deepEqual(passa(.1)[1], ['Lentidão: Saia de perto da Lesma lunar']); assert.deepEqual(passa(3)[1], []);
  vai(900); passa(2); vai(260); assert.deepEqual(passa(.1)[1], []);
  vai(900); passa(9); vai(260); assert.deepEqual(passa(.1)[1], ['Lentidão: Saia de perto da Lesma lunar']);
  // Outra partida: o relógio volta ao começo, e a memória também.
  vai(900); passa(1); g.clock = 1; vai(260); assert.deepEqual(passa(.1)[1].length, 1);
});

test('eventos do salão avisam todos quando começam, menos o chá, e o desabamento avisa uma vez', () => {
  for (const type of Object.keys(EVENTS)) {
    const { g, passa } = sala(); g.bag = [type]; g.eventNext = g.clock + 3.05;
    assert.deepEqual([...passa(1)], nada, `${type}: no anúncio, só a faixa do alto`);
    const r = []; for (let i = 0; i < 30; i++) r.push(...passa(.1).flat()); const espera = `${EVENTS[type].name}: ${EVENTS[type].text}`;
    assert.deepEqual(r.filter(x => x === espera).length, type === 'cha' ? 0 : 3, type);
  }
  const { g, passa } = sala(); g.clock = 87.9; g.eventNext = 1e9; assert.deepEqual([...passa(.2)], Array(3).fill(['Salão desabando: Corra para o centro'])); assert.deepEqual([...passa(1)], nada);
});

test('quem caiu não recebe mensagem nem símbolo novo', () => {
  const { g, p, ler } = sala(); p[1].alive = false; p[1].hp = 0; ler(); g.collect(p[0], { type: 'relogio' }); assert.deepEqual(ler()[1], []);
});

test('o aro do símbolo começa cheio e se esvazia junto com o efeito', () => {
  for (const [k, faz] of Object.entries({ lento: (g, p) => g.collect(p[0], { type: 'relogio' }), confuso: (g, p) => g.collect(p[0], { type: 'gralha' }), tinta: (g, p) => g.collect(p[1], { type: 'tinta' }),
    escuro: (g, p) => { p[0].house = 'eclipse'; g.castGrand(p[0]); }, preso: (g, p) => { p[0].house = 'raiz'; g.castGrand(p[0]); } })) {
    const { g, p, ler, passa } = sala(); g.hurt = () => false; faz(g, p); const eu = S => S.p.find(q => q.id === 2), S = ler().S;
    assert.deepEqual(woes(S, eu(S)), [[k, 1]], k);
    const m = passa(CURSES[k].dur / 2).S, [[, meio]] = woes(m, eu(m)); assert.ok(Math.abs(meio - .5) < .06, `${k}: ${meio}`);
    const f = passa(CURSES[k].dur / 2 + .1).S; assert.deepEqual(woes(f, eu(f)), [], k);
  }
});

test('névoa e chão encerado aparecem só no seu mago; perto da lesma, o aro fica vazio', () => {
  const p = { id: 1, al: true, fx: {} }, S = e => ({ e, p: [p], ev: [] });
  for (const type of ['nevoa', 'gelo']) { assert.deepEqual(woes(S({ type, on: true, left: 5 }), p, true), [[type, .5]]); assert.deepEqual(woes(S({ type, on: true, left: 5 }), p), []); assert.deepEqual(woes(S({ type, on: false, left: 2 }), p, true), []); }
  assert.deepEqual(woes(S({ type: 'estrelas', on: true, left: 5 }), p, true), []);
  p.fx = { lento: .1, veloz: 3, mini: 4 }; assert.deepEqual(woes(S(null), p, true), [['lento', 0]]);
});
