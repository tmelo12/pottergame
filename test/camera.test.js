import test from 'node:test';
import assert from 'node:assert/strict';
import { aimCamera, LIFT } from '../public/camera.js';
import { W, H } from '../public/shared.js';

const SKY = 56, dt = 1 / 60;
// Telas: computador, notebook, celular deitado (com placar em cima), celular em pé, tablet.
const SCREENS = { pc: [1920, 0, 970], notebook: [1366, 0, 650], deitado: [844, 60, 330], em_pe: [390, 110, 734], tablet: [1024, 70, 698] };
const SPOTS = [[W / 2, H / 2], [40, 40], [W - 40, H - 40], [40, H - 40], [W - 40, 30], [800, 60]];
const center = (v, width, top, height, p) => [v.x + p.x * v.s - width / 2, v.y + (p.y - LIFT) * v.s - (top + height / 2)];
const settle = (cam, o, n = 120) => { let v; for (let i = 0; i < n; i++) v = aimCamera(cam, { ...o, dt }); return v; };

test('o mago fica no centro da tela em todas as telas, também nas bordas e cantos do salão', () => {
  for (const [name, [width, top, height]] of Object.entries(SCREENS)) for (const [x, y] of SPOTS) {
    const cam = { x: 0, y: 0, s: 0, id: null }, p = { id: 3, x, y };
    const v = aimCamera(cam, { width, top, height, W, H, sky: SKY, follow: p, dt });
    const [dx, dy] = center(v, width, top, height, p);
    assert.ok(Math.abs(dx) < .01 && Math.abs(dy) < .01, `${name} em ${x},${y}: fora do centro por ${dx.toFixed(1)},${dy.toFixed(1)}`);
  }
});

test('andando, a câmera acompanha sem ficar para trás', () => {
  const [width, top, height] = SCREENS.pc, cam = { x: 0, y: 0, s: 0, id: null }, p = { id: 1, x: 100, y: 500 };
  for (let i = 0; i < 240; i++) {
    p.x += 280 * dt; p.y -= 120 * dt;
    const v = aimCamera(cam, { width, top, height, W, H, sky: SKY, follow: p, dt });
    const [dx, dy] = center(v, width, top, height, p);
    assert.ok(Math.hypot(dx, dy) < .01, `quadro ${i}: ${dx},${dy}`);
  }
});

test('ao girar o celular ou mudar o tamanho da janela, o mago continua no centro', () => {
  const cam = { x: 0, y: 0, s: 0, id: null }, p = { id: 1, x: 60, y: 900 };
  for (const [width, top, height] of [SCREENS.em_pe, SCREENS.deitado, SCREENS.pc, SCREENS.notebook]) {
    const v = settle(cam, { width, top, height, W, H, sky: SKY, follow: p });
    const [dx, dy] = center(v, width, top, height, p);
    assert.ok(Math.hypot(dx, dy) < .01, `${width}x${height}: ${dx},${dy}`);
  }
});

test('no computador a câmera chega perto o bastante para seguir o mago', () => {
  const [width, top, height] = SCREENS.pc, v = aimCamera({ s: 0, x: 0, y: 0, id: null }, { width, top, height, W, H, sky: SKY, follow: { id: 1, x: 800, y: 480 }, dt });
  assert.ok(width / v.s < W && height / v.s < H, 'o salão inteiro não deve caber enquanto a câmera segue');
});

test('sem mago para seguir aparece o salão inteiro, centralizado', () => {
  for (const [width, top, height] of Object.values(SCREENS)) {
    const v = aimCamera({ s: 0, x: 0, y: 0, id: null }, { width, top, height, W, H, sky: SKY, follow: null, dt });
    assert.ok(v.x >= -.01 && v.x + W * v.s <= width + .01 && v.y - SKY * v.s >= top - .01 && v.y + H * v.s <= top + height + .01);
  }
});

test('espectador: ao trocar de mago a câmera desliza até ele e depois o segue no centro', () => {
  const [width, top, height] = SCREENS.em_pe, cam = { x: 0, y: 0, s: 0, id: null }, a = { id: 1, x: 200, y: 200 }, b = { id: 2, x: 1400, y: 800 };
  settle(cam, { width, top, height, W, H, sky: SKY, follow: a });
  const v1 = aimCamera(cam, { width, top, height, W, H, sky: SKY, follow: b, dt });
  assert.ok(Math.hypot(...center(v1, width, top, height, b)) > 50, 'não pula de uma vez para o outro mago');
  const v2 = settle(cam, { width, top, height, W, H, sky: SKY, follow: b });
  assert.ok(Math.hypot(...center(v2, width, top, height, b)) < .01);
  b.x -= 30; const v3 = aimCamera(cam, { width, top, height, W, H, sky: SKY, follow: b, dt });
  assert.ok(Math.hypot(...center(v3, width, top, height, b)) < .01);
});
