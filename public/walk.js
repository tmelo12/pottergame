// O andar do mago. O servidor decide a partida com estas contas, e o navegador faz as mesmas com o próprio mago,
// para ele responder na hora, sem esperar a volta da rede.
import { W, H, CELL, COLS, ROWS, BOLT } from './shared.js';

const R = 15, clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export const COOL = BOLT.every;   // segundos entre um feitiço e outro
export const has = (p, k, now) => (p.fx[k] ?? 0) > now;
export const radius = (p, now) => (has(p, 'mini', now) ? 10 : has(p, 'giga', now) ? 19 : R);

export function cell(grid, x, y) {
  if (x < 0 || y < 0 || x >= W || y >= H) return 1;
  return grid[Math.floor(y / CELL) * COLS + Math.floor(x / CELL)];
}
export function collide(grid, e, r) {
  let hit = false;
  const c0 = Math.floor((e.x - r) / CELL), c1 = Math.floor((e.x + r) / CELL);
  const r0 = Math.floor((e.y - r) / CELL), r1 = Math.floor((e.y + r) / CELL);
  for (let j = Math.max(0, r0); j <= Math.min(ROWS - 1, r1); j++) for (let i = Math.max(0, c0); i <= Math.min(COLS - 1, c1); i++) {
    if (!grid[j * COLS + i]) continue;
    const nx = clamp(e.x, i * CELL, (i + 1) * CELL), ny = clamp(e.y, j * CELL, (j + 1) * CELL);
    const dx = e.x - nx, dy = e.y - ny, d = Math.hypot(dx, dy);
    if (d >= r || d === 0) continue;
    e.x = nx + dx / d * r; e.y = ny + dy / d * r; hit = true;
  }
  const x = clamp(e.x, r, W - r), y = clamp(e.y, r, H - r);
  if (x !== e.x || y !== e.y) hit = true;
  e.x = x; e.y = y;
  return hit;
}

// Um passo de dt segundos que termina no instante now. at: o salão, se o chão está encerado e se há uma lesma por perto.
export function walk(p, input, now, dt, { grid, ice, slug }, onDash) {
  let { dx, dy } = input;
  const l = Math.hypot(dx, dy);
  if (l > 1) { dx /= l; dy /= l; }
  if (has(p, 'confuso', now)) { dx = -dx; dy = -dy; }
  p.a = input.a;
  let speed = 205;
  if (has(p, 'veloz', now)) speed *= 1.35;
  if (has(p, 'veu', now)) speed *= 1.25;
  if (has(p, 'mini', now)) speed *= 1.12;
  if (has(p, 'giga', now)) speed *= .9;
  if (p.pet?.type === 'raposa') speed *= 1.25;
  p.slow = slug || has(p, 'lento', now);
  if (p.slow) speed *= .55;
  if (has(p, 'preso', now)) speed = 0;
  if (ice) speed *= 1.15;
  if (now - (p.press.dash ?? -9) < .18 && now >= p.dashAt && speed > 0) {
    const a = l > .1 ? Math.atan2(dy, dx) : p.a;
    p.dashUntil = now + .17; p.inv = Math.max(p.inv, now + .2); p.dashAt = now + (p.house === 'vento' ? 1.6 : 2.5);
    p.dvx = Math.cos(a) * 640; p.dvy = Math.sin(a) * 640; p.press.dash = -9;
    onDash?.();
  }
  if (now < p.dashUntil) { p.vx = p.dvx; p.vy = p.dvy; }
  else {
    const k = 1 - Math.exp(-dt * (ice ? 1.6 : 16));
    p.vx += (dx * speed - p.vx) * k; p.vy += (dy * speed - p.vy) * k;
  }
  p.kx *= Math.exp(-dt * 6); p.ky *= Math.exp(-dt * 6);
  const { x: ox, y: oy } = p;
  p.x += (p.vx + p.kx) * dt; p.y += (p.vy + p.ky) * dt;
  collide(grid, p, radius(p, now));
  // Um empurrão contra uma quina pode jogar o centro para dentro de outra célula: desfaz o passo.
  if (cell(grid, p.x, p.y)) { p.x = ox; p.y = oy; p.kx = p.ky = 0; }
}
