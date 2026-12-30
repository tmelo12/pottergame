import test from 'node:test';
import assert from 'node:assert/strict';
import { WHOLE, resolve, handoff, step, options, nearest, best } from '../public/watch.js';

const mago = (id, o = {}) => ({ id, al: true, hp: 100, tm: 0, x: 100 * id, y: 300, ...o });
const S = (...p) => ({ p });

test('na tela pequena, sem escolha, segue um mago de pé; na grande, mostra o salão inteiro', () => {
  const s = S(mago(1, { al: false }), mago(2, { hp: 40 }), mago(3, { hp: 90 }));
  assert.equal(resolve(s, { id: WHOLE, pick: false }, { me: 1, big: false }), 3);
  assert.equal(resolve(s, { id: 2, pick: false }, { me: 1, big: false }), 2);
  assert.equal(resolve(s, { id: 2, pick: false }, { me: 1, big: true }), WHOLE);
});

test('a escolha vale em qualquer tela, também o salão inteiro no celular', () => {
  const s = S(mago(1, { al: false }), mago(2), mago(3));
  assert.equal(resolve(s, { id: 2, pick: true }, { me: 1, big: true }), 2);
  assert.equal(resolve(s, { id: WHOLE, pick: true }, { me: 1, big: false }), WHOLE);
});

test('se o mago escolhido cai, a câmera vai para quem o derrubou; nos times, para um colega de pé', () => {
  const solo = S(mago(1, { al: false }), mago(2, { al: false }), mago(3), mago(4));
  assert.equal(handoff(solo, { id: 2, by: 4 }, 1), 4);
  const spy = { id: handoff(solo, { id: 2, by: 4 }, 1), pick: true };
  assert.equal(resolve(solo, spy, { me: 1, big: true }), 4);
  const times = S(mago(1, { al: false, tm: 1 }), mago(2, { al: false, tm: 1 }), mago(3, { tm: 2, hp: 100 }), mago(4, { tm: 1, hp: 20 }));
  assert.equal(handoff(times, { id: 2, by: 3 }, 1), 4);
  assert.equal(best(times, 1), 4);
  // Sem colega de pé, segue quem derrubou.
  const sobra = S(mago(1, { al: false, tm: 1 }), mago(2, { al: false, tm: 1 }), mago(3, { tm: 2 }), mago(5, { tm: 2 }));
  assert.equal(handoff(sobra, { id: 2, by: 5 }, 1), 5);
});

test('se quem derrubou também já caiu, ou saiu da sala, segue outro mago de pé', () => {
  const s = S(mago(1, { al: false }), mago(3, { hp: 30 }), mago(4, { al: false }));
  assert.equal(resolve(s, { id: 4, pick: true }, { me: 1, big: false }), 3);
  assert.equal(resolve(s, { id: 9, pick: true }, { me: 1, big: true }), 3);
});

test('as setas passam pelos magos de pé na ordem das placas e pelo salão inteiro, dando a volta', () => {
  const s = S(mago(1, { al: false, tm: 2 }), mago(2, { tm: 2 }), mago(3, { tm: 1 }), mago(4, { al: false, tm: 1 }), mago(5, { tm: 1 }));
  assert.deepEqual(options(s, 1), [WHOLE, 3, 5, 2]);
  assert.equal(step(s, WHOLE, 1, 1), 3);
  assert.equal(step(s, 2, 1, 1), WHOLE);
  assert.equal(step(s, WHOLE, -1, 1), 2);
  assert.equal(step(s, 4, 1, 1), 3);   // quem caiu sai da lista: recomeça do começo
});

test('quem só assiste (fora da partida) também escolhe, e você nunca aparece na lista', () => {
  const s = S(mago(2), mago(3));
  assert.deepEqual(options(s, 7), [WHOLE, 2, 3]);
  assert.deepEqual(options(S(mago(1), mago(2)), 1), [WHOLE, 2]);
});

test('tocar perto de um mago escolhe ele; longe de todos, nenhum', () => {
  const s = S(mago(1, { al: false, x: 200, y: 300 }), mago(2, { x: 200, y: 300 }), mago(3, { x: 240, y: 300 }), mago(4, { al: false, x: 205, y: 280 }));
  assert.equal(nearest(s, 205, 282, 40, 1), 2);
  assert.equal(nearest(s, 236, 280, 40, 1), 3);
  assert.equal(nearest(s, 600, 600, 40, 1), null);
});

test('sem ninguém de pé além de você, mostra o salão inteiro', () => {
  assert.equal(resolve(S(mago(1, { al: false })), { id: 3, pick: true }, { me: 1, big: false }), WHOLE);
});
