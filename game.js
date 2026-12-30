import { W, H, CELL, COLS, ROWS, MAX_PLAYERS, HOUSES, PETS, ITEMS, EVENTS, BOLT } from './public/shared.js';
import { cell, collide, has, radius, walk, COOL } from './public/walk.js';
import { BOTS, clean, plain } from './public/avatar.js';
import { generateMap, BOOKS } from './map.js';

const CX = W / 2, CY = H / 2;
export const COUNT = 3;   // segundos de contagem antes de o duelo valer
const MOST = 6;     // quantos itens cabem no chão ao mesmo tempo
const LATE = .4;   // até quantos segundos um comando atrasado ainda vale desde a hora em que foi dado
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const num = v => (Number.isFinite(v) ? v : 0);
const r1 = v => Math.round(v * 10) / 10;
const pose = p => ({ x: p.x, y: p.y, vx: p.vx, vy: p.vy, kx: p.kx, ky: p.ky, dashAt: p.dashAt, dashUntil: p.dashUntil, dvx: p.dvx, dvy: p.dvy, press: { ...p.press } });

export class Game {
  constructor(rng = Math.random) {
    this.rng = rng;
    this.players = [];
    this.nextId = 1;
    this.phase = 'lobby';
    this.events = [];
    this.time = 0;
    this.result = null;
    this.theme = 'relogio';
    this.mode = 'solo';   // 'solo': cada um por si. 'times': times de teamSize magos.
    this.teamSize = 2;
    this.reset();
  }

  reset() {
    Object.assign(this, { bolts: [], runes: [], zones: [], waves: [], items: [], clock: 0, safe: 1.45,
      event: null, eventNext: 12, eventAngle: 0, spawnNext: 7, starNext: 0, voidNext: 0, bag: [] });
    this.grid = new Uint8Array(COLS * ROWS);
    this.crateHp = new Map();
  }

  emit(k, o = {}) { this.events.push({ k, ...o }); }
  pick(a) { return a[Math.floor(this.rng() * a.length)]; }
  shuffle(a) {
    a = [...a];
    for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(this.rng() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
    return a;
  }

  // ---------- sala ----------
  get humans() { return this.players.filter(p => !p.bot); }
  get host() { return this.humans.find(p => p.connected)?.id ?? null; }
  get fighters() { return this.players.filter(p => p.inMatch); }
  get alive() { return this.players.filter(p => p.inMatch && p.alive); }
  player(id) { return this.players.find(p => p.id === id); }

  // avatar: o texto que descreve o visual do mago (ver public/avatar.js). Quem não mandou o seu recebe um dos prontos.
  add(name, bot = false, avatar = null) {
    if (bot ? this.players.length >= MAX_PLAYERS || this.phase !== 'lobby' : this.humans.length >= MAX_PLAYERS) return null;
    const p = { id: this.nextId++, name, bot, connected: true, lostAt: 0, wins: 0, inMatch: false, alive: false,
      house: null, team: 0, input: { dx: 0, dy: 0, a: 0, f: false }, press: {}, kills: 0 };
    p.avatar = clean(avatar) ?? plain(p.id); this.players.push(p);
    this.trimBots();
    return p;
  }

  trimBots() {
    if (this.phase !== 'lobby') return;
    while (this.players.length > MAX_PLAYERS) {
      const i = this.players.findLastIndex(p => p.bot);
      if (i < 0) break;
      this.players.splice(i, 1);
    }
  }

  addBot() {
    const names = ['Turíbio', 'Nêmora', 'Basílio', 'Quitéria', 'Ofélio', 'Zuleide'];
    const free = names.filter(n => !this.players.some(p => p.name === n));
    return this.add(free[0] ?? 'Autômato', true, BOTS[free[0]]);
  }
  // O avatar só muda no salão: no duelo, os aparelhos dos outros já montaram o mago.
  setAvatar(p, avatar) { const a = clean(avatar); if (a && this.phase === 'lobby') p.avatar = a; }
  removeBot() {
    const i = this.players.findLastIndex(p => p.bot);
    if (i >= 0 && this.phase === 'lobby') this.players.splice(i, 1);
  }
  // Sai da sala, por escolha ou por ficar sem conexão. No meio do duelo, conta como eliminado sem dar
  // ponto a ninguém; se sobrar um mago só, ele vence no próximo passo da partida.
  remove(id) {
    const p = this.player(id);
    if (!p) return false;
    if (p.inMatch && p.alive && ['reveal', 'ready', 'play'].includes(this.phase)) {
      p.place = this.alive.length; p.alive = false; p.hp = 0; p.pet = null;
      this.emit('quit', { id: p.id, name: p.name, x: p.x, y: p.y });
    }
    this.players = this.players.filter(q => q !== p);
    if (!this.humans.length) { this.players = []; this.phase = 'lobby'; this.events = []; this.reset(); }
    return true;
  }

  // ---------- times ----------
  // Com times de 2 há três times possíveis; com times de 3, dois.
  get teamCount() { return MAX_PLAYERS / this.teamSize; }
  rival(a, b) { return !!a && !!b && a !== b && !(this.mode === 'times' && a.team && a.team === b.team); }
  members(t) { return this.players.filter(p => p.team === t); }

  setMode(mode, size) {
    if (this.phase !== 'lobby' || !['solo', 'times'].includes(mode)) return;
    this.mode = mode;
    if ([2, 3].includes(size)) this.teamSize = size;
    // Quem estava num time que deixou de existir, ou que passou do tamanho, volta para o sorteio.
    for (const p of this.players) if (p.team > this.teamCount) p.team = 0;
    for (let t = 1; t <= this.teamCount; t++) this.members(t).slice(this.teamSize).forEach(p => { p.team = 0; });
  }
  pickTeam(p, t) {
    if (this.phase !== 'lobby' || this.mode !== 'times' || !Number.isInteger(t) || t < 0 || t > this.teamCount) return;
    if (t && p.team !== t && this.members(t).length >= this.teamSize) return;
    p.team = t;
  }
  shuffleTeams() {
    if (this.phase !== 'lobby' || this.mode !== 'times') return;
    const k = Math.min(this.teamCount, Math.max(2, Math.ceil(this.players.length / this.teamSize)));
    this.shuffle(this.players).forEach((p, i) => { p.team = i % k + 1; });
  }
  // Onde cada mago jogaria se o duelo começasse agora. Quem não escolheu vai para o time com menos gente.
  teamPlan() {
    const size = this.teamSize, n = this.players.length, plan = new Map(), count = Array(this.teamCount + 1).fill(0);
    for (const p of this.players) if (p.team) { plan.set(p, p.team); count[p.team]++; }
    const used = new Set(plan.values()), want = Math.min(this.teamCount, Math.max(2, Math.ceil(n / size)));
    for (let t = 1; t <= this.teamCount && used.size < want; t++) used.add(t);
    for (const p of this.players) {
      if (plan.has(p)) continue;
      const t = [...used].filter(t => count[t] < size).sort((a, b) => count[a] - count[b] || a - b)[0];
      if (!t) return { why: 'Não há lugar nos times para todos.' };
      plan.set(p, t); count[t]++;
    }
    if (count.filter(Boolean).length < 2) return { why: 'Todos estão no mesmo time. Alguém precisa trocar de lado.' };
    return { plan };
  }
  // Por que o duelo ainda não pode começar. Vazio quando pode.
  get blocked() {
    if (this.players.length < 2) return 'Falta pelo menos mais um mago ou autômato para começar.';
    return this.mode === 'times' ? this.teamPlan().why ?? '' : '';
  }

  // ---------- partida ----------
  start() {
    if (this.phase !== 'lobby' || this.blocked) return false;
    if (this.mode === 'times') for (const [p, t] of this.teamPlan().plan) p.team = t;
    this.reset();
    this.buildMap();
    const houses = this.shuffle(Object.keys(HOUSES)), spawns = this.spread(this.shuffle(this.spawns));
    this.players.forEach((p, i) => {
      const { x, y } = spawns[i], house = houses[i], maxHp = house === 'raiz' ? 115 : 100;
      Object.assign(p, { house, x, y, vx: 0, vy: 0, kx: 0, ky: 0, a: Math.atan2(CY - y, CX - x), hp: maxHp, maxHp,
        alive: true, inMatch: true, shield: house === 'quartzo' ? 1 : 0, shieldAt: 20, fx: {}, pet: null, grand: true,
        fireAt: 0, shotA: 0, runeAt: 0, dashAt: 0, dashUntil: 0, dvx: 0, dvy: 0, dashed: -9, inv: 0, hurtAt: -9, pointerAt: 0, kills: 0, dealt: 0, place: 0,
        press: {}, tap: false, input: { dx: 0, dy: 0, a: 0, f: false }, heard: 0, past: [], end: null, ai: { next: 0, strafe: 1 } });
    });
    this.phase = 'reveal';
    this.phaseEnd = this.time + 6;
    this.result = null;
    return true;
  }

  // Cada um nasce o mais longe possível dos rivais: compara as combinações de lugares e, no empate, vale o sorteio.
  spread(spots) {
    let best = spots, top = -1;
    const seat = (taken, near) => {
      if (near <= top) return;
      const p = this.players[taken.length];
      if (!p) { best = taken; top = near; return; }
      for (const s of spots) if (!taken.includes(s))
        seat([...taken, s], Math.min(near, ...taken.map((t, i) => (this.rival(this.players[i], p) ? s.far?.[t.i] ?? 0 : Infinity))));
    };
    seat([], Infinity);
    return best;
  }

  buildMap() {
    const map = generateMap(this.rng, this.theme);
    this.grid = map.grid; this.theme = map.theme; this.spawns = map.spawns; this.core = map.core;
    // Cada pilha de livros sorteia 1 ou 2 de vida aqui no servidor, igual para toda a sala: cai com 1 ou 2 feitiços, nunca mais.
    this.grid.forEach((v, i) => { if (v === BOOKS) this.crateHp.set(i, this.rng() < .5 ? 1 : 2); });
  }

  cell(x, y) { return cell(this.grid, x, y); }
  freeSpot() {
    for (let n = 0; n < 200; n++) {
      const c = Math.floor(this.rng() * COLS), r = Math.floor(this.rng() * ROWS);
      const x = (c + .5) * CELL, y = (r + .5) * CELL;
      if (!this.grid[r * COLS + c] && this.outside({ x, y }) < this.safe - .12) return { x, y };
    }
    return { ...this.core };
  }
  outside(o) { return Math.hypot((o.x - CX) / CX, (o.y - CY) / CY); }

  collide(e, r) { return collide(this.grid, e, r); }

  has(p, k) { return has(p, k, this.clock); }
  give(p, k, s) { p.fx[k] = Math.max(p.fx[k] ?? 0, this.clock + s); }
  radius(p) { return radius(p, this.clock); }

  hurt(p, dmg, ownerId, raw = false) {
    if (!p.alive || this.phase !== 'play') return false;
    const o = this.player(ownerId);
    if (o && o !== p && !this.rival(o, p)) return false;   // colega de time não fere
    if (!raw) {
      if (p.inv > this.clock) return false;
      if (p.shield > 0) { p.shield--; p.inv = this.clock + .3; this.emit('shield', { x: p.x, y: p.y }); return false; }
      if (o?.pet?.type === 'dragao') dmg *= 1.4;
      if (o && this.has(o, 'giga')) dmg *= 1.25;
      if (o && this.has(o, 'veu')) dmg *= 1.3;
    }
    dmg = Math.round(dmg);
    if (o && o !== p) o.dealt += Math.min(dmg, p.hp);
    p.hp -= dmg; p.hurtAt = this.clock;
    this.emit('hit', { id: p.id, x: p.x, y: p.y, n: dmg });
    if (p.hp <= 0) this.kill(p, o);
    return true;
  }

  kill(p, by) {
    p.place = this.alive.length;
    p.alive = false; p.hp = 0; p.pet = null;
    if (by && by !== p) by.kills++;
    this.emit('ko', { id: p.id, x: p.x, y: p.y, by: by && by !== p ? by.id : 0 });
  }

  breakCrate(i, power = 1) {
    if (this.grid[i] !== 2) return;
    const hp = this.crateHp.get(i) - power;
    const x = (i % COLS + .5) * CELL, y = (Math.floor(i / COLS) + .5) * CELL;
    if (hp > 0) { this.crateHp.set(i, hp); this.emit('crack', { x, y }); return; }
    this.grid[i] = 0; this.crateHp.delete(i);
    this.emit('crate', { i, x, y });
    if (this.rng() < .21) this.drop(x, y);
  }

  // Com MOST itens no chão, não nasce mais nenhum, venha de onde vier: livros, sorteio, estrelas ou chá.
  drop(x, y, type) {
    if (this.items.length >= MOST) return;
    if (!type) {
      if (this.rng() < .32) type = this.pick(Object.keys(PETS));
      else type = this.pick(['cha', 'cha', 'cometa', 'espelho', 'vela', 'relogio', 'bolo', 'bolo', 'tinta', 'geleia']);
    }
    this.items.push({ id: this.nextId++, x, y, type, until: this.clock + 22 });
  }

  explode(x, y, r, dmg, owner, kind) {
    this.emit('boom', { x, y, r, kind });
    for (const p of this.alive) {
      if (Math.hypot(p.x - x, p.y - y) > r + this.radius(p) * .6) continue;
      const own = p.id === owner;
      if (own && kind !== 'runa') continue;
      if (this.hurt(p, own ? dmg / 2 : dmg, owner)) this.push(p, x, y, 260);
    }
    const reach = Math.ceil(r / CELL), c = Math.floor(x / CELL), w = Math.floor(y / CELL);
    for (let j = w - reach; j <= w + reach; j++) for (let i = c - reach; i <= c + reach; i++) {
      if (i < 0 || j < 0 || i >= COLS || j >= ROWS) continue;
      if (Math.hypot((i + .5) * CELL - x, (j + .5) * CELL - y) < r + 8) this.breakCrate(j * COLS + i, 2);
    }
  }
  push(p, x, y, f) {
    const d = Math.hypot(p.x - x, p.y - y) || 1;
    p.kx += (p.x - x) / d * f; p.ky += (p.y - y) / d * f;
  }

  bolt(p, a, o = {}) {
    const speed = (o.speed ?? BOLT.speed) * (p.house === 'eclipse' && !o.kind ? BOLT.fast : 1);
    // O empurrão de um feitiço comum continua o mesmo de quando ele voava a 560: ficar mais rápido não arremessa mais longe.
    this.bolts.push({ id: this.nextId++, owner: p.id, h: p.house, x: p.x + Math.cos(a) * 14, y: p.y + Math.sin(a) * 14,
      vx: Math.cos(a) * speed, vy: Math.sin(a) * speed, dmg: 8, until: this.clock + BOLT.life, bounce: 0, kind: '',
      push: o.kind ? .3 : .3 * 560 / BOLT.speed, ...o });
  }

  castGrand(p) {
    if (!p.grand) return;
    p.grand = false;
    const foes = this.alive.filter(q => this.rival(p, q));
    this.emit('grand', { id: p.id, h: p.house, x: p.x, y: p.y });
    const zone = (x, y, r, delay, dmg, kind) => this.zones.push({ id: this.nextId++, x: clamp(x, 0, W), y: clamp(y, 0, H), r,
      born: this.clock, at: this.clock + delay, dmg, owner: p.id, kind });
    const jitter = n => (this.rng() - .5) * n;
    if (p.house === 'brasa') {
      for (let i = 0; i < 15; i++) {
        const f = foes[i % Math.max(1, foes.length)] ?? p;
        zone(f.x + jitter(230), f.y + jitter(230), 72, .8 + i * .15, 26, 'cinza');
      }
    } else if (p.house === 'mare') {
      this.waves.push({ id: this.nextId++, x: p.x, y: p.y, r: 20, max: 430, owner: p.id, hit: [] });
    } else if (p.house === 'raiz') {
      for (const f of foes) if (dist(f, p) < 460) {
        this.hurt(f, 14, p.id);
        if (f.alive) { this.give(f, 'preso', 1.6); zone(f.x, f.y, 62, 1.3, 26, 'raiz'); }
      }
    } else if (p.house === 'vento') {
      for (let i = 0; i < 5; i++) this.bolt(p, p.a + i * Math.PI * .4, { kind: 'ciclone', speed: 215, dmg: 17, until: this.clock + 5.5 });
    } else if (p.house === 'eclipse') {
      this.give(p, 'veu', 6);
      for (const f of foes) this.give(f, 'escuro', 6);
    } else {
      this.give(p, 'cristal', 2); p.inv = this.clock + 2;
      for (let i = 0; i < 20; i++) this.bolt(p, i * Math.PI / 10, { kind: 'caco', speed: 430, dmg: 18, bounce: 4, until: this.clock + 3 });
    }
  }

  collect(p, it) {
    const t = it.type;
    this.emit('take', { id: p.id, type: t, x: p.x, y: p.y });
    if (PETS[t]) {
      p.pet = { type: t, until: this.clock + 20 };
      if (t === 'sapo') { p.maxHp = Math.min(p.maxHp + 30, 160); p.hp = Math.min(p.hp + 30, p.maxHp); }
      if (t === 'gralha') {
        const f = this.alive.filter(q => this.rival(p, q)).sort((a, b) => dist(a, p) - dist(b, p))[0];
        if (f) { this.give(f, 'confuso', 4); this.emit('hex', { id: f.id, x: f.x, y: f.y, by: p.id }); }
      }
      return;
    }
    if (t === 'cha') p.hp = Math.min(p.maxHp, p.hp + 35);
    if (t === 'cometa') this.give(p, 'veloz', 7);
    if (t === 'espelho') p.shield = Math.min(2, p.shield + 1);
    if (t === 'vela') this.give(p, 'triplo', 9);
    if (t === 'relogio') for (const f of this.alive) if (this.rival(p, f)) this.give(f, 'lento', 4);
    if (t === 'bolo') { delete p.fx.mini; delete p.fx.giga; this.give(p, this.rng() < .5 ? 'mini' : 'giga', 9); }
    if (t === 'tinta') this.give(p, 'tinta', 6);
    if (t === 'geleia') this.give(p, 'lento', 4);
  }

  tick(dt) {
    this.time += dt;
    for (const p of this.humans) if (!p.connected && this.time - p.lostAt > (this.phase === 'lobby' ? 4 : 15)) this.remove(p.id);
    if (this.phase === 'reveal' && this.time >= this.phaseEnd) { this.phase = 'ready'; this.phaseEnd += COUNT; }
    if (this.phase === 'ready') {
      // O relógio da partida corre de -3 até zero. Ninguém anda nem ataca antes disso.
      this.clock = this.time - this.phaseEnd;
      if (this.clock >= 0) { this.phase = 'play'; this.emit('go'); }
    } else if (this.phase === 'over' && this.time >= this.phaseEnd) {
      this.phase = 'lobby';
      for (const p of this.players) p.inMatch = false;
      this.trimBots();
    } else if (this.phase === 'play') this.step(dt);
  }

  step(dt) {
    this.clock += dt;
    const now = this.clock;
    for (const p of this.alive) { if (p.bot) this.think(p); }
    for (const p of this.alive) this.stepPlayer(p, dt);
    this.stepBolts(dt);
    this.runes = this.runes.filter(r => {
      if (r.at > now) return true;
      this.explode(r.x, r.y, r.r, 34, r.owner, 'runa');
      return false;
    });
    const due = this.zones.filter(z => z.at <= now);
    this.zones = this.zones.filter(z => z.at > now);
    for (const z of due) {
      this.explode(z.x, z.y, z.r, z.dmg, z.owner, z.kind);
      if (z.kind === 'estrela' && !this.cell(z.x, z.y) && this.rng() < .25) this.drop(z.x, z.y);
    }
    for (const w of this.waves) {
      w.r += 400 * dt;
      for (const p of this.alive) if (p.id !== w.owner && !w.hit.includes(p.id) && Math.abs(dist(p, w) - w.r) < 24) {
        w.hit.push(p.id);
        if (this.hurt(p, 34, w.owner)) this.push(p, w.x, w.y, 620);
      }
    }
    this.waves = this.waves.filter(w => w.r < w.max);
    this.items = this.items.filter(i => i.until > now);
    if (now > this.spawnNext) { this.spawnNext = now + 12; const s = this.freeSpot(); this.drop(s.x, s.y); }
    this.stepEvent(dt);
    if (now > 90) this.safe = now < 150 ? 1.45 - (now - 90) / 60 * 1.05 : Math.max(0, .4 - (now - 165) / 40 * .4 * (now > 165));
    if (now > this.voidNext) {
      this.voidNext = now + .5;
      for (const p of this.alive) if (this.outside(p) > this.safe) this.hurt(p, 6, 0, true);
    }
    const left = this.alive, team = this.mode === 'times' ? left[0]?.team ?? 0 : 0;
    // A partida acaba quando sobra um mago, ou só magos do mesmo time. Todo o time vencedor ganha a vitória.
    if (left.length <= 1 || (team && left.every(p => p.team === team))) {
      const win = left[0], winners = team ? this.fighters.filter(p => p.team === team) : win ? [win] : [];
      for (const p of left) p.place = 1;
      for (const p of winners) p.wins++;
      this.phase = 'over'; this.phaseEnd = this.time + 10;
      const first = p => (winners.includes(p) ? 0 : 1);
      this.result = { winner: win?.id ?? 0, team, winners: winners.map(p => p.id), rows: this.fighters.sort((a, b) => first(a) - first(b) || a.place - b.place)
        .map(p => ({ id: p.id, name: p.name, avatar: p.avatar, house: p.house, team: team ? p.team : 0, kills: p.kills, dealt: Math.round(p.dealt) })) };
      this.emit('over');
    }
  }

  stepPlayer(p, dt) {
    const now = this.clock, i = p.input, pressed = k => now - (p.press[k] ?? -9) < .18;
    const slug = this.alive.some(q => this.rival(p, q) && q.pet?.type === 'lesma' && dist(p, q) < 170);
    this.move(p, now, dt, { grid: this.grid, ice: this.event?.type === 'gelo' && this.event.on, slug });

    // tap: um toque rápido vale mesmo que o comando de soltar chegue junto com ele.
    // shot: tiro único (soltar a mira no celular, ou um toque rápido), na direção escolhida. Fica guardado enquanto o
    // feitiço recarrega, para não se perder se a pessoa soltar um instante antes da hora.
    const shot = now - (p.press.shot ?? -9) < COOL + .05, fire = i.f || p.tap || shot; p.tap = false;
    if (fire && now >= p.fireAt) {
      p.fireAt = now + COOL;
      if (shot) { p.a = p.shotA; p.press.shot = -9; }
      for (const o of this.has(p, 'triplo') ? [-.2, 0, .2] : [0]) this.bolt(p, p.a + o);
      this.emit('fire', { id: p.id, x: p.x, y: p.y });
    }
    if (pressed('rune') && now >= p.runeAt) {
      p.runeAt = now + 2.2; p.press.rune = -9;
      this.runes.push({ id: this.nextId++, x: p.x, y: p.y, r: p.house === 'brasa' ? 119 : 95, owner: p.id, h: p.house, born: now, at: now + 1.5 });
      this.emit('rune', { x: p.x, y: p.y });
    }
    if (pressed('grand')) { p.press.grand = -9; this.castGrand(p); }

    if (p.pet) {
      if (p.pet.type === 'coruja') p.hp = Math.min(p.maxHp, p.hp + 3 * dt);
      if (p.pet.until < now) p.pet = null;
    }
    if (p.house === 'mare' && now - p.hurtAt > 4) p.hp = Math.min(p.maxHp, p.hp + 2 * dt);
    if (p.house === 'quartzo' && now > p.shieldAt) { p.shieldAt = now + 20; p.shield = Math.max(1, p.shield); }
    for (const it of this.items) if (it.until && Math.hypot(it.x - p.x, it.y - p.y) < 30) { it.until = 0; this.collect(p, it); }
  }

  // Um passo, que fica na memória. push é o que mudou o mago desde o passo anterior: empurrões e trocas de lugar.
  move(p, now, dt, at) {
    if (!p.bot) {
      const s = pose(p), e = p.end ?? s; p.past.push({ now, dt, at, s, push: { x: s.x - e.x, y: s.y - e.y, kx: s.kx - e.kx, ky: s.ky - e.ky } });
      while (p.past[0].now < now - LATE) p.past.shift();
    }
    this.stride(p, now, dt, at); if (!p.bot) p.end = pose(p);
  }
  stride(p, now, dt, at) { walk(p, p.input, now, dt, at, () => { if (Math.abs(now - p.dashed) > .5) this.emit('dash', { id: p.id, x: p.x, y: p.y }); p.dashed = now; }); }
  // O Wi-Fi atrasou um comando: ele vale desde a hora em que a pessoa o deu, no instante c. O servidor refaz com ele os últimos
  // passos do mago, e ninguém é puxado de volta quando a rede engasga.
  redo(p, c, dash) {
    const swap = p.past.findLastIndex(s => Math.hypot(s.push.x, s.push.y) > 60); let i = p.past.findIndex(s => s.now - s.dt / 2 > c);
    if (i < 0) return;
    i = Math.max(i, swap); Object.assign(p, p.past[i].s, { press: { ...p.press, dash: dash ? p.past[i].now : p.past[i].s.press.dash } });
    for (let j = i; j < p.past.length; j++) {
      const s = p.past[j]; if (j > i) for (const k in s.push) p[k] += s.push[k];
      s.s = pose(p); this.stride(p, s.now, s.dt, s.at);
    }
    p.end = pose(p);
  }

  stepBolts(dt) {
    const now = this.clock;
    for (const b of this.bolts) {
      if (b.kind === 'ciclone') {
        const o = this.player(b.owner), f = this.alive.filter(q => q.id !== b.owner && (!o || this.rival(o, q)) && !this.has(q, 'veu')).sort((p, q) => dist(p, b) - dist(q, b))[0];
        if (f) {
          const d = dist(f, b) || 1, k = 1 - Math.exp(-dt * 2.4);
          b.vx += ((f.x - b.x) / d * 215 - b.vx) * k; b.vy += ((f.y - b.y) / d * 215 - b.vy) * k;
        }
        b.x += b.vx * dt; b.y += b.vy * dt;
      } else {
        for (const ax of ['x', 'y']) {
          b[ax] += b['v' + ax] * dt;
          if (!this.cell(b.x, b.y)) continue;
          if (b.x >= 0 && b.y >= 0 && b.x < W && b.y < H) this.breakCrate(Math.floor(b.y / CELL) * COLS + Math.floor(b.x / CELL));
          b[ax] -= b['v' + ax] * dt; b['v' + ax] *= -1;
          if (b.bounce-- <= 0) { b.until = 0; this.emit('puff', { x: b.x, y: b.y, h: b.h }); break; }
        }
      }
      if (b.until <= now) continue;
      const from = this.player(b.owner);
      for (const p of this.alive) {
        if (p.id === b.owner || (from && !this.rival(from, p)) || Math.hypot(p.x - b.x, p.y - b.y) > this.radius(p) + (b.kind === 'ciclone' ? 18 : 8)) continue;
        if (p.inv > now) continue;
        if (p.shield > 0 && b.kind !== 'ciclone') {
          p.shield--; p.inv = now + .25; b.owner = p.id; b.h = p.house; b.vx *= -1; b.vy *= -1; b.until = now + 1.2;
          this.emit('shield', { x: p.x, y: p.y });
        } else {
          if (this.hurt(p, b.dmg, b.owner)) { p.kx += b.vx * b.push; p.ky += b.vy * b.push; }
          b.until = 0;
        }
        break;
      }
    }
    this.bolts = this.bolts.filter(b => b.until > now);
  }

  stepEvent(dt) {
    const now = this.clock;
    if (!this.event && now > this.eventNext - 3) {
      if (!this.bag.length) this.bag = this.shuffle(Object.keys(EVENTS));
      this.event = { type: this.bag.pop(), at: this.eventNext, on: false };
      this.emit('warn', { type: this.event.type });
    }
    const e = this.event;
    if (!e) return;
    if (!e.on && now >= e.at) {
      e.on = true; e.end = now + EVENTS[e.type].dur; this.starNext = 0; this.eventAngle = this.rng() * 6.28;
      if (e.type === 'troca') {
        const a = this.alive, spots = a.map(p => ({ x: p.x, y: p.y }));
        const s = 1 + Math.floor(this.rng() * Math.max(1, a.length - 1));
        a.forEach((p, i) => { Object.assign(p, spots[(i + s) % a.length], { vx: 0, vy: 0, kx: 0, ky: 0, inv: Math.max(p.inv, now + .8) }); this.collide(p, this.radius(p)); });
        this.emit('swap');
      }
      // Sempre há três chás: se faltar lugar, os itens mais antigos saem.
      if (e.type === 'cha') { this.items.splice(0, this.items.length + 3 - MOST); for (let i = 0; i < 3; i++) { const s = this.freeSpot(); this.drop(s.x, s.y, 'cha'); } }
    }
    if (!e.on) return;
    if (e.type === 'ponteiro') {
      this.eventAngle += dt * .85;
      const c = Math.cos(this.eventAngle), s = Math.sin(this.eventAngle);
      for (const p of this.alive) {
        const along = (p.x - CX) * c + (p.y - CY) * s, off = Math.abs(-(p.x - CX) * s + (p.y - CY) * c);
        if (along > 0 && along < 620 && off < 12 + this.radius(p) && now > p.pointerAt) {
          p.pointerAt = now + .9;
          if (this.hurt(p, 16, 0)) { p.kx += -s * 380; p.ky += c * 380; }
        }
      }
    }
    if (e.type === 'estrelas' && now > this.starNext) {
      this.starNext = now + .32;
      const s = this.freeSpot();
      this.zones.push({ id: this.nextId++, ...s, r: 60, born: now, at: now + 1.25, dmg: 20, owner: 0, kind: 'estrela' });
    }
    if (now >= e.end) { this.event = null; this.eventNext = now + 11; }
  }

  // ---------- autômatos ----------
  clear(a, b) {
    const d = dist(a, b), n = Math.ceil(d / 12);
    for (let i = 1; i < n; i++) if (this.cell(a.x + (b.x - a.x) * i / n, a.y + (b.y - a.y) * i / n)) return false;
    return true;
  }
  route(p, goal) {
    const idx = o => clamp(Math.floor(o.y / CELL), 0, ROWS - 1) * COLS + clamp(Math.floor(o.x / CELL), 0, COLS - 1);
    const from = idx(p), to = idx(goal), cost = new Float32Array(COLS * ROWS).fill(1e9), queue = [to];
    cost[to] = 0;
    for (let q = 0; q < queue.length && q < 9000; q++) {
      const i = queue[q], c = i % COLS;
      for (const j of [c ? i - 1 : -1, c < COLS - 1 ? i + 1 : -1, i - COLS, i + COLS]) {
        if (j < 0 || j >= cost.length || this.grid[j] === 1) continue;
        const v = cost[i] + (this.grid[i] === 2 ? 5 : 1);
        if (v < cost[j]) { cost[j] = v; queue.push(j); }
      }
    }
    let best = from;
    const c = from % COLS;
    for (const j of [c ? from - 1 : -1, c < COLS - 1 ? from + 1 : -1, from - COLS, from + COLS])
      if (j >= 0 && j < cost.length && cost[j] < cost[best]) best = j;
    return { x: (best % COLS + .5) * CELL, y: (Math.floor(best / COLS) + .5) * CELL, crate: this.grid[best] === 2 };
  }
  think(p) {
    const now = this.clock, ai = p.ai, inp = p.input;
    if (now < ai.next) return;
    ai.next = now + .09;
    const foes = this.alive.filter(q => this.rival(p, q) && !this.has(q, 'veu')).sort((a, b) => dist(a, p) - dist(b, p));
    const foe = foes[0], d = foe ? dist(p, foe) : 1e9, sees = foe && this.clear(p, foe);
    if (this.rng() < .03) ai.strafe *= -1;
    let gx = 0, gy = 0, crate = null;
    const go = (x, y) => { const l = Math.hypot(x, y) || 1; gx = x / l; gy = y / l; };
    const loot = this.items.filter(i => i.until && ITEMS[i.type]?.good !== false && dist(i, p) < 330 && this.outside(i) < this.safe - .05)
      .sort((a, b) => dist(a, p) - dist(b, p))[0];
    const danger = [...this.runes, ...this.zones.filter(z => z.owner !== p.id)].find(z => dist(z, p) < z.r + 26);
    const goal = this.outside(p) > this.safe - .1 ? this.core : loot ?? foe;
    if (danger) {
      go(p.x - danger.x + ai.strafe * .1, p.y - danger.y + .1);
      if (danger.at - now < .35 && this.rng() < .3) p.press.dash = now;
    } else if (goal === foe && sees && d < 270) {
      go(-(foe.y - p.y) * ai.strafe - (foe.x - p.x) * (d < 150 ? .7 : 0), (foe.x - p.x) * ai.strafe - (foe.y - p.y) * (d < 150 ? .7 : 0));
    } else if (goal) {
      const here = Math.floor(p.y / CELL) * COLS + Math.floor(p.x / CELL);
      // Recalcula a rota ao mudar de célula ou a cada 0,4 s.
      if (here !== ai.here || now > ai.routeAt) { ai.route = this.route(p, goal); ai.here = here; ai.routeAt = now + .4; }
      const n = ai.route;
      const near = dist(p, goal) < 45;
      go((near ? goal.x : n.x) - p.x, (near ? goal.y : n.y) - p.y);
      if (n.crate) crate = n;
    }
    inp.dx = gx; inp.dy = gy;
    if (sees && d < 480) {
      const lead = d / BOLT.speed;
      inp.a = Math.atan2(foe.y + foe.vy * lead - p.y, foe.x + foe.vx * lead - p.x) + (this.rng() - .5) * .6;
      inp.f = this.rng() < .4;
      if (d < 120 && this.rng() < .12) p.press.rune = now;
      if (p.grand && now > 20 && d < 330 && this.rng() < (p.hp < 50 ? .05 : .008)) p.press.grand = now;
    } else if (crate) { inp.a = Math.atan2(crate.y - p.y, crate.x - p.x); inp.f = true; }
    else { inp.f = false; if (gx || gy) inp.a = Math.atan2(gy, gx); }
  }

  // ---------- rede ----------
  setInput(p, m) {
    const was = p.input;
    p.input = { dx: clamp(num(m.dx), -1, 1), dy: clamp(num(m.dy), -1, 1), a: num(m.a) % (Math.PI * 2), f: m.f === true, n: num(m.n) };
    p.tap ||= p.input.f && this.phase === 'play'; p.heard = this.time; if (m.k) this.pressKey(p, m.k, p.input.a);
    // c: quando a pessoa deu o comando, no relógio da partida. Só refaz se ele mudou o andar.
    const dash = m.k === 'dash', turned = was.dx !== p.input.dx || was.dy !== p.input.dy;
    if (this.phase === 'play' && p.alive && m.c < this.clock && (dash || turned)) this.redo(p, Math.max(m.c, this.clock - LATE), dash);
  }
  // a: direção do tiro único ('shot'), em radianos.
  pressKey(p, k, a) {
    if (!['rune', 'dash', 'grand', 'shot'].includes(k) || this.phase !== 'play' || !p.alive) return;
    if (k === 'shot') { if (!Number.isFinite(a)) return; p.shotA = a % (Math.PI * 2); }
    p.press[k] = this.clock;
  }

  roomState() {
    return { t: 'room', phase: this.phase, host: this.host, result: this.phase === 'over' ? this.result : null,
      mode: this.mode, size: this.teamSize, blocked: this.phase === 'lobby' ? this.blocked : '',
      players: this.players.map(p => ({ id: p.id, name: p.name, avatar: p.avatar, bot: p.bot, on: p.connected, wins: p.wins, inMatch: p.inMatch, house: p.inMatch ? p.house : null, team: this.mode === 'times' ? p.team : 0 })) };
  }
  // Só para o dono do mago: o último comando recebido, há quantos ms ele vale, e o que o navegador precisa para
  // continuar o movimento daí em diante, sem esperar o próximo aviso.
  selfState(p) {
    const now = this.clock, r2 = v => Math.round(v * 100) / 100, wait = v => Math.max(-1, Math.round((v - now) * 1000) / 1000);
    return [p.input.n ?? 0, Math.round((this.time - p.heard) * 1000), r2(p.x), r2(p.y), r2(p.vx), r2(p.vy), r2(p.kx), r2(p.ky),
      wait(p.dashAt), wait(p.dashUntil), r2(p.dvx ?? 0), r2(p.dvy ?? 0), wait(p.press.dash ?? -9), wait(p.fireAt), p.slow ? 1 : 0];
  }
  mapState() { return { t: 'map', theme: this.theme, grid: Array.from(this.grid).join('') }; }
  snapshot() {
    const now = this.clock, left = v => Math.max(0, r1(v - now));
    const s = { t: 's', c: Math.round(now * 1000) / 1000, safe: Math.round(this.safe * 1000) / 1000,
      p: this.fighters.map(p => {
        const fx = {};
        for (const k in p.fx) if (p.fx[k] > now) fx[k] = left(p.fx[k]);
        if (p.slow) fx.lento ??= .1;
        return { id: p.id, h: p.house, tm: this.mode === 'times' ? p.team : 0, x: r1(p.x), y: r1(p.y), a: Math.round(p.a * 100) / 100, hp: Math.ceil(p.hp), m: p.maxHp, al: p.alive,
          sh: p.shield, fx, pet: p.pet?.type ?? null, pl: p.pet ? left(p.pet.until) : 0, g: p.grand, cr: left(p.runeAt), cd: left(p.dashAt), k: p.kills, inv: p.inv > now };
      }),
      b: this.bolts.map(b => [b.id, r1(b.x), r1(b.y), b.h, b.kind, r1(Math.atan2(b.vy, b.vx))]),
      r: this.runes.map(r => [r.id, r1(r.x), r1(r.y), r.r, r.h, r1(1 - (r.at - now) / 1.5)]),
      z: this.zones.map(z => [z.id, r1(z.x), r1(z.y), z.r, z.kind, Math.round((1 - (z.at - now) / (z.at - z.born)) * 100) / 100]),
      w: this.waves.map(w => [w.id, r1(w.x), r1(w.y), r1(w.r)]),
      i: this.items.map(i => [i.id, i.x, i.y, i.type, left(i.until)]),
      e: this.event && { type: this.event.type, on: this.event.on, left: left(this.event.on ? this.event.end : this.event.at), a: Math.round(this.eventAngle * 1000) / 1000 },
      ev: this.events };
    this.events = [];
    return s;
  }
}
