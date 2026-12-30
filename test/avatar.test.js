import test from 'node:test';
import assert from 'node:assert/strict';
import { Game } from '../game.js';
import { HOUSES } from '../public/shared.js';
import { BOTS, CHOICES, FEMALE, HOUSE_LOOK, PLAIN, clean, plain, random, read, write } from '../public/avatar.js';

const LEN = Object.keys(CHOICES).length, MAN = '038431010', WOMAN = '147200104';

test('avatar: o texto vai e volta igual, e o que não existe é recusado', () => {
  for (let i = 0; i < 500; i++) { const a = random(), code = write(a); assert.equal(code.length, LEN); assert.deepEqual(read(code), a); assert.equal(clean(code), code); }
  const last = Object.values(CHOICES).map(l => l.length - 1), top = i => MAN.slice(0, i) + (last[i] + 1).toString(36) + MAN.slice(i + 1);
  for (const [i] of last.entries()) assert.equal(clean(top(i)), null, `opção a mais na posição ${i}`);
  for (const bad of [undefined, null, 5, {}, [MAN], '', MAN + '0', MAN.slice(1), MAN.toUpperCase().replace('0', 'A'), '-' + MAN.slice(1), ' ' + MAN.slice(1), '<b>000000']) assert.equal(clean(bad), null, String(bad));
});

test('avatar: barba e bigode só no masculino; o resto vale para os dois', () => {
  assert.equal(clean('1384' + '5' + '1010'), '1384' + '0' + '1010'); assert.equal(clean('0384' + '5' + '1010'), '0384' + '5' + '1010');
  const seen = Object.fromEntries(Object.keys(CHOICES).map(k => [k, [new Set(), new Set()]]));
  for (let i = 0; i < 6000; i++) { const a = random(); for (const k in a) seen[k][a.sex].add(a[k]); }
  for (const [k, list] of Object.entries(CHOICES)) if (k !== 'sex') for (const sex of [0, FEMALE]) assert.equal(seen[k][sex].size, k === 'beard' && sex === FEMALE ? 1 : list.length, `sorteio de ${k}`);
});

test('avatar: toda opção tem um nome só dela, e os prontos existem', () => {
  for (const [k, list] of Object.entries(CHOICES)) { const names = list.map(o => [].concat(o)[0]); assert.equal(new Set(names).size, names.length, k); }
  assert.deepEqual(Object.keys(HOUSE_LOOK).sort(), Object.keys(HOUSES).sort());
  for (const code of [...Object.values(HOUSE_LOOK), ...PLAIN, ...Object.values(BOTS)]) assert.equal(clean(code), code);
  for (const id of [0, 1, 7, -3, 2.5, 1e9, NaN, undefined]) assert.ok(clean(plain(id)), String(id));
  assert.equal(new Set(Object.values(BOTS)).size, 6);
});

test('sala: cada um entra com o seu avatar, e quem não mandou recebe um pronto', () => {
  const g = new Game(), a = g.add('Ana', false, WOMAN), b = g.add('Bia'), c = g.add('Cid', false, 'zzzzzzzzz'); for (let i = 0; i < 3; i++) g.addBot();
  assert.equal(a.avatar, WOMAN); assert.equal(b.avatar, plain(b.id)); assert.equal(c.avatar, plain(c.id));
  const players = g.roomState().players; assert.equal(players[0].avatar, WOMAN); for (const p of players.filter(p => p.bot)) assert.equal(p.avatar, BOTS[p.name], p.name);
});

const until = (g, phase) => { for (let i = 0; i < 1200 && g.phase !== phase; i++) g.tick(1 / 60); assert.equal(g.phase, phase); };
test('avatar: muda no salão e não muda depois que as casas saem; a tela de vitória mostra o de cada um', () => {
  const g = new Game(), a = g.add('Ana', false, WOMAN), b = g.add('Bia', false, MAN);
  g.setAvatar(a, MAN); assert.equal(a.avatar, MAN); g.setAvatar(a, 'nada'); g.setAvatar(a, null); assert.equal(a.avatar, MAN); g.setAvatar(a, WOMAN);
  g.start(); assert.equal(g.phase, 'reveal'); g.setAvatar(a, MAN); assert.equal(a.avatar, WOMAN);
  until(g, 'play'); g.setAvatar(a, MAN); assert.equal(a.avatar, WOMAN);
  g.kill(b, a); until(g, 'over');
  assert.deepEqual(g.result.rows.map(r => [r.id, r.avatar]), [[a.id, WOMAN], [b.id, MAN]]);
});
