// Gera um salão novo a cada partida: simetria, pontos de partida, barreiras na borda, paredes, centro, livros e ambiente.
// Todo salão cumpre três regras: ninguém nasce à vista de um rival, a borda não é atalho até o vizinho e o centro tem
// entradas livres por vários lados.
import { CELL, COLS, ROWS, THEMES } from './public/shared.js';

export const WALL = 1, BOOKS = 2;
const MX = COLS - 1, MY = ROWS - 1, CC = MX / 2, CR = MY / 2;
const idx = (c, r) => r * COLS + c;
const range = n => Array.from({ length: n }, (_, i) => i);
const MID = range(COLS * ROWS).map(i => Math.hypot(i % COLS - CC, Math.floor(i / COLS) - CR));   // distância até o centro
const WAY = range(COLS * ROWS).map(i => Math.atan2(Math.floor(i / COLS) - CR, i % COLS - CC));    // e a direção a partir dele
const middle = grid => range(grid.length).reduce((a, i) => (!grid[i] && (a < 0 || MID[i] < MID[a]) ? i : a), -1);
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

// Barreiras entre vizinhos, presas na borda. [lado, fundo, tipo]: fundo 0 encosta na borda. Livros são passagens que dá
// para abrir a tiros.
const RIBS = [
  n => range(6 + n(3)).map(v => [0, v]),                                          // reta
  n => { const k = 5 + n(2), side = n(2) * 2 - 1; return [...range(k).map(v => [0, v]), ...range(2 + n(3)).map(i => [side * (i + 1), k - 1])]; }, // gancho
  n => { const k = 5 + n(2), w = 2 + n(2); return [...range(k).map(v => [0, v]), ...range(2 * w + 1).map(i => [i - w, k])]; }, // tê
  n => { const door = 1 + n(3); return range(7 + n(2)).map(v => [0, v, v === door || v === door + 1 ? BOOKS : WALL]); }, // porta de livros
  n => range(7 + n(2)).map(v => [0, v, v % 3 ? BOOKS : WALL]),                    // colunas com livros
  n => range(6 + n(2)).flatMap(v => [[0, v], [1, v, v % 2 ? BOOKS : WALL]]),      // parede com estante
];

// Seis pontos de partida no mesmo intervalo ao longo da borda. A altura pesa menos, porque o salão é mais largo do que alto.
const TALL = .55, STEPS = [-1, 0, 1].flatMap(y => [-1, 0, 1].map(x => [x, y])).filter(([x, y]) => x || y);
function rim(ix, iy) {
  const w = MX - 2 * ix, h = (MY - 2 * iy) * TALL, size = 2 * (w + h);
  // Anda s células pela borda, no sentido horário a partir do alto à esquerda. Devolve a célula e o lado.
  const at = s => {
    s = (s % size + size) % size;
    if (s < w) return [ix + s, iy, 0];
    if ((s -= w) < h) return [MX - ix, iy + s / TALL, 1];
    if ((s -= h) < w) return [MX - ix - s, MY - iy, 2];
    return [ix, MY - iy - (s - w) / TALL, 3];
  };
  return { w, size, at };
}

// Distância andando desde uma célula: 5 por passo reto e 7 na diagonal. Livros bloqueiam ou custam `books` a mais. Não corta quina.
const STEP = 5;
function walkFrom(grid, start, books = Infinity, ok = () => true) {
  const far = new Float64Array(grid.length).fill(Infinity), back = new Int16Array(grid.length).fill(-1), turns = [[start]];
  far[start] = 0;
  for (let d = 0; d < turns.length; d++) for (const i of turns[d] ?? []) {
    if (far[i] < d) continue;
    const c = i % COLS, r = (i - c) / COLS;
    for (const [x, y] of STEPS) {
      const a = c + x, b = r + y, j = idx(a, b);
      if (a < 0 || b < 0 || a > MX || b > MY || grid[j] === WALL || !ok(a, b) || (x && y && (grid[idx(a, r)] || grid[idx(c, b)]))) continue;
      const v = d + (x && y ? 7 : STEP) + (grid[j] === BOOKS ? books : 0);
      if (v < far[j]) { far[j] = v; back[j] = i; (turns[v] ??= []).push(j); }
    }
  }
  return { far, back };
}
const sees = (grid, [a, b], [c, d]) => {
  const n = Math.ceil(Math.hypot(a - c, b - d) * 4);
  for (let i = 1; i < n; i++) if (grid[idx(Math.round(a + (c - a) * i / n), Math.round(b + (d - b) * i / n))]) return false;
  return true;
};

// Quais células se alcançam a partir de uma, por onde `ok(valor, coluna, linha)` deixa passar.
function flood(grid, start, ok) {
  const seen = new Uint8Array(grid.length), queue = [start];
  seen[start] = 1;
  for (const i of queue) {
    const c = i % COLS;
    for (const j of [c ? i - 1 : -1, c < MX ? i + 1 : -1, i - COLS, i + COLS])
      if (j >= 0 && j < grid.length && !seen[j] && ok(grid[j], j % COLS, Math.floor(j / COLS))) { seen[j] = 1; queue.push(j); }
  }
  return seen;
}

function build(rng, simple) {
  const n = k => Math.floor(rng() * k), pick = a => a[n(a.length)];
  const sym = pick(Object.keys(SYMMETRY)), copies = SYMMETRY[sym], edge = rim(2 + n(2), 2 + n(2)), lane = edge.size / 6;
  // Mapas espelhados usam os dois encaixes que também se espelham; os outros, qualquer um.
  const from = sym === 'giro' || sym === 'livre' ? rng() * lane : edge.w / 2 + n(2) * lane / 2;
  const spawns = range(6).map(i => edge.at(from + i * lane).slice(0, 2).map(Math.round)), home = spawns.map(p => idx(...p));
  const grid = new Uint8Array(COLS * ROWS);
  for (const [c, r] of pick(CENTERS)) grid[idx(c, r)] = WALL;

  const place = (cells, off = 1) => {
    const gap = rng() < .3 ? 1 : 2, all = [];
    for (const [x, y, kind = WALL] of cells) for (const [c, r] of copies(x, y)) {
      if (c < off || r < off || c > MX - off || r > MY - off || Math.hypot(c - CC, r - CR) < 4.8) return 0;
      if (spawns.some(s => Math.hypot(s[0] - c, s[1] - r) < 3.3)) return 0;
      for (let y = Math.max(0, r - gap); y <= Math.min(MY, r + gap); y++)
        for (let x = Math.max(0, c - gap); x <= Math.min(MX, c + gap); x++) if (grid[idx(x, y)]) return 0;
      all.push([idx(c, r), kind]);
    }
    for (const [i, kind] of all) grid[i] = kind;
    return all.filter(([, kind]) => kind === WALL).length;
  };
  // Uma barreira entre cada par de vizinhos: a borda deixa de ser um atalho.
  const nearRim = (v, c, r) => !v && Math.min(c, r, MX - c, MY - r) < 5;
  const open = i => flood(grid, home[i], nearRim)[home[(i + 1) % 6]];
  let total = 0;
  for (let i = 0; i < 6; i++) for (let tries = 0; !simple && tries < 16 && open(i); tries++) {
    const [c, r, side] = edge.at(from + (i + .32 + rng() * .36) * lane), x = Math.round(c), y = Math.round(r), sx = c < CC ? 1 : -1, sy = r < CR ? 1 : -1;
    const corner = Math.min(x, MX - x) < 5 && Math.min(y, MY - y) < 5;
    total += place(corner ? range(4 + n(3)).flatMap(k => [[k, k], [k + 1, k]]).map(([u, v]) => [sx > 0 ? u : MX - u, sy > 0 ? v : MY - v])   // canto em diagonal
      : pick(RIBS)(n).map(([u, v, kind]) => (side % 2 ? [sx > 0 ? v : MX - v, y + u, kind] : [x + u, sy > 0 ? v : MY - v, kind])), 0);
  }
  const target = Math.max(total + 12, 58 + n(46));
  for (let tries = 0; !simple && tries < 260 && total < target; tries++) {
    let cells = pick(PIECES)(n);
    for (let k = n(4); k > 0; k--) cells = turn(cells);
    if (n(2)) cells = cells.map(([c, r]) => [-c, r]);
    const dc = n(COLS), dr = n(ROWS);
    total += place(cells.map(([c, r]) => [c + dc, r + dr]));
  }
  const inside = flood(grid, home[0], v => v !== WALL);
  if (total > 92 || !grid.every((v, i) => v === WALL || inside[i])) return null;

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

  // Entradas do centro: do lado de cada ponto de partida sai um caminho sem livros, com folga em alguns trechos.
  const core = middle(grid);
  let gates = 0;
  home.forEach(h => {
    const mine = (c, r) => MID[idx(c, r)] < 5 || Math.cos(WAY[idx(c, r)] - WAY[h]) > .8;
    let path = walkFrom(grid, h, 25, mine);
    if (path.far[core] < Infinity) gates++; else path = walkFrom(grid, h, 25);
    for (let i = core; i >= 0; i = path.back[i]) for (const j of [i, i - 1, i + 1, i - COLS, i + COLS]) if (grid[j] === BOOKS && (j === i || rng() < .4)) grid[j] = 0;
  });

  // Dois que se veem a distância de tiro ganham uma pilha de livros no meio do caminho.
  spawns.forEach((a, i) => spawns.forEach((b, j) => {
    if (j >= i || Math.hypot(a[0] - b[0], a[1] - b[1]) > 20 || !sees(grid, a, b)) return;
    const c = Math.round((a[0] + b[0]) / 2), r = Math.round((a[1] + b[1]) / 2), up = Math.abs(a[0] - b[0]) > Math.abs(a[1] - b[1]);
    for (const k of [-1, 0, 1]) { const at = up ? idx(c, r + k) : idx(c + k, r); if (!grid[at]) grid[at] = BOOKS; }
  }));

  // Quanto se anda de um ponto de partida a outro e até o centro, sem quebrar nada.
  const walks = home.map(h => walkFrom(grid, h).far), apart = walks.map(w => home.map(h => w[h] / STEP));
  const next = Math.min(...apart.flatMap((w, i) => w.filter((_, j) => i !== j)));
  const seen = spawns.some((a, i) => spawns.some((b, j) => j < i && Math.hypot(a[0] - b[0], a[1] - b[1]) < 20 && sees(grid, a, b)));
  const fair = !seen && !range(6).some(open) && gates >= 5 && next >= 17 && walks.every(w => w[core] / STEP < 27);
  return { grid, sym, style, spawns, apart, fair, score: next + gates * 2 - seen * 8 };
}

export function generateMap(rng = Math.random, lastTheme = null) {
  // Sorteia até cumprir as regras; se demorar, fica com o melhor que apareceu.
  let map = null;
  for (let i = 0; i < 60 && !map?.fair; i++) { const m = build(rng, false); if (m && (!map || m.fair || m.score > map.score)) map = m; }
  map ??= build(rng, true);
  const themes = Object.keys(THEMES).filter(t => t !== lastTheme);
  const px = ([c, r]) => ({ x: (c + .5) * CELL, y: (r + .5) * CELL });
  const core = middle(map.grid);
  return { grid: map.grid, sym: map.sym, style: map.style, theme: themes[Math.floor(rng() * themes.length)], core: px([core % COLS, Math.floor(core / COLS)]),
    spawns: map.spawns.map((p, i) => ({ ...px(p), i, far: map.apart[i] })) };
}
