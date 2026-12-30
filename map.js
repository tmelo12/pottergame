// Gera um salão novo a cada partida: simetria, paredes, centro, livros, pontos de partida e ambiente.
import { CELL, COLS, ROWS, THEMES } from './public/shared.js';

export const WALL = 1, BOOKS = 2;
const MX = COLS - 1, MY = ROWS - 1, CC = MX / 2, CR = MY / 2;
const idx = (c, r) => r * COLS + c;
const range = n => Array.from({ length: n }, (_, i) => i);
const bar = n => range(n).map(i => [i, 0]);
const turn = cells => cells.map(([c, r]) => [-r, c]);

// Cada simetria devolve todas as cópias de uma célula.
const SYMMETRY = {
  quatro: (c, r) => [[c, r], [MX - c, r], [c, MY - r], [MX - c, MY - r]],
  espelho: (c, r) => [[c, r], [MX - c, r]],
  deitado: (c, r) => [[c, r], [c, MY - r]],
  giro: (c, r) => [[c, r], [MX - c, MY - r]],
  livre: (c, r) => [[c, r]],
};

// Peças de parede. n(k) devolve um inteiro de 0 a k-1.
const PIECES = [
  n => bar(3 + n(4)),                                                             // muro
  n => [...bar(2 + n(3)), ...turn(bar(2 + n(3)))],                                // quina
  n => { const k = 1 + n(2); return [...bar(2 * k + 1), ...range(2 + n(2)).map(i => [k, i])]; }, // tê
  () => [[1, 0], [0, 1], [1, 1], [2, 1], [1, 2]],                                 // cruz
  n => { const w = 4 + n(2), d = 1 + n(2); return [...bar(w), ...range(d).flatMap(i => [[0, i + 1], [w - 1, i + 1]])]; }, // alcova
  () => [[0, 0], [1, 0], [0, 1], [1, 1]],                                         // bloco
  n => range(2 + n(3)).flatMap(i => [[i, i], [i + 1, i]]),                        // escada
  n => range(2 + n(2)).map(i => [i * 3, 0]),                                      // colunata
  () => range(25).map(i => [i % 5, Math.floor(i / 5)]).filter(([c, r]) => Math.round(Math.hypot(c, r)) === 4), // arco
];
const CENTERS = [
  [[19, 11], [20, 11], [19, 12], [20, 12]],
  [[17, 9], [22, 9], [17, 14], [22, 14]],
  [[19, 9], [20, 9], [17, 11], [17, 12], [22, 11], [22, 12], [19, 14], [20, 14]],
  [[19, 10], [20, 10], [19, 13], [20, 13]],
  [],
];

function spawnRing(rng, sym) {
  // Seis pontos espaçados na borda. Mapas espelhados usam ângulos que também se espelham.
  const base = sym === 'giro' || sym === 'livre' ? rng() * Math.PI / 3 : Math.floor(rng() * 2) * Math.PI / 6;
  const bend = v => Math.sign(v) * Math.abs(v) ** .7;
  return range(6).map(i => {
    const a = base + i * Math.PI / 3;
    return [Math.round(CC + bend(Math.cos(a)) * 17), Math.round(CR + bend(Math.sin(a)) * 9.2)];
  });
}

function connected(grid) {
  const start = grid.findIndex(v => v !== WALL), seen = new Uint8Array(grid.length), queue = [start];
  seen[start] = 1;
  for (let q = 0; q < queue.length; q++) {
    const i = queue[q], c = i % COLS;
    for (const j of [c ? i - 1 : -1, c < MX ? i + 1 : -1, i - COLS, i + COLS])
      if (j >= 0 && j < grid.length && !seen[j] && grid[j] !== WALL) { seen[j] = 1; queue.push(j); }
  }
  return grid.every((v, i) => v === WALL || seen[i]);
}

function build(rng, simple) {
  const n = k => Math.floor(rng() * k), pick = a => a[n(a.length)];
  const sym = pick(Object.keys(SYMMETRY)), copies = SYMMETRY[sym], spawns = spawnRing(rng, sym);
  const grid = new Uint8Array(COLS * ROWS);
  for (const [c, r] of pick(CENTERS)) grid[idx(c, r)] = WALL;

  const place = cells => {
    const gap = rng() < .3 ? 1 : 2, all = [];
    for (const cell of cells) for (const [c, r] of copies(...cell)) {
      if (c < 1 || r < 1 || c > MX - 1 || r > MY - 1 || Math.hypot(c - CC, r - CR) < 4.8) return 0;
      if (spawns.some(s => Math.hypot(s[0] - c, s[1] - r) < 3.3)) return 0;
      for (let y = Math.max(0, r - gap); y <= Math.min(MY, r + gap); y++)
        for (let x = Math.max(0, c - gap); x <= Math.min(MX, c + gap); x++) if (grid[idx(x, y)]) return 0;
      all.push(idx(c, r));
    }
    for (const i of all) grid[i] = WALL;
    return all.length;
  };
  const target = 42 + n(46);
  for (let tries = 0, total = 0; !simple && tries < 260 && total < target; tries++) {
    let cells = pick(PIECES)(n);
    for (let k = n(4); k > 0; k--) cells = turn(cells);
    if (n(2)) cells = cells.map(([c, r]) => [-c, r]);
    const dc = n(COLS), dr = n(ROWS);
    total += place(cells.map(([c, r]) => [c + dc, r + dr]));
  }
  if (!connected(grid)) return null;

  // Livros: cada estilo dá uma nota às células e as mais altas recebem uma pilha.
  const free = range(grid.length).filter(i => {
    const c = i % COLS, r = Math.floor(i / COLS);
    return !grid[i] && Math.hypot(c - CC, r - CR) >= 2.8 && spawns.every(s => Math.hypot(s[0] - c, s[1] - r) >= 2.9);
  });
  const lattice = range(9 * 6).map(() => rng()), off = n(4), flat = n(2), rho = .45 + rng() * .3;
  const styles = {
    dispersa: [1, () => 0],
    ilhas: [.3, (c, r) => {
      const x = c / COLS * 8, y = r / ROWS * 5, i = Math.floor(x), j = Math.floor(y), u = x - i, v = y - j, at = (a, b) => lattice[b * 9 + a];
      return (at(i, j) * (1 - u) + at(i + 1, j) * u) * (1 - v) + (at(i, j + 1) * (1 - u) + at(i + 1, j + 1) * u) * v;
    }],
    estantes: [.95, (c, r) => {
      const [line, along] = flat ? [r, c] : [c, r];
      return line % 4 === off && (along + line * 2) % 7 < 5 ? 1 : 0;   // sempre sobra passagem na fileira
    }],
    anel: [.35, (c, r) => 1 - Math.abs(Math.hypot((c - CC) / 20, (r - CR) / 12) - rho) * 2.2],
  };
  const style = pick(Object.keys(styles)), [chaos, score] = styles[style];
  const mirrored = rng() < .55, luck = new Map();
  const rank = i => {
    // Com livros espelhados, todas as cópias de uma célula dividem a mesma nota.
    const [c, r] = mirrored ? copies(i % COLS, Math.floor(i / COLS)).sort((a, b) => idx(...a) - idx(...b))[0] : [i % COLS, Math.floor(i / COLS)];
    const key = idx(c, r);
    if (!luck.has(key)) luck.set(key, score(c, r) + rng() * chaos);
    return luck.get(key);
  };
  free.map(i => [rank(i), i]).sort((a, b) => b[0] - a[0]).slice(0, Math.round(free.length * (.15 + rng() * .1))).forEach(([, i]) => { grid[i] = BOOKS; });
  return { grid, sym, style, spawns };
}

export function generateMap(rng = Math.random, lastTheme = null) {
  let map = null;
  for (let i = 0; i < 40 && !map; i++) map = build(rng, false);
  map ??= build(rng, true);
  const themes = Object.keys(THEMES).filter(t => t !== lastTheme);
  const px = ([c, r]) => ({ x: (c + .5) * CELL, y: (r + .5) * CELL });
  const core = range(COLS * ROWS).filter(i => !map.grid[i]).map(i => [i % COLS, Math.floor(i / COLS)])
    .sort((a, b) => Math.hypot(a[0] - CC, a[1] - CR) - Math.hypot(b[0] - CC, b[1] - CR))[0];
  return { ...map, theme: themes[Math.floor(rng() * themes.length)], spawns: map.spawns.map(px), core: px(core) };
}
