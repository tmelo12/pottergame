import { W, H, CELL, COLS, ROWS, MAX_PLAYERS, HOUSES, PETS, ITEMS, EVENTS, THEMES } from './shared.js';
import * as art from './art.js';
import * as som from './audio.js';
const { play, unlock } = som;

const $ = s => document.querySelector(s), body = document.body, root = document.documentElement;
const cv = $('#game'), c = cv.getContext('2d'), calm = matchMedia('(prefers-reduced-motion:reduce)').matches;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), SKY = 56;   // SKY: folga acima do salão para nomes e chapéus
let ws, me = 0, token = sessionStorage.token, myName = '', room = null, snaps = [], urls = [];
let grid = new Uint8Array(COLS * ROWS), masks = new Uint8Array(COLS * ROWS), theme = '', floor;
let parts = [], texts = [], shake = 0, full = false, retry = 0, seed = 0, heard = { heart: 0 }, lobbyAt = 0, beats = [], touch = matchMedia('(pointer:coarse)').matches, hudTop = 0;
const walk = new Map(), flash = new Map(), trail = new Map();
const svg = (h, cls = '') => `<svg viewBox="0 0 24 24" class="${cls}" aria-hidden="true"><path d="${HOUSES[h].icon}" fill="${HOUSES[h].color}"/></svg>`;
const el = (tag, text) => { const e = document.createElement(tag); if (text != null) e.textContent = text; return e; };
const playing = () => room?.phase === 'play';
const buzz = ms => { if (touch && !calm) navigator.vibrate?.(ms); };

function setTheme(id) { if (id !== theme) { theme = id; floor = art.floor(id, touch ? 1.5 : 2); } }
setTheme('relogio');
function setMap(m) {
  setTheme(m.theme); grid = Uint8Array.from(m.grid, Number); snaps = []; parts = []; texts = []; walk.clear(); trail.clear(); cam.s = 0; heard = { heart: 0 };
  seed = grid.reduce((a, v, i) => (v === 1 ? (a * 31 + i) % 9973 : a), 7);
  const at = (x, y) => x >= 0 && y >= 0 && x < COLS && y < ROWS && grid[y * COLS + x] === 1;
  masks = grid.map((v, i) => { const x = i % COLS, y = Math.floor(i / COLS); return v === 1 ? at(x, y - 1) | at(x + 1, y) << 1 | at(x, y + 1) << 2 | at(x - 1, y) << 3 : 0; });
}

// ---------- conexão ----------
function connect() {
  clearTimeout(retry);
  ws = new WebSocket((location.protocol === 'https:' ? 'wss://' : 'ws://') + location.host);
  ws.onopen = () => { ws.send(JSON.stringify({ t: 'join', name: myName, token })); $('#error').textContent = ''; };
  ws.onmessage = e => {
    const m = JSON.parse(e.data);
    if (m.t === 'you') { me = m.id; token = sessionStorage.token = m.token; urls = m.urls; full = false; beats = []; lobbyTime(m.time); }
    if (m.t === 'c') lobbyTime(m.time);
    if (m.t === 'full') { full = true; $('#error').textContent = 'O salão já tem seis magos. Espere alguém sair e tente de novo.'; ws.close(); }
    if (m.t === 'map') setMap(m);
    if (m.t === 'room') { const was = room?.phase; room = m; onRoom(was); }
    if (m.t === 's') { m.at = performance.now(); snaps.push(m); if (snaps.length > 40) snaps.shift(); syncClock(); m.ev.forEach(onEvent); hud(m); }
  };
  ws.onclose = e => {
    snaps = []; som.music(null);
    if (full || e.code === 4001) {
      if (!full) $('#error').textContent = 'Você entrou por outra aba. Esta aqui foi desconectada.';
      room = null; onRoom(); return;
    }
    toast('Conexão perdida. Tentando voltar…', 3000);
    retry = setTimeout(connect, 1200);
  };
}
// A amostra que chegou mais rápido é a que melhor acerta o relógio.
function lobbyTime(t) { beats.push(performance.now() - t * 1000); if (beats.length > 8) beats.shift(); lobbyAt = Math.min(...beats); }
const send = m => { if (ws?.readyState === 1) ws.send(JSON.stringify(m)); };
document.addEventListener('visibilitychange', () => { letGo(); if (!document.hidden && room && ws?.readyState === 3) connect(); });

// Relógio do servidor: o atraso de exibição cresce sozinho quando o Wi-Fi oscila.
const sync = { off: null, delay: 50 };
function syncClock() {
  const late = snaps.filter(s => s.c > 0).map(s => s.at - s.c * 1000).sort((a, b) => a - b);
  if (late.length < 2) { sync.off = null; return; }
  sync.off = sync.off === null ? late[0] : sync.off + (late[0] - sync.off) * .1;
  const want = clamp(late[Math.floor(late.length * .95)] - late[0] + 38, 45, 160);
  sync.delay += (want - sync.delay) * (want > sync.delay ? .5 : .02);
}

// ---------- tela cheia, som e modo de controle ----------
const fullEl = () => document.fullscreenElement || document.webkitFullscreenElement;
const goFull = root.requestFullscreen || root.webkitRequestFullscreen;
const installed = matchMedia('(display-mode:fullscreen)').matches || navigator.standalone === true;
async function toggleFull() {
  if (fullEl()) { (document.exitFullscreen || document.webkitExitFullscreen).call(document); return; }
  if (!goFull) { toast('No iPhone, toque em Compartilhar e em "Adicionar à Tela de Início". Aberto por lá, o jogo ocupa a tela toda.', 7000); return; }
  try { await goFull.call(root, { navigationUI: 'hide' }); } catch { toast('O navegador não liberou a tela cheia.'); }
}
function tools() {
  const on = !!fullEl(), label = on ? 'Sair da tela cheia' : 'Tela cheia';
  $('#full').hidden = installed && !on; $('#full').setAttribute('aria-label', label); $('#full').title = label + ' (F)';
  $('#full span').textContent = label; $('#full path').setAttribute('d', on ? 'M9 3v6H3M15 3v6h6M9 21v-6H3M15 21v-6h6' : 'M3 9V3h6M21 9V3h-6M3 15v6h6M21 15v6h-6');
  const m = som.volume.mudo; $('#mute').classList.toggle('off', m); $('#mute').title = 'Som (M silencia)';
  $('#silence').textContent = m ? 'Ligar o som' : 'Silenciar tudo'; $('#volM').value = som.volume.musica * 100; $('#volE').value = som.volume.efeitos * 100;
}
$('#full').onclick = toggleFull;
function soundPanel(open) { $('#sound').hidden = !open; $('#mute').setAttribute('aria-expanded', open); if (!open) document.activeElement?.blur(); }
$('#mute').onclick = () => { unlock(); soundPanel($('#sound').hidden); };
$('#silence').onclick = () => { som.setVolume('mudo', !som.volume.mudo); tools(); };
$('#volM').oninput = e => { som.setVolume('musica', e.target.value / 100); if (som.volume.mudo) { som.setVolume('mudo', false); tools(); } };
$('#volE').oninput = e => { som.setVolume('efeitos', e.target.value / 100); if (som.volume.mudo) { som.setVolume('mudo', false); tools(); } };
$('#volE').onchange = () => play('take', { type: 'espelho' });
addEventListener('pointerdown', e => { unlock(); if (!e.target.closest?.('#sound,#mute')) soundPanel(false); }, true);
addEventListener('keydown', unlock, true);
document.addEventListener('click', e => { if (e.target.closest('button')) { play('ui'); if (playing()) document.activeElement?.blur(); } });
for (const e of ['fullscreenchange', 'webkitfullscreenchange']) document.addEventListener(e, tools);
function setTouch(v) { touch = v; body.classList.toggle('touch', v); }
setTouch(touch); tools();
addEventListener('pointerdown', e => {
  if (e.pointerType === 'touch' && !touch) setTouch(true);
  else if (e.pointerType === 'mouse' && touch && matchMedia('(any-pointer:fine)').matches) setTouch(false);
}, true);
new ResizeObserver(() => { hudTop = $('#plates').offsetHeight; root.style.setProperty('--hud', hudTop + 'px'); }).observe($('#plates'));

// ---------- telas ----------
$('#name').value = localStorage.nome ?? '';
$('#join').onsubmit = e => { e.preventDefault(); unlock(); myName = localStorage.nome = $('#name').value.trim(); $('#name').blur(); connect(); };
$('#start').onclick = () => { unlock(); send({ t: 'start' }); };
$('#botAdd').onclick = () => send({ t: 'bot+' });
$('#botDel').onclick = () => send({ t: 'bot-' });
for (const [k, v] of Object.entries({ ...PETS, ...ITEMS })) {
  const li = el('li'), k2 = el('canvas'); k2.width = k2.height = 76;
  const x = k2.getContext('2d'); x.translate(38, 40); x.scale(1.7, 1.7); art.thing(x, k, 1);
  li.append(k2, el('span', `${v.name}: ${v.text}`)); $('#codex').append(li);
}

function seats() {
  const ol = $('#seats'); ol.replaceChildren();
  for (let i = 0; i < MAX_PLAYERS; i++) {
    const p = room?.players[i], li = el('li'), k = el('canvas'); k.width = 300; k.height = 270;
    const x = k.getContext('2d'); x.translate(150, 225); x.scale(3, 3); art.wizard(x, { a: .5, t: 1, seed: p?.id ?? 0, house: null });
    if (!p) li.className = 'empty';
    li.append(k, el('strong', p?.name ?? 'Lugar vago'),
      el('span', !p ? '' : (p.id === me ? 'Você' : p.bot ? 'Autômato' : p.on ? 'Pronto' : 'Reconectando') + (p.wins ? `, ${p.wins} ${p.wins > 1 ? 'vitórias' : 'vitória'}` : '')));
    ol.append(li);
  }
}

let crowd = 0;
function onRoom(was) {
  const phase = room?.phase, mine = room?.players.find(p => p.id === me), lobby = !room || phase === 'lobby';
  $('#lobby').hidden = !lobby; body.classList.toggle('inlobby', lobby); body.classList.toggle('playing', phase === 'play');
  $('#join').hidden = !!room; $('#room').hidden = !room; $('#pitch').hidden = !!room;
  $('#skills').hidden = !(phase === 'play' && mine?.inMatch);
  $('#results').hidden = phase !== 'over'; $('#reveal').hidden = phase !== 'reveal';
  if (phase !== 'play') { $('#banner').hidden = true; letGo(); som.mood(18000); }
  if (phase === 'lobby') som.music('lobby', () => (performance.now() - lobbyAt) / 1000);
  else if (phase === 'play') som.music('duelo', () => (sync.off === null ? null : (performance.now() - sync.off) / 1000), seed);
  else som.music(null);
  const n = room?.players.length ?? 0; if (lobby && room && crowd && n !== crowd) play(n > crowd ? 'join' : 'leave'); crowd = lobby ? n : 0;
  if (lobby) {
    $('#plates').replaceChildren(); seats();
    if (room) {
      const host = room.host === me, n = room.players.length;
      $('#hostbar').hidden = !host; $('#start').disabled = n < 2;
      $('#botAdd').disabled = n >= MAX_PLAYERS; $('#botDel').disabled = !room.players.some(p => p.bot);
      $('#waiting').textContent = host ? (n < 2 ? 'Falta pelo menos mais um mago ou autômato para começar.' : 'As casas e o mapa são sorteados quando o duelo começa.')
        : `${room.players.find(p => p.id === room.host)?.name ?? 'O anfitrião'} começa o duelo.`;
      $('#address').textContent = urls[0] ?? location.origin;
      if (!$('#qr').src) $('#qr').src = '/qr.svg';
    }
  }
  if (phase === 'reveal' && was !== 'reveal') reveal(mine);
  if (phase === 'play' && was !== 'play') toast(THEMES[theme].name, 2200);
  if (phase === 'over' && was !== 'over') {
    const r = room.result, w = r.rows.find(x => x.id === r.winner);
    if (w) play(w.id === me || !mine?.inMatch ? 'win' : 'lose');
    $('#results h2').textContent = !w ? 'Ninguém ficou de pé' : w.id === me ? 'Você venceu o duelo' : `${w.name} venceu o duelo`;
    $('#results tbody').replaceChildren(...r.rows.map(x => {
      const tr = el('tr'), td = el('td'); td.innerHTML = svg(x.house); td.append(x.name); tr.append(td, el('td', x.kills), el('td', x.dealt)); return tr;
    }));
  }
}

function reveal(mine) {
  const dial = $('#dial'), names = Object.keys(HOUSES), needle = $('#needle');
  dial.className = ''; dial.querySelectorAll('svg').forEach(s => s.remove());
  names.forEach((k, i) => {
    const a = i * Math.PI / 3 - Math.PI / 2; dial.insertAdjacentHTML('beforeend', svg(k, k === mine?.house ? 'mine' : ''));
    Object.assign(dial.lastElementChild.style, { left: 50 + Math.cos(a) * 38 + '%', top: 50 + Math.sin(a) * 38 + '%' });
  });
  const h = HOUSES[mine?.house], title = $('#verdict h2'); title.style.color = h?.color ?? '';
  if (!h) { title.textContent = 'O duelo vai começar'; $('#verdict .pass').textContent = 'Você assiste a esta partida e entra na próxima.'; $('#verdict .grand').textContent = ''; dial.className = 'done'; return; }
  title.textContent = `Casa ${h.name}`; $('#verdict .pass').textContent = h.passive;
  $('#verdict .grand').replaceChildren(el('b', h.grand + '. '), h.grandText + ' Só uma vez.');
  $('#grandName').textContent = h.grand; $('#grandIcon').setAttribute('d', h.icon);
  const end = names.indexOf(mine.house) * 60 + (calm ? 0 : 1440);
  needle.animate([{ transform: 'rotate(0deg)' }, { transform: `rotate(${end}deg)` }], { duration: calm ? 1 : 2600, easing: 'cubic-bezier(.12,.7,.2,1)', fill: 'forwards' })
    .finished.then(() => { dial.className = 'done'; play('house', { h: mine.house }); }).catch(() => {});
  if (!calm) for (let i = 0; i < 14; i++) setTimeout(() => play('tick'), 2300 * (i / 14) ** 1.9);
}

let toastT;
function toast(s, ms = 2600) { $('#toast').textContent = s; $('#toast').classList.add('on'); clearTimeout(toastT); toastT = setTimeout(() => $('#toast').classList.remove('on'), ms); }

const plates = new Map();
function hud(s) {
  if (!room || room.phase === 'lobby') return;
  const box = $('#plates');
  if (box.children.length !== s.p.length || s.p.some(p => !plates.get(p.id)?.isConnected)) {
    box.replaceChildren(); plates.clear();
    for (const p of s.p) {
      const d = el('div'); d.className = 'plate' + (p.id === me ? ' me' : ''); d.innerHTML = svg(p.h) + '<span class="n"></span><span class="star">★</span><div class="bar"><i></i></div>';
      d.querySelector('.n').textContent = name(p.id); d.querySelector('i').style.background = HOUSES[p.h].color;
      plates.set(p.id, d); box.append(d);
    }
  }
  for (const p of s.p) {
    const d = plates.get(p.id);
    d.classList.toggle('dead', !p.al); d.classList.toggle('low', p.al && p.hp < 30);
    d.querySelector('i').style.width = p.hp / p.m * 100 + '%';
    const st = d.querySelector('.star'); st.style.visibility = p.g ? '' : 'hidden'; st.title = 'Grande feitiço disponível';
    if (p.id === me) {
      $('#skills').hidden = !(p.al && playing());
      const set = (k, v) => { $(`#skills [data-k=${k}] i`).style.transform = `scaleX(${Math.min(1, v)})`; };
      set('rune', p.cr / 2.2); set('dash', p.cd / (p.h === 'vento' ? 1.6 : 2.5));
      $('#skills [data-k=grand]').classList.toggle('spent', !p.g);
    }
  }
  score(s);
  const b = $('#banner'), e = s.e, show = playing() && (e || (s.c > 88 && s.c < 95));
  b.hidden = !show;
  if (show) {
    b.firstElementChild.textContent = e ? EVENTS[e.type].name : 'O salão está desabando';
    b.lastElementChild.textContent = e ? (e.on ? EVENTS[e.type].text : `Começa em ${Math.ceil(e.left)}`) : 'Corra para o centro';
  }
}

// A trilha cresce quando sobram poucos magos e quando o salão desaba.
function score(s) {
  if (!playing()) return;
  const left = s.p.filter(p => p.al).length, p = s.p.find(q => q.id === me && q.al), now = performance.now(), e = s.e;
  som.intensity(s.c >= 90 || left <= 2 ? 3 : left <= 4 || s.c > 40 ? 2 : s.c > 8 ? 1 : 0);
  som.mood(p?.fx.escuro ? 480 : p && e?.type === 'nevoa' && e.on ? 1500 : 18000);
  if (e?.on && heard.event !== e.type) play('begin', { type: e.type }); heard.event = e?.on ? e.type : '';
  if (s.c >= 90 && !heard.fall) { heard.fall = true; if (s.c < 92) play('collapse'); }
  if (p && p.hp < 30 && now - heard.heart > 900) { heard.heart = now; play('heart'); }
}

// ---------- efeitos ----------
const name = id => room?.players.find(p => p.id === id)?.name ?? '';
function burst(x, y, n, colors, sp = 160, life = .5, size = 4) {
  if (document.hidden) return;
  for (let i = 0; i < (calm ? n / 3 : n); i++) { const a = Math.random() * 7, v = sp * (.3 + Math.random()); parts.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, t: 0, life: life * (.6 + Math.random() * .8), size: size * (.5 + Math.random()), col: colors[i % colors.length] }); }
}
function onEvent(e) {
  if (e.k !== 'over') play(e.k, { ...e, h: e.h ?? room?.players.find(p => p.id === e.id)?.house, mine: !!e.id && e.id === me });
  if (e.k === 'crate') { grid[e.i] = 0; burst(e.x, e.y, 14, art.bookColors, 170, .6, 7); }
  if (e.k === 'crack') burst(e.x, e.y, 4, art.bookColors.slice(0, 2), 100, .35);
  if (e.k === 'puff') burst(e.x, e.y, 5, [HOUSES[e.h].color], 90, .3);
  if (e.k === 'hit') {
    flash.set(e.id, performance.now() + 90);
    if (!document.hidden) texts.push({ x: e.x, y: e.y - 50, s: '-' + e.n, t: 0, col: e.id === me ? '#ff8d80' : '#fff' });
    if (e.id === me) { shake = Math.max(shake, 7); buzz(35); }
  }
  if (e.k === 'shield') burst(e.x, e.y - 12, 12, ['#d5f3ff', '#fff'], 190, .4);
  if (e.k === 'dash') burst(e.x, e.y, 8, ['#ffffff90'], 70, .35, 6);
  if (e.k === 'boom') {
    const col = { runa: ['#ffe08a', '#fff', '#c59bff'], cinza: ['#ff7a3c', '#ffd27a'], raiz: ['#93c94f', '#d9f0a0'], estrela: ['#fff6c9', '#8fd6ff'] }[e.kind];
    burst(e.x, e.y, 26, col, e.r * 2.6, .5, 8); parts.push({ x: e.x, y: e.y, vx: 0, vy: 0, t: 0, life: .3, ring: e.r, col: col[0] }); shake = Math.max(shake, 5);
  }
  if (e.k === 'grand') { shake = 12; burst(e.x, e.y, 40, [HOUSES[e.h].color, '#fff'], 360, .8, 8); toast(`${name(e.id)} lançou ${HOUSES[e.h].grand}`); }
  if (e.k === 'take' && e.id === me) { const i = PETS[e.type] ?? ITEMS[e.type]; toast(`${i.name}: ${i.text}`); }
  if (e.k === 'hex' && e.id === me) toast('Uma gralha embaralhou seus passos');
  if (e.k === 'ko') { burst(e.x, e.y, 34, ['#fff', '#d9a441', '#b9b2dc'], 240, 1, 7); toast(e.by ? `${name(e.by)} eliminou ${name(e.id)}` : `${name(e.id)} caiu`); if (e.id === me) { buzz([60, 40, 140]); watch = e.by; } }
}

// ---------- controles ----------
const keys = new Set(), stick = { move: null, aim: null }, REACH = 46;
let mouse = null, firing = false, aim = 0, tapUntil = 0;
const cam = { x: W / 2, y: H / 2, s: 0 };
let view = { s: 1, x: 0, y: 0 }, watch = 0;
function letGo() { keys.clear(); firing = false; stick.move = stick.aim = null; }
addEventListener('blur', letGo);
addEventListener('keydown', e => {
  if (e.target.id === 'name' || (e.target.type === 'range' && e.code.startsWith('Arrow')) || e.ctrlKey || e.metaKey || e.altKey) return;
  if (e.code === 'Escape') soundPanel(false);
  if (e.code === 'KeyF' && !e.repeat) toggleFull();
  if (e.code === 'KeyM' && !e.repeat) { som.setVolume('mudo', !som.volume.mudo); toast(som.volume.mudo ? 'Som desligado' : 'Som ligado', 1200); tools(); }
  if (!playing()) return;
  if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) e.preventDefault();
  keys.add(e.code);
  const k = { KeyE: 'rune', Space: 'dash', ShiftLeft: 'dash', KeyQ: 'grand' }[e.code];
  if (k && !e.repeat) send({ t: 'p', k });
});
addEventListener('keyup', e => keys.delete(e.code));
for (const t of ['contextmenu', 'dblclick']) cv.addEventListener(t, e => e.preventDefault());
cv.addEventListener('pointerdown', e => {
  unlock(); if (document.activeElement !== body) document.activeElement?.blur();
  try { cv.setPointerCapture(e.pointerId); } catch { /* ponteiro já solto */ }
  if (e.pointerType === 'touch') {
    e.preventDefault();
    const k = e.clientX < innerWidth * .45 ? 'move' : 'aim';
    stick[k] ??= { id: e.pointerId, ox: e.clientX, oy: e.clientY, x: 0, y: 0, t0: performance.now(), moved: false };
  } else if (e.button === 0) firing = true; else if (e.button === 2) send({ t: 'p', k: 'rune' });
});
addEventListener('pointermove', e => {
  if (e.pointerType !== 'touch') { mouse = { x: e.clientX, y: e.clientY }; return; }
  for (const s of [stick.move, stick.aim]) if (s?.id === e.pointerId) {
    let dx = e.clientX - s.ox, dy = e.clientY - s.oy; const d = Math.hypot(dx, dy), far = REACH * 1.35;
    // A base acompanha o dedo, assim inverter a direção é imediato.
    if (d > far) { s.ox += dx * (1 - far / d); s.oy += dy * (1 - far / d); dx = e.clientX - s.ox; dy = e.clientY - s.oy; }
    s.x = dx / REACH; s.y = dy / REACH; if (Math.hypot(s.x, s.y) > .3) s.moved = true;
  }
});
function release(e) {
  for (const k in stick) if (stick[k]?.id === e.pointerId) {
    if (k === 'aim' && !stick.aim.moved && performance.now() - stick.aim.t0 < 220) tapUntil = performance.now() + 160;
    stick[k] = null;
  }
  if (e.pointerType !== 'touch' && e.button !== 2) firing = false;
}
addEventListener('pointerup', release); addEventListener('pointercancel', release);
document.querySelectorAll('#skills button').forEach(b => b.addEventListener('pointerdown', e => { e.preventDefault(); if (b.dataset.k !== 'fire') { send({ t: 'p', k: b.dataset.k }); buzz(12); } }));

const clear = (a, b) => {
  const n = Math.ceil(Math.hypot(a.x - b.x, a.y - b.y) / 14);
  for (let i = 1; i < n; i++) if (grid[Math.floor((a.y + (b.y - a.y) * i / n) / CELL) * COLS + Math.floor((a.x + (b.x - a.x) * i / n) / CELL)]) return false;
  return true;
};
const fog = (S, p) => (p.fx.escuro ? 150 : S.e?.type === 'nevoa' && S.e.on ? 210 : 0);
// No toque, segurar sem arrastar mira sozinho no rival visível mais próximo.
function autoAim(S, p) {
  const reach = fog(S, p) || 560, foe = S.p.filter(q => q.al && q.id !== me && !q.fx.veu)
    .map(q => ({ q, d: Math.hypot(q.x - p.x, q.y - p.y) })).filter(o => o.d < reach && clear(p, o.q)).sort((a, b) => a.d - b.d)[0]?.q;
  return foe ? Math.atan2(foe.y - p.y, foe.x - p.x) : null;
}
setInterval(() => {
  const S = snaps.at(-1), p = S?.p.find(q => q.id === me && q.al);
  if (!playing() || !p) return;
  const has = (...k) => (k.some(x => keys.has(x)) ? 1 : 0);
  let dx = has('KeyD', 'ArrowRight') - has('KeyA', 'ArrowLeft'), dy = has('KeyS', 'ArrowDown') - has('KeyW', 'ArrowUp'), f = firing;
  if (stick.move) {
    // Velocidade máxima a partir de meio curso do dedo.
    const { x, y } = stick.move, l = Math.hypot(x, y), v = l > .18 ? Math.min(1, l / .55) / l : 0;
    dx = x * v; dy = y * v;
  }
  if (touch) {
    const s = stick.aim, now = performance.now();
    if (s?.moved) { if (Math.hypot(s.x, s.y) > .2) aim = Math.atan2(s.y, s.x); f = true; }
    else if (now < tapUntil || (s && now - s.t0 > 130)) { aim = autoAim(S, p) ?? aim; f = true; }
    else if (dx || dy) aim = Math.atan2(dy, dx);
  } else if (mouse) {
    const r = cv.getBoundingClientRect(); aim = Math.atan2((mouse.y - r.top - view.y) / view.s - p.y, (mouse.x - r.left - view.x) / view.s - p.x);
  }
  send({ t: 'i', dx, dy, a: aim, f });
}, 1000 / 40);

// ---------- câmera ----------
// Em tela grande aparece o salão inteiro. Em tela pequena a câmera chega perto e segue o seu mago.
function aimCamera(r, S, dt) {
  const top = touch ? hudTop : 0, h = r.height - top, fit = Math.min(r.width / W, h / (H + SKY));
  let p = S?.p.find(q => q.id === me && q.al);
  if (!p && S && fit < .4) {
    // Quem caiu ou só assiste numa tela pequena acompanha um mago vivo, de preferência quem o derrubou.
    p = S.p.find(q => q.id === watch && q.al) ?? S.p.filter(q => q.al).sort((a, b) => b.hp - a.hp)[0];
    watch = p?.id ?? 0;
  }
  const want = p && room.phase !== 'over' ? Math.max(fit, Math.min(.62, Math.min(r.width, h) / 600)) : fit;
  const first = !cam.s, k = first ? 1 : 1 - Math.exp(-dt * 7);
  cam.s += (want - cam.s) * k;
  const s = cam.s, edge = touch ? 300 : 40;
  const axis = (v, half, lo, hi) => (half * 2 >= hi - lo - 1 ? (lo + hi) / 2 : clamp(v, lo + half - edge, hi - half + edge));
  const tx = axis(p?.x ?? W / 2, r.width / 2 / s, 0, W), ty = axis(p?.y ?? H / 2, h / 2 / s, -SKY, H), j = first ? 1 : 1 - Math.exp(-dt * 10);
  cam.x += (tx - cam.x) * j; cam.y += (ty - cam.y) * j; som.listen(p?.x ?? cam.x, p?.y ?? cam.y);
  view = { s, x: r.width / 2 - cam.x * s, y: top + h / 2 - cam.y * s };
}

// ---------- desenho ----------
function sample() {
  const n = snaps.at(-1);
  if (!n || sync.off === null || n.c === snaps.at(-2)?.c) return n ?? null;
  const at = (performance.now() - sync.off - sync.delay) / 1000;
  let i = snaps.length - 1; while (i > 0 && snaps[i].c > at) i--;
  const A = snaps[i], B = snaps[i + 1] ?? A, k = A === B ? 0 : clamp((at - A.c) / (B.c - A.c || 1), 0, 1);
  const mix = (a, b) => a + (b - a) * k;
  return { ...n, p: n.p.map(p => {
    const a = A.p.find(q => q.id === p.id) ?? p, b = B.p.find(q => q.id === p.id) ?? p;
    const far = Math.hypot(a.x - b.x, a.y - b.y) > 90; return { ...p, x: far ? b.x : mix(a.x, b.x), y: far ? b.y : mix(a.y, b.y) };
  }), b: B.b.map(b => { const a = A.b.find(q => q[0] === b[0]); return a ? [b[0], mix(a[1], b[1]), mix(a[2], b[2]), ...b.slice(3)] : b; }) };
}
const ell = (x, y, a, b = a) => { c.beginPath(); c.ellipse(x, y, a, b, 0, 0, 7); };

let prev = performance.now(), sharp = 2, slow = 0;
function frame(now) {
  requestAnimationFrame(frame);
  const raw = (now - prev) / 1000, dt = Math.min(.05, raw), t = now / 1000; prev = now;
  // Aparelho lento: reduz a nitidez aos poucos em vez de travar.
  if (playing() && raw < .2) { slow = raw > .027 ? slow + 1 : Math.max(0, slow - 1); if (slow > 50 && sharp > 1) { sharp -= .5; slow = 0; } }
  const r = cv.getBoundingClientRect(), dpr = Math.min(sharp, devicePixelRatio || 1), w = Math.round(r.width * dpr), h = Math.round(r.height * dpr);
  if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; }
  const S = room && room.phase !== 'lobby' ? sample() : null;
  aimCamera(r, S, dt);
  c.setTransform(dpr, 0, 0, dpr, 0, 0); c.fillStyle = '#1d1236'; c.fillRect(0, 0, r.width, r.height);
  c.save(); c.translate(view.x, view.y); c.scale(view.s, view.s);
  if (shake > .3) { if (!calm) c.translate((Math.random() - .5) * shake, (Math.random() - .5) * shake); shake *= Math.exp(-dt * 9); }
  c.save(); c.beginPath(); c.rect(0, -80, W, H + 80); c.clip();
  c.drawImage(floor, 0, 0, W, H);
  if (S) { world(S, t, dt, r); fx(dt); }
  c.restore();
  if (S) veil(S, t);
  c.restore();
  if (S && playing()) { markers(S, r); if (touch) sticks(S, r); }
}

function world(S, t, dt, r) {
  const seen = { l: -view.x / view.s - 60, r: (r.width - view.x) / view.s + 60, t: -view.y / view.s - 60, b: (r.height - view.y) / view.s + 80 };
  const off = (x, y, m = 0) => x < seen.l - m || x > seen.r + m || y < seen.t - m || y > seen.b + m;
  if (S.e?.type === 'gelo' && S.e.on) { c.fillStyle = '#c9ecff40'; c.fillRect(0, 0, W, H); }
  for (const [, x, y, rad, h, k] of S.r) {
    const col = HOUSES[h].color; c.save(); c.translate(x, y); c.globalAlpha = .16 + k * .2; c.fillStyle = col; ell(0, 0, rad); c.fill();
    c.globalAlpha = .9; c.strokeStyle = col; c.lineWidth = 3; ell(0, 0, rad); c.stroke(); ell(0, 0, rad * k); c.stroke();
    c.rotate(t * 2); c.scale(1.6, 1.6); c.translate(-12, -12); c.fillStyle = '#fff'; c.fill(art.iconPath[h]); c.restore();
  }
  for (const [, x, y, rad, kind, k] of S.z) {
    const col = { cinza: '#ff7a3c', raiz: '#a5dd5a', estrela: '#fff0a8' }[kind];
    c.globalAlpha = .25; c.fillStyle = col; ell(x, y, rad * Math.max(.05, k)); c.fill(); c.globalAlpha = 1; c.strokeStyle = col; c.lineWidth = 3; c.setLineDash([12, 8]); ell(x, y, rad); c.stroke(); c.setLineDash([]);
  }
  for (const [id, x, y, type, left] of S.i) {
    if (off(x, y) || (left < 4 && t * 6 % 2 < .8)) continue;
    const pet = PETS[type], bad = ITEMS[type]?.good === false, bob = bad ? 0 : Math.sin(t * 3 + id) * 3;
    c.save(); c.translate(x, y);
    if (!bad) { c.fillStyle = pet ? '#ffe08a45' : '#ffffff2e'; ell(0, 3, 25); c.fill(); if (pet) { c.strokeStyle = '#ffe08a'; c.lineWidth = 2.5; c.setLineDash([6, 5]); c.lineDashOffset = -t * 14; c.stroke(); } }
    c.translate(0, bob); c.scale(1.35, 1.35); art.thing(c, type, t + id); c.restore();
  }
  for (const w of S.w) { c.strokeStyle = '#41b0ea'; c.lineWidth = 26; c.globalAlpha = .5; ell(w[1], w[2], w[3]); c.stroke(); c.globalAlpha = 1; c.strokeStyle = '#e8f8ff'; c.lineWidth = 5; ell(w[1], w[2], w[3] + 10); c.stroke(); }

  const list = [];
  for (let i = 0; i < grid.length; i++) if (grid[i] && !off(i % COLS * CELL + 20, Math.floor(i / COLS) * CELL + 20)) list.push([(Math.floor(i / COLS) + 1) * CELL, i]);
  for (const p of S.p) if (p.al) list.push([p.y + 12, p]);
  list.sort((a, b) => a[0] - b[0]);
  for (const [y, o] of list) {
    if (typeof o !== 'number') { mage(o, t, dt); continue; }
    const col = o % COLS, x = col * CELL - 2;
    if (grid[o] === 1) c.drawImage(art.wall(theme, masks[o], !masks[o] || (col * 7 + y / CELL * 5) % 3 === 0), x, y - 62, 44, 66); else c.drawImage(art.crates[o % 3], x, y - 53, 44, 56);
  }
  for (const [, x, y, h, kind, a] of S.b) {
    if (off(x, y)) continue;
    const col = HOUSES[h].color; c.save(); c.translate(x, y - 8);
    if (kind === 'ciclone') { for (const pass of [0, 1]) { c.strokeStyle = pass ? '#e9eef5' : '#17102b'; c.lineWidth = pass ? 4 : 8; for (let i = 0; i < 4; i++) { ell(Math.sin(t * 9 + i) * 4, 12 - i * 11, 7 + i * 6, 4 + i); c.stroke(); } } }
    else {
      c.rotate(a);
      if (kind === 'caco') { c.beginPath(); c.moveTo(13, 0); c.lineTo(0, 6); c.lineTo(-9, 0); c.lineTo(0, -6); c.closePath(); c.fillStyle = col; c.fill(); c.strokeStyle = '#fff'; c.lineWidth = 2; c.stroke(); }
      else { c.globalAlpha = .45; c.fillStyle = col; c.beginPath(); c.moveTo(4, -7); c.lineTo(-30, 0); c.lineTo(4, 7); c.fill(); c.globalAlpha = 1; ell(3, 0, 8); c.fill(); c.strokeStyle = '#17102b'; c.lineWidth = 2; c.stroke(); ell(4, 0, 4); c.fillStyle = '#fff'; c.fill(); }
    }
    c.restore();
  }
  if (S.e?.type === 'ponteiro') {
    c.save(); c.translate(W / 2, H / 2 - 12);
    if (S.e.on) { c.rotate(S.e.a); c.fillStyle = '#17102b55'; c.fillRect(0, 6, 620, 14); c.beginPath(); c.moveTo(0, -13); c.lineTo(560, -8); c.lineTo(560, -20); c.lineTo(622, 0); c.lineTo(560, 20); c.lineTo(560, 8); c.lineTo(0, 13); c.closePath(); c.fillStyle = '#d9a441'; c.fill(); c.strokeStyle = '#17102b'; c.lineWidth = 3; c.stroke(); }
    else { c.strokeStyle = '#d9a441'; c.lineWidth = 4; c.setLineDash([16, 12]); ell(0, 12, 620); c.stroke(); }
    c.restore();
  }
  if (S.safe < 1.42) {
    c.save(); c.beginPath(); c.rect(0, -80, W, H + 80); c.ellipse(W / 2, H / 2, W / 2 * S.safe + .1, H / 2 * S.safe + .1, 0, 0, Math.PI * 2, true); c.fillStyle = '#140a29d0'; c.fill('evenodd');
    c.strokeStyle = '#ff6a5e'; c.lineWidth = 5; c.setLineDash([20, 12]); c.lineDashOffset = t * 30; ell(W / 2, H / 2, W / 2 * S.safe, H / 2 * S.safe); c.stroke(); c.restore();
  }
}

function mage(p, t, dt) {
  const mine = p.id === me, fxs = p.fx;
  if (fxs.veu && !mine) return;
  const w = walk.get(p.id) ?? { x: p.x, y: p.y, w: 0 }, moved = Math.hypot(p.x - w.x, p.y - w.y);
  const foot = Math.floor(w.w / Math.PI); w.w = moved > .3 ? w.w + dt * 13 : 0; if (mine && w.w && Math.floor(w.w / Math.PI) !== foot) play('step', { theme }); w.x = p.x; w.y = p.y; walk.set(p.id, w);
  const size = fxs.mini ? .72 : fxs.giga ? 1.4 : 1.08;
  if (p.pet === 'lesma') { c.fillStyle = '#b9b2ff22'; ell(p.x, p.y, 170); c.fill(); c.strokeStyle = '#b9b2ff66'; c.lineWidth = 2; c.stroke(); }
  c.save(); c.translate(p.x, p.y + 9);
  if (mine && touch && stick.aim) { c.strokeStyle = '#ffffff90'; c.lineWidth = 4; c.setLineDash([4, 12]); c.lineCap = 'round'; c.beginPath(); c.moveTo(Math.cos(aim) * 42, -14 + Math.sin(aim) * 42); c.lineTo(Math.cos(aim) * 190, -14 + Math.sin(aim) * 190); c.stroke(); c.setLineDash([]); }
  c.fillStyle = '#0f082066'; ell(0, 2, 19 * size, 7 * size); c.fill();
  if (mine) { c.strokeStyle = '#fff'; c.lineWidth = 3; ell(0, 2, 25 * size, 11 * size); c.stroke(); }
  c.save(); c.scale(size, size); if (fxs.veu) c.globalAlpha = .45;
  art.wizard(c, { house: p.h, a: p.a, t, walk: w.w, flash: (flash.get(p.id) ?? 0) > performance.now(), seed: p.id }); c.restore();
  if (p.sh) { c.strokeStyle = '#d5f3ff'; c.lineWidth = 2 + p.sh * 1.5; c.fillStyle = '#d5f3ff25'; ell(0, -20 * size, 31 * size, 36 * size); c.fill(); c.stroke(); }
  if (fxs.cristal) { c.fillStyle = '#f591bd70'; c.strokeStyle = '#fff'; c.lineWidth = 3; c.beginPath(); for (let i = 0; i < 6; i++) c.lineTo(Math.cos(i * 1.047) * 36, -20 + Math.sin(i * 1.047) * 42); c.closePath(); c.fill(); c.stroke(); }
  if (fxs.preso) { c.strokeStyle = '#6f9f3d'; c.lineWidth = 6; c.lineCap = 'round'; for (const k of [-14, 0, 14]) { c.beginPath(); c.moveTo(k * 1.4, 7); c.quadraticCurveTo(k - 9, -8, k + 5, -20); c.stroke(); } }
  if (fxs.lento) { c.fillStyle = '#d86bc9b0'; ell(0, 4, 24, 8); c.fill(); }
  if (fxs.confuso) for (let i = 0; i < 3; i++) { c.fillStyle = '#ffe08a'; ell(Math.cos(t * 5 + i * 2.1) * 24, -66 * size + Math.sin(t * 5 + i * 2.1) * 7, 4.5); c.fill(); }
  // Em tela pequena o nome e a barra crescem para continuar legíveis.
  const y = -74 * size, z = clamp(.8 / view.s, 1, 1.45); c.translate(0, y); c.scale(z, z);
  c.fillStyle = '#17102b'; c.fillRect(-23, 0, 46, 8); c.fillStyle = p.hp < 30 ? '#ff5a5a' : HOUSES[p.h].color; c.fillRect(-21, 2, 42 * p.hp / p.m, 4);
  c.font = '700 17px Texto'; c.textAlign = 'center'; c.lineWidth = 4; c.lineJoin = 'round'; c.strokeStyle = '#17102b'; c.fillStyle = '#fff'; const n = mine ? 'Você' : name(p.id); c.strokeText(n, 0, -5); c.fillText(n, 0, -5);
  c.restore();
  if (p.pet) {
    const q = trail.get(p.id) ?? { x: p.x, y: p.y }, gx = p.x - Math.cos(p.a) * 36, gy = p.y - 24 - Math.sin(p.a) * 14, k = 1 - Math.exp(-dt * 6);
    q.x += (gx - q.x) * k; q.y += (gy - q.y) * k; trail.set(p.id, q);
    if (p.pl > 3 || t * 6 % 2 > .8) { c.save(); c.translate(q.x, q.y + Math.sin(t * 5) * 3); if (p.x < q.x) c.scale(-1, 1); c.scale(1.15, 1.15); art.thing(c, p.pet, t); c.restore(); }
  } else trail.delete(p.id);
}

function fx(dt) {
  parts = parts.filter(p => (p.t += dt) < p.life); if (parts.length > 700) parts.splice(0, parts.length - 700);
  for (const p of parts) {
    const k = 1 - p.t / p.life; c.globalAlpha = k;
    if (p.ring) { c.strokeStyle = p.col; c.lineWidth = 14 * k; ell(p.x, p.y, p.ring * (1.05 - k * .5)); c.stroke(); }
    else { p.x += p.vx * dt; p.y += p.vy * dt; p.vx *= .94; p.vy *= .94; c.fillStyle = p.col; const z = p.size * k; c.fillRect(p.x - z / 2, p.y - z / 2, z, z); }
  }
  c.globalAlpha = 1; texts = texts.filter(x => (x.t += dt) < .8);
  c.font = `700 ${Math.round(24 * clamp(.8 / view.s, 1, 1.4))}px Texto`; c.textAlign = 'center'; c.lineWidth = 5; c.strokeStyle = '#17102b';
  for (const x of texts) { c.globalAlpha = Math.min(1, 2 - x.t * 2.5); c.strokeText(x.s, x.x, x.y - x.t * 36); c.fillStyle = x.col; c.fillText(x.s, x.x, x.y - x.t * 36); }
  c.globalAlpha = 1;
}

function veil(S, t) {
  const p = S.p.find(q => q.id === me);
  if (!p?.al || !playing()) return;
  const R = fog(S, p);
  if (R) {
    const dark = p.fx.escuro, g = c.createRadialGradient(p.x, p.y, R * .6, p.x, p.y, R * 1.5), col = dark ? '10,4,24' : '176,180,214';
    g.addColorStop(0, `rgba(${col},0)`); g.addColorStop(1, `rgba(${col},${dark ? .985 : .96})`); c.fillStyle = g; c.fillRect(-W, -H, W * 3, H * 3);
  }
  if (p.fx.tinta) {
    c.globalAlpha = Math.min(1, p.fx.tinta); c.fillStyle = '#0d0820';
    for (let i = 0; i < 9; i++) { const a = i * 2.4 + p.id, d = 90 + i * 34; ell(p.x + Math.cos(a) * d + Math.sin(t + i) * 8, p.y + Math.sin(a) * d * .8, 48 + i * 7, 42 + i * 6); c.fill(); }
    c.globalAlpha = 1;
  }
}

// Quando o salão não cabe na tela, a borda mostra onde estão os rivais e o centro seguro.
function markers(S, r) {
  const p = S.p.find(q => q.id === me && q.al);
  if (!p) return;
  const top = (touch ? hudTop : 0) + 20, box = { l: 20, r: r.width - 20, t: top, b: r.height - 20 }, cx = r.width / 2, cy = (box.t + box.b) / 2;
  const mark = (wx, wy, col, icon) => {
    const x = view.x + wx * view.s, y = view.y + wy * view.s;
    if (x > box.l - 12 && x < box.r + 12 && y > box.t - 12 && y < box.b + 12) return;
    const dx = x - cx, dy = y - cy, k = Math.min(dx ? ((dx > 0 ? box.r : box.l) - cx) / dx : 9, dy ? ((dy > 0 ? box.b : box.t) - cy) / dy : 9);
    c.save(); c.translate(cx + dx * k, cy + dy * k); const a = Math.atan2(dy, dx);
    c.save(); c.rotate(a); c.beginPath(); c.moveTo(20, 0); c.lineTo(9, -9); c.lineTo(9, 9); c.closePath(); c.fillStyle = col; c.fill(); c.restore();
    ell(0, 0, 13); c.fillStyle = '#1d1236'; c.fill(); c.strokeStyle = col; c.lineWidth = 2.5; c.stroke();
    if (icon) { c.scale(.66, .66); c.translate(-12, -12); c.fillStyle = col; c.fill(icon); } else { ell(0, 0, 5); c.fillStyle = col; c.fill(); }
    c.restore();
  };
  if (Math.hypot((p.x - W / 2) / (W / 2), (p.y - H / 2) / (H / 2)) > S.safe) mark(W / 2, H / 2, '#ff6a5e');
  if (!fog(S, p)) for (const q of S.p) if (q.al && q.id !== me && !q.fx.veu) mark(q.x, q.y - 20, HOUSES[q.h].color, art.iconPath[q.h]);
}
const css = getComputedStyle(root), inset = k => parseFloat(css.getPropertyValue('--' + k)) || 0;
function sticks(S, r) {
  if (!S.p.some(q => q.id === me && q.al)) return;
  const home = { move: [92 + inset('sl'), r.height - 92 - inset('sb')], aim: [r.width - 92 - inset('sr'), r.height - 92 - inset('sb')] };
  for (const k in stick) {
    const s = stick[k], x = s ? s.ox - r.left : home[k][0], y = s ? s.oy - r.top : home[k][1], l = s ? Math.max(1, Math.hypot(s.x, s.y)) : 1;
    c.globalAlpha = s ? 1 : .55; c.fillStyle = '#1d123655'; ell(x, y, REACH + 4); c.fill(); c.strokeStyle = '#ffffff90'; c.lineWidth = 2.5; c.stroke();
    ell(x + (s ? s.x / l * REACH : 0), y + (s ? s.y / l * REACH : 0), 21); c.fillStyle = k === 'aim' ? '#d9a441' : '#f2ecff'; c.fill(); c.globalAlpha = 1;
  }
}
onRoom(); requestAnimationFrame(frame);
// Mostra a tela só com as fontes prontas, para os botões não mudarem de lugar sob o dedo.
Promise.race([Promise.all([...document.fonts].map(f => f.load())), new Promise(ok => setTimeout(ok, 1500))]).catch(() => {}).then(() => body.classList.remove('loading'));
