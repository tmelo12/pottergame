import test from 'node:test';
import assert from 'node:assert/strict';

// Um navegador de mentira, só com o que tela.js usa: um celular de 390 x 750 em pé.
const handlers = {}, docHandlers = {}, classes = new Set(), props = {};
const on = (bag, t, f) => { (bag[t] ??= []).push(f); };
Object.assign(globalThis, {
  innerWidth: 390, innerHeight: 750, localStorage: {},
  addEventListener: (t, f) => on(handlers, t, f),
  visualViewport: { addEventListener() {} },
  document: {
    activeElement: null, fullscreenElement: null, addEventListener: (t, f) => on(docHandlers, t, f),
    documentElement: { classList: { toggle: (k, v) => (v ? classes.add(k) : classes.delete(k)) }, style: { setProperty: (k, v) => { props[k] = v; }, removeProperty: k => { delete props[k]; } } },
  },
});
Object.defineProperty(globalThis, 'screen', { value: { orientation: { lock: () => Promise.reject(new Error('não deixa')), unlock() {} } }, configurable: true });
const tela = await import('../public/tela.js');
tela.setup(() => true);
const resize = (w, h) => { globalThis.innerWidth = w; globalThis.innerHeight = h; for (const f of handlers.resize) f(); };
// Um elemento com o retângulo que o navegador daria, na tela em pé.
const el = r => ({ getBoundingClientRect: () => ({ ...r, right: r.left + r.width, bottom: r.top + r.height }) });

test('tela deitada: sem pedido, nada gira e as classes seguem o tamanho da tela', () => {
  assert.equal(tela.deitado(), false);
  assert.ok(classes.has('tall') && classes.has('narrow') && !classes.has('short'));
  assert.deepEqual(tela.point(10, 20), { x: 10, y: 20 });
});

test('tela deitada: onde o navegador não trava, a página gira e toques e retângulos viram o quadro deitado', async () => {
  assert.equal(await tela.toggle(null), 'gira');
  assert.equal(tela.deitado(), true);
  assert.equal(tela.width(), 750); assert.equal(tela.height(), 390);
  assert.ok(classes.has('deitado') && classes.has('short') && !classes.has('tall'));
  assert.equal(props['--fw'], '750px'); assert.equal(props['--vh'], '3.9px');
  // O alto da página fica na direita do aparelho: um toque no canto de cima à direita do aparelho
  // é o canto de cima à esquerda do quadro; o de baixo à direita é o de cima à direita.
  assert.deepEqual(tela.point(390, 0), { x: 0, y: 0 });
  assert.deepEqual(tela.point(390, 750), { x: 750, y: 0 });
  assert.deepEqual(tela.point(0, 750), { x: 750, y: 390 });
  // Um botão no alto à direita do quadro aparece, no aparelho, embaixo à direita.
  const b = tela.box(el({ left: 340, top: 690, width: 40, height: 50 }));
  assert.deepEqual([b.left, b.top, b.width, b.height], [690, 10, 50, 40]);
  // O ponto do meio do retângulo é o mesmo pelos dois caminhos.
  const m = tela.point(340 + 20, 690 + 25);
  assert.deepEqual([m.x, m.y], [b.left + b.width / 2, b.top + b.height / 2]);
});

test('tela deitada: com o aparelho virado sozinho, o giro sai; ao desligar, volta tudo', async () => {
  resize(750, 390);
  assert.equal(tela.deitado(), false);
  assert.deepEqual(tela.point(5, 6), { x: 5, y: 6 });
  resize(390, 750);
  assert.equal(tela.deitado(), true);
  await tela.toggle(null);
  assert.equal(tela.deitado(), false);
  assert.ok(!classes.has('deitado') && !('--fw' in props));
  assert.equal(localStorage.deitar, '0');
});

test('tela deitada: no computador (sem toque) a página nunca gira', async () => {
  tela.setup(() => false);
  await tela.toggle(null);
  assert.equal(tela.wanted(), true);
  assert.equal(tela.deitado(), false);
  await tela.toggle(null);
});
