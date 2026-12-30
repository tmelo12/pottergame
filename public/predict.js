// O navegador adianta o próprio mago: ele anda na hora em que a pessoa manda, sem esperar a volta da rede.
// Cada comando fica guardado com a hora do envio. A resposta do servidor traz a posição confirmada e o último comando que
// ele já tinha ouvido. Dali em diante, o navegador refaz o que falta com as mesmas contas e chega ao presente.
// Diferenças pequenas somem aos poucos, sem tranco.
import { cell, walk, COOL } from './walk.js';
import { BOLT } from './shared.js';

const FAR = 500;    // sem notícia há mais ms do que isto, o mago para em vez de inventar caminho
const JUMP = 120;   // acima desta distância é troca de lugar, não erro de previsão
const LATE = 380;   // até quantos ms de atraso o servidor ainda conta um comando desde a hora em que ele foi dado
const IDLE = { n: 0, dx: 0, dy: 0, a: 0, f: false };

export class Ahead {
  // onDash(mago) e onShot(mago, instante) avisam na hora do impulso e do feitiço, uma vez cada.
  constructor(onDash = () => {}, onShot = () => {}) { Object.assign(this, { onDash, onShot }); this.clear(); }
  // at e c: até onde a previsão chegou, na hora do aparelho (ms) e no relógio da partida (s). base: de onde ela partiu.
  // lag: diferença entre os dois relógios, já com a viagem do comando até o servidor.
  clear() {
    Object.assign(this, { log: [], me: null, env: null, at: 0, c: 0, base: 0, heard: 0, last: 0, fixed: 0, lag: null,
      ex: 0, ey: 0, shown: 0, dashed: -9, shot: -9 });
  }
  sent(input, at) { this.log.push({ ...input, at }); if (this.log.length > 200) this.log.shift(); }

  // Chegou uma resposta do servidor.
  fix(S, id, grid, now) {
    const q = S.p.find(p => p.id === id), { log } = this;
    if (!q?.al || !S.me) { this.me = null; return; }
    if (this.me) this.run(now);
    const old = this.me && { x: this.me.x + this.ex, y: this.me.y + this.ey };
    const [n, age, x, y, vx, vy, kx, ky, dashAt, dashUntil, dvx, dvy, dash, fireAt, slow] = S.me, c = S.c, fx = {};
    for (const k in q.fx) fx[k] = c + q.fx[k];
    while (log.length > 1 && log[1].n <= n) log.shift();
    // O servidor ouviu o comando n há age ms. Cada comando novo mede a viagem, e o acerto segue as viagens mais rápidas, em
    // passos pequenos, para a oscilação do Wi-Fi não sacudir o mago nem os feitiços. Na contagem, com tudo parado, pode correr.
    if (log[0]?.n === n && n !== this.last) {
      const seen = log[0].at + age - c * 1000, off = seen - this.lag; this.last = n;
      this.lag = this.lag === null || Math.abs(off) > 400 ? seen : this.lag + (c < -.1 ? off * .25 : Math.max(-.25, Math.min(1, off * .08)));
    }
    const base = this.lag === null ? now : Math.min(now, c * 1000 + this.lag);
    // Mudou de rumo, e o comando ainda não chegou lá. Quando chegar, vai valer desde a hora em que foi dado. Se isso ainda
    // vai mexer mais de 5 na posição desta resposta, ela não serve: segue a previsão, por meio segundo no máximo.
    const told = log[0]?.n <= n ? log[0] : IDLE, astray = g => (g.k === 'dash' ? 640 : 205 * Math.hypot(g.dx - told.dx, g.dy - told.dy)) * (base - g.at) / 1000;
    if (this.me && now - this.fixed < 500 && log.some(g => g.n > n && g.at > base - LATE && astray(g) > 5)) { this.me.fx = fx; this.base = base; return; }
    this.fixed = now;
    this.me = { house: q.h, a: q.a, fx, pet: q.pet && { type: q.pet }, inv: 0, x, y, vx, vy, kx, ky, dvx, dvy,
      dashAt: c + dashAt, dashUntil: c + dashUntil, fireAt: c + fireAt, press: { dash: c + dash } };
    this.env = { grid, ice: S.e?.type === 'gelo' && S.e.on, slug: !!slow };
    this.c = c; this.heard = n; this.at = this.base = base;
    this.run(now);
    this.ex = old ? old.x - this.me.x : 0; this.ey = old ? old.y - this.me.y : 0;
    if (Math.hypot(this.ex, this.ey) > JUMP) this.ex = this.ey = 0;
  }

  run(to) {
    const { log, me, env } = this; to = Math.min(to, this.base + FAR);
    let i = log.findIndex(g => g.n >= this.heard); if (i < 0) i = log.length - 1;
    while (to - this.at > .01) {
      while (i + 1 < log.length && log[i + 1].at <= this.at + .01) {
        const g = log[++i]; if (g.n <= this.heard) continue;
        this.heard = g.n; if (g.k === 'dash' && this.c >= 0) me.press.dash = this.c;
        if (g.k === 'shot' && this.c >= 0) { me.press.shot = this.c; me.shotA = g.a; }
      }
      const input = log[i] ?? IDLE, ms = Math.min(1000 / 60, to - this.at, (log[i + 1]?.at ?? Infinity) - this.at);
      this.at += ms; this.c += ms / 1000;
      if (this.c < 0) continue;   // contagem: ninguém anda ainda
      walk(me, input, this.c, ms / 1000, env, () => { if (this.c - this.dashed > .5) { this.dashed = this.c; this.onDash(me); } });
      // shot: tiro único na direção escolhida, guardado durante a recarga, como no servidor.
      const shot = this.c - (me.press.shot ?? -9) < COOL + .05;
      if ((input.f || shot) && this.c >= me.fireAt) {
        me.fireAt = this.c + COOL; if (shot) { me.a = me.shotA; me.press.shot = -9; }
        if (this.c - this.shot > COOL / 2) { this.shot = this.c; this.onShot(me, this.c); }
      }
    }
  }

  // Onde desenhar o mago agora.
  spot(now) {
    if (!this.me) return null;
    this.run(now); const k = Math.exp((this.shown - now) / 90); this.shown = now; this.ex *= k; this.ey *= k;
    return { x: this.me.x + this.ex, y: this.me.y + this.ey, inv: this.me.inv > this.c };
  }
}

const SPEED = { '': BOLT.speed, caco: 430, ciclone: 215 }, turn = a => Math.abs(Math.atan2(Math.sin(a), Math.cos(a)));
// Onde um feitiço está dt segundos depois da última notícia. old é ele mesmo na mensagem anterior, gap segundos antes.
// Encostou numa parede ou num mago, para ali: o que acontece, quem diz é o servidor. O terceiro valor diz se parou.
export function fly([, x, y, h, kind, a], old, gap, dt, grid, mages) {
  const v = SPEED[kind] * (h === 'eclipse' && !kind ? BOLT.fast : 1), from = mages.find(p => p.h === h); let vx = Math.cos(a) * v, vy = Math.sin(a) * v;
  // Duas posições seguidas dão a velocidade com mais precisão do que o ângulo arredondado. Depois de um ricochete, não.
  if (old && gap > 0) { const ux = (x - old[1]) / gap, uy = (y - old[2]) / gap; if (kind === 'ciclone' || (turn(Math.atan2(uy, ux) - a) < .2 && Math.hypot(ux, uy) < 900)) { vx = ux; vy = uy; } }
  if (kind === 'ciclone' || dt <= 0) return [x + vx * dt, y + vy * dt, false];
  for (let left = dt; left > 0; left -= .015) {
    const s = Math.min(left, .015); let nx = x + vx * s, ny = y + vy * s;
    if (cell(grid, nx, ny)) {
      if (!kind) return [x, y, true];
      if (cell(grid, nx, y)) { vx *= -1; nx = x; }
      if (cell(grid, nx, ny)) { vy *= -1; ny = y; }
    }
    x = nx; y = ny;
    // Nos times, o feitiço atravessa os colegas de quem lançou.
    if (mages.some(p => p.al && p.h !== h && !(p.tm && p.tm === from?.tm) && !p.inv && !p.fx.veu && Math.hypot(p.x - x, p.y - y) < 23)) return [x, y, true];
  }
  return [x, y, false];
}

// Os feitiços na tela: os que o servidor contou, adiantados até o presente, e os que a pessoa acabou de lançar.
export class Spells {
  constructor() { this.clear(); }
  clear() { this.ghosts = []; this.fresh = new Map(); }
  // O seu feitiço aparece na hora. Quando o servidor o confirma, o verdadeiro continua do mesmo ponto.
  cast({ x, y, a, house, fx }, c) {
    for (const o of fx.triplo > c ? [-.2, 0, .2] : [0]) this.ghosts.push({ b: [-1, x + Math.cos(a + o) * 14, y + Math.sin(a + o) * 14, house, '', a + o], c, gone: false });
  }
  // S e old: as duas últimas mensagens. c: o presente. mages: os magos como aparecem na tela. house: a casa da pessoa.
  list(S, old, c, now, grid, mages, house) {
    const dt = Math.min(.4, c - S.c), was = new Map(old?.b.map(b => [b[0], b])), out = [], keep = new Map();
    this.ghosts = this.ghosts.filter(g => c - g.c < .6);
    for (const g of this.ghosts) { const [x, y, stuck] = fly(g.b, null, 0, c - g.c, grid, mages); g.x = x; g.y = y; if (stuck) g.gone = true; }
    for (const b of S.b) {
      const [id, , , h, kind, a] = b, [x, y, stuck] = fly(b, was.get(id), S.c - (old?.c ?? 0), dt, grid, mages); let f = this.fresh.get(id);
      if (!f) {
        // Feitiço novo: sai da varinha de quem lançou, como a pessoa vê, e alcança a posição certa em um instante.
        const i = h === house && !kind ? this.ghosts.findLastIndex(g => turn(g.b[5] - a) < .12) : -1, g = i < 0 ? null : this.ghosts.splice(i, 1)[0], m = mages.find(p => p.h === h);
        const from = g ? !g.gone && g : m && { x: m.x + Math.cos(a) * 14, y: m.y + Math.sin(a) * 14 };
        f = from && Math.hypot(from.x - x, from.y - y) < 170 ? { dx: from.x - x, dy: from.y - y, now } : { dx: 0, dy: 0, now };
      }
      // Encostou: some, e o servidor diz no que deu. Se passou raspando, volta a aparecer do outro lado.
      keep.set(id, f); if (stuck && now - f.now > 90) continue;
      const k = Math.exp((f.now - now) / 70); out.push([id, x + f.dx * k, y + f.dy * k, h, kind, a]);
    }
    this.fresh = keep;
    for (const g of this.ghosts) if (!g.gone) out.push([-1, g.x, g.y, ...g.b.slice(3)]);
    return out;
  }
}
