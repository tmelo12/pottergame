import { W, H, CELL, COLS, MAX_PLAYERS, HOUSES, PETS, ITEMS, EVENTS, THEMES } from './shared.js';
import * as art from './art.js';
import { Stage, REACH, calm, clamp, ell, fog, pad } from './stage.js';
import { Ahead, Spells } from './predict.js';
import { collide } from './walk.js';
import * as som from './audio.js';
const { play, unlock } = som;

const $ = s => document.querySelector(s), body = document.body, root = document.documentElement;
const cv = $('#game'), c = cv.getContext('2d', { alpha: false }), SKY = 56;   // SKY: folga acima do salão para nomes e chapéus
let ws, me = 0, token = sessionStorage.token, myName = '', room = null, snaps = [], urls = [];
let shake = 0, full = false, retry = 0, seed = 0, heard = { heart: 0 }, lobbyAt = 0, beats = [], touch = matchMedia('(pointer:coarse)').matches, hudTop = 0;
const hall = new Stage(c, id => (id === me ? 'Você' : name(id)), () => play('step', { theme: hall.theme }));
const svg = (h, cls = '') => `<svg viewBox="0 0 24 24" class="${cls}" aria-hidden="true"><path d="${HOUSES[h].icon}" fill="${HOUSES[h].color}"/></svg>`;
const el = (tag, text) => { const e = document.createElement(tag); if (text != null) e.textContent = text; return e; };
const playing = () => room?.phase === 'play', live = () => playing() || room?.phase === 'ready';   // live: também na contagem
const buzz = ms => { if (touch && !calm) navigator.vibrate?.(ms); };

function setTheme(id) { if (id !== hall.theme) hall.setFloor(id, touch ? 1.5 : 2); }
setTheme('relogio');
function setMap(m) {
  setTheme(m.theme); hall.reset(Uint8Array.from(m.grid, Number)); snaps = []; ahead.clear(); spells.clear(); glide.clear(); cam.s = 0; heard = { heart: 0 };
  seed = hall.grid.reduce((a, v, i) => (v === 1 ? (a * 31 + i) % 9973 : a), 7);
}

// ---------- conexão ----------
let got = 0, acked = 0, silent = 0;   // última mensagem de estado recebida, última confirmada, e há quantas conferências não chega nada
function connect() {
  clearTimeout(retry); got = acked = silent = 0;
  const old = ws, sock = ws = new WebSocket((location.protocol === 'https:' ? 'wss://' : 'ws://') + location.host); old?.close();
  ws.onopen = () => { sock.send(JSON.stringify({ t: 'join', name: myName, token })); $('#error').textContent = ''; };
  ws.onmessage = e => {
    if (sock !== ws) return;
    const m = JSON.parse(e.data); silent = 0;
    if (m.t === 'you') { me = hall.me = m.id; token = sessionStorage.token = m.token; urls = m.urls; full = false; beats = []; lobbyTime(m.time); }
    if (m.t === 'c') lobbyTime(m.time);
    if (m.t === 'full') { full = true; $('#error').textContent = 'O salão já tem seis magos. Espere alguém sair e tente de novo.'; ws.close(); }
    if (m.t === 'map') setMap(m);
    if (m.t === 'room') { const was = room?.phase; room = m; onRoom(was); }
    if (m.t === 's') {
      m.at = performance.now(); snaps.push(m); if (snaps.length > 40) snaps.shift(); syncClock();
      // O servidor só manda mais quando sabe que estas chegaram. Quem joga confirma junto com os comandos.
      got = m.q; if (got - acked > 2) send({ t: 'k', q: acked = got });
      m.ev.forEach(onEvent); if (live()) ahead.fix(m, me, hall.grid, m.at); hud(m);
    }
  };
  ws.onclose = e => {
    if (sock !== ws) return;
    snaps = []; som.music(null);
    if (full || e.code === 4001) {
      if (!full) $('#error').textContent = 'Você entrou por outra aba. Esta aqui foi desconectada.';
      room = null; onRoom(); return;
    }
    toast('Conexão perdida. Tentando voltar…', 3000);
    retry = setTimeout(connect, 1200);
  };
}
// Quando o Wi-Fi some por instantes, a conexão antiga demora a perceber que ele voltou. Uma conexão nova volta antes.
setInterval(() => {
  if (!room || document.hidden || ws.readyState === 3) { silent = 0; return; }
  if (++silent < (room.phase === 'lobby' ? 14 : 6)) return;
  toast('Conexão oscilando. Tentando voltar…', 2500); connect();
}, 300);
// A amostra que chegou mais rápido é a que melhor acerta o relógio.
function lobbyTime(t) { beats.push(performance.now() - t * 1000); if (beats.length > 8) beats.shift(); lobbyAt = Math.min(...beats); }
const send = m => { if (ws?.readyState === 1) ws.send(JSON.stringify(m)); };
document.addEventListener('visibilitychange', () => { letGo(); steer(); if (!document.hidden && room && ws?.readyState === 3) connect(); });

// Relógio do servidor: o atraso de exibição dos rivais cresce sozinho quando o Wi-Fi oscila.
// at: o instante em que eles aparecem. seen: quando a tela foi montada pela última vez.
const sync = { off: null, delay: 50, at: null, seen: 0 };
function syncClock() {
  const late = snaps.filter(s => s.c !== 0).map(s => s.at - s.c * 1000).sort((a, b) => a - b);
  if (late.length < 2) { sync.off = sync.at = null; return; }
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
document.addEventListener('click', e => { if (e.target.closest('button')) { play('ui'); if (live()) document.activeElement?.blur(); } });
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

$('#lobby').addEventListener('scroll', () => body.classList.toggle('reading', $('#lobby').scrollTop > 40), { passive: true });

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
  const reopened = lobby && $('#lobby').hidden;
  $('#lobby').hidden = !lobby; if (reopened) $('#lobby').scrollTop = 0;
  body.classList.toggle('inlobby', lobby); body.classList.toggle('playing', phase === 'play');
  $('#back').textContent = room ? 'Voltar ao salão' : 'Entrar no salão';
  $('#join').hidden = !!room; $('#room').hidden = !room; $('#pitch').hidden = !!room;
  $('#skills').hidden = !(live() && mine?.inMatch);
  $('#results').hidden = phase !== 'over'; $('#reveal').hidden = phase !== 'reveal';
  body.classList.toggle('ready', phase === 'ready');
  if (phase !== 'play') { $('#banner').hidden = true; som.mood(18000); }
  if (!live()) { letGo(); face.hidden = true; }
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
  if (phase === 'ready' && was !== 'ready') { snaps = snaps.slice(-1); number = 0; begun = false; place.textContent = THEMES[hall.theme].name; }
  if (phase === 'play' && was !== 'ready' && was !== 'play') toast(THEMES[hall.theme].name, 2200);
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

// ---------- contagem ----------
// Um relógio pequeno dá uma volta por segundo, de 3 até valer. Todos já se veem no salão, mas ninguém anda.
const face = el('div'), digit = el('strong'), hand = el('i'), place = el('span'); face.id = 'count'; face.hidden = true; face.append(hand, digit, place); $('#stage').append(face);
let number = 0, begun = true, faceT;
function countdown(p, r) {
  if (room.phase !== 'ready' || sync.off === null) return;
  const left = -(ahead.me ? ahead.c : (performance.now() - sync.off) / 1000), n = Math.min(3, Math.ceil(left));
  if (n < 1) { begin(); return; }
  if (n !== number) {
    number = n; clearTimeout(faceT); digit.textContent = n; face.className = ''; face.hidden = false; play('count');
    // No meio da tela no computador, no alto no celular. Se ali ficar em cima do seu mago, troca.
    const space = up => { face.classList.toggle('up', up); const f = face.getBoundingClientRect(); return p ? Math.hypot(r.left + view.x + p.x * view.s - f.x - f.width / 2, r.top + view.y + p.y * view.s - f.y - f.height / 2) - f.width / 2 : 999; };
    const other = space(!touch); if (space(touch) < Math.min(90, other)) space(!touch);
  }
  hand.style.rotate = `${(1 - (left % 1 || 1)) * 360}deg`;
  if (!p) return;
  // Um anel na cor da sua casa se fecha sobre você a cada segundo.
  const k = calm ? .12 : (left % 1) ** 2; c.save(); c.globalAlpha = 1 - k * .7; c.strokeStyle = HOUSES[p.h].color; c.lineWidth = 6; ell(c, p.x, p.y - 8, 44 + k * 130); c.stroke(); c.restore();
}
function begin() {
  if (begun) return;
  begun = true; play('go'); if (face.hidden) return;
  digit.textContent = 'Valendo!'; face.classList.add('go'); faceT = setTimeout(() => { face.hidden = true; }, 900);
}

let toastT;
function toast(s, ms = 2600) { $('#toast').textContent = s; $('#toast').classList.add('on'); clearTimeout(toastT); toastT = setTimeout(() => $('#toast').classList.remove('on'), ms); }

// Escreve na página só o que mudou: cada escrita faz o navegador recalcular a tela.
const written = new WeakMap();
function put(e, key, value, write) { const w = written.get(e) ?? {}; if (w[key] === value) return; w[key] = value; written.set(e, w); write(e, value); }
const text = (e, v) => put(e, 'text', v, () => { e.textContent = v; });
const bars = Object.fromEntries(['rune', 'dash', 'grand'].map(k => [k, $(`#skills [data-k=${k}]`)]));
const plates = new Map();
function hud(s) {
  if (!room || room.phase === 'lobby') return;
  const box = $('#plates');
  if (box.children.length !== s.p.length || s.p.some(p => !plates.get(p.id)?.isConnected)) {
    box.replaceChildren(); plates.clear();
    for (const p of s.p) {
      const d = el('div'); d.className = 'plate' + (p.id === me ? ' me' : ''); d.innerHTML = svg(p.h) + '<span class="n"></span><span class="star">★</span><div class="bar"><i></i></div>';
      d.querySelector('.n').textContent = name(p.id); d.life = d.querySelector('i'); d.life.style.background = HOUSES[p.h].color;
      d.star = d.querySelector('.star'); d.star.title = 'Grande feitiço disponível'; plates.set(p.id, d); box.append(d);
    }
  }
  for (const p of s.p) {
    const d = plates.get(p.id);
    put(d, 'state', `${p.al} ${p.al && p.hp < 30}`, () => { d.classList.toggle('dead', !p.al); d.classList.toggle('low', p.al && p.hp < 30); });
    put(d.life, 'left', p.hp / p.m, (e, v) => { e.style.transform = `scaleX(${v})`; }); put(d.star, 'on', !!p.g, (e, v) => { e.style.visibility = v ? '' : 'hidden'; });
    if (p.id === me) {
      const off = !(p.al && live()); if ($('#skills').hidden !== off) $('#skills').hidden = off;
      const set = (k, v) => put(bars[k], 'wait', Math.ceil(Math.min(1, v) * 30) / 30, (e, v) => { e.querySelector('i').style.transform = `scaleX(${v})`; });
      set('rune', p.cr / 2.2); set('dash', (ahead.me ? Math.max(0, ahead.me.dashAt - ahead.c) : p.cd) / (p.h === 'vento' ? 1.6 : 2.5));
      put(bars.grand, 'spent', !p.g, (e, v) => e.classList.toggle('spent', v));
    }
  }
  score(s);
  const b = $('#banner'), e = s.e, show = playing() && !!(e || (s.c > 88 && s.c < 95));
  if (b.hidden === show) b.hidden = !show;
  if (show) {
    text(b.firstElementChild, e ? EVENTS[e.type].name : 'O salão está desabando');
    text(b.lastElementChild, e ? (e.on ? EVENTS[e.type].text : `Começa em ${Math.ceil(e.left)}`) : 'Corra para o centro');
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
// O seu impulso e o seu feitiço soam na hora. O aviso do servidor, que chega depois, não repete.
const early = { dash: [], fire: [] }, soon = k => { early[k] = early[k].filter(t => performance.now() - t < 1000); return early[k]; };
const spells = new Spells(), ahead = new Ahead(
  p => { soon('dash').push(performance.now()); play('dash', { x: p.x, y: p.y, mine: true }); hall.event({ k: 'dash', x: p.x, y: p.y }); },
  (p, c) => { soon('fire').push(performance.now()); play('fire', { h: p.house, x: p.x, y: p.y, mine: true }); spells.cast(p, c); });
function onEvent(e) {
  if (e.k === 'go') { begin(); return; }
  if (e.id === me && early[e.k] && soon(e.k).shift()) return;
  if (e.k !== 'over') play(e.k, { ...e, h: e.h ?? room?.players.find(p => p.id === e.id)?.house, mine: !!e.id && e.id === me });
  hall.event(e);
  if (e.k === 'hit' && e.id === me) { shake = Math.max(shake, 7); buzz(35); }
  if (e.k === 'boom') shake = Math.max(shake, 5);
  if (e.k === 'grand') { shake = 12; toast(`${name(e.id)} lançou ${HOUSES[e.h].grand}`); }
  if (e.k === 'take' && e.id === me) { const i = PETS[e.type] ?? ITEMS[e.type]; toast(`${i.name}: ${i.text}`); }
  if (e.k === 'hex' && e.id === me) toast('Uma gralha embaralhou seus passos');
  if (e.k === 'ko') { toast(e.by ? `${name(e.by)} eliminou ${name(e.id)}` : `${name(e.id)} caiu`); if (e.id === me) { buzz([60, 40, 140]); watch = e.by; } }
}

// ---------- controles ----------
const keys = new Set(), stick = { move: null, aim: null };
let mouse = null, firing = false, aim = 0, tapUntil = 0;
const cam = { x: W / 2, y: H / 2, s: 0 };
let view = hall.view, watch = 0;
function letGo() { keys.clear(); firing = false; stick.move = stick.aim = null; }
addEventListener('blur', () => { letGo(); steer(); });
addEventListener('keydown', e => {
  if (e.target.id === 'name' || (e.target.type === 'range' && e.code.startsWith('Arrow')) || e.ctrlKey || e.metaKey || e.altKey) return;
  if (e.code === 'Escape') soundPanel(false);
  if (e.code === 'KeyF' && !e.repeat) toggleFull();
  if (e.code === 'KeyM' && !e.repeat) { som.setVolume('mudo', !som.volume.mudo); toast(som.volume.mudo ? 'Som desligado' : 'Som ligado', 1200); tools(); }
  if (!live()) return;
  if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) e.preventDefault();
  keys.add(e.code);
  if (!e.repeat) steer({ KeyE: 'rune', Space: 'dash', ShiftLeft: 'dash', KeyQ: 'grand' }[e.code]);
});
addEventListener('keyup', e => { keys.delete(e.code); steer(); });
for (const t of ['contextmenu', 'dblclick']) cv.addEventListener(t, e => e.preventDefault());
cv.addEventListener('pointerdown', e => {
  unlock(); if (document.activeElement !== body) document.activeElement?.blur();
  try { cv.setPointerCapture(e.pointerId); } catch { /* ponteiro já solto */ }
  if (e.pointerType === 'touch') {
    e.preventDefault();
    const k = e.clientX < innerWidth * .45 ? 'move' : 'aim';
    stick[k] ??= { id: e.pointerId, ox: e.clientX, oy: e.clientY, x: 0, y: 0, t0: performance.now(), moved: false };
  } else if (e.button === 0) { firing = true; steer(); } else if (e.button === 2) steer('rune');
});
addEventListener('pointermove', e => {
  if (e.pointerType !== 'touch') { mouse = { x: e.clientX, y: e.clientY }; return; }
  for (const s of [stick.move, stick.aim]) if (s?.id === e.pointerId) {
    let dx = e.clientX - s.ox, dy = e.clientY - s.oy; const d = Math.hypot(dx, dy), far = REACH * 1.35;
    // A base acompanha o dedo, assim inverter a direção é imediato.
    if (d > far) { s.ox += dx * (1 - far / d); s.oy += dy * (1 - far / d); dx = e.clientX - s.ox; dy = e.clientY - s.oy; }
    s.x = dx / REACH; s.y = dy / REACH; if (Math.hypot(s.x, s.y) > .3) s.moved = true;
    if (performance.now() - sentAt > 18) steer();
  }
});
function release(e) {
  for (const k in stick) if (stick[k]?.id === e.pointerId) {
    if (k === 'aim' && !stick.aim.moved && performance.now() - stick.aim.t0 < 220) tapUntil = performance.now() + 160;
    stick[k] = null;
  }
  if (e.pointerType !== 'touch' && e.button !== 2) firing = false;
  steer();
}
addEventListener('pointerup', release); addEventListener('pointercancel', release);
document.querySelectorAll('#skills button').forEach(b => b.addEventListener('pointerdown', e => { e.preventDefault(); if (b.dataset.k !== 'fire') { steer(b.dataset.k); buzz(12); } }));

const clear = (a, b) => {
  const n = Math.ceil(Math.hypot(a.x - b.x, a.y - b.y) / 14);
  for (let i = 1; i < n; i++) if (hall.grid[Math.floor((a.y + (b.y - a.y) * i / n) / CELL) * COLS + Math.floor((a.x + (b.x - a.x) * i / n) / CELL)]) return false;
  return true;
};
// No toque, segurar sem arrastar mira sozinho no rival visível mais próximo.
function autoAim(S, p) {
  const reach = fog(S, p) || 560, foe = S.p.filter(q => q.al && q.id !== me && !q.fx.veu)
    .map(q => ({ q, d: Math.hypot(q.x - p.x, q.y - p.y) })).filter(o => o.d < reach && clear(p, o.q)).sort((a, b) => a.d - b.d)[0]?.q;
  return foe ? Math.atan2(foe.y - p.y, foe.x - p.x) : null;
}
const point = p => Math.atan2((mouse.y - rect.top - view.y) / view.s - p.y, (mouse.x - rect.left - view.x) / view.s - p.x);
// O comando sai na hora em que muda. Sem mudança, segue saindo 40 vezes por segundo, o que também não deixa o Wi-Fi do
// celular entrar em repouso. k: runa, impulso ou grande feitiço.
let sentAt = 0, turn = 0;
function steer(k) {
  const S = snaps.at(-1), q = S?.p.find(q => q.id === me && q.al);
  if (!live() || !q) return;
  const p = { ...q, ...ahead.spot(performance.now()) };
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
  } else if (mouse) aim = point(p);
  const i = { n: ++turn, dx, dy, a: aim, f, k, c: ahead.lag === null ? undefined : Math.round(ahead.c * 1000) / 1000 }; sentAt = performance.now();
  send({ t: 'i', ...i, q: acked = got }); ahead.sent(i, sentAt);
}
setInterval(() => { if (performance.now() - sentAt > 18) steer(); }, 1000 / 40);

// ---------- câmera ----------
// Em tela grande aparece o salão inteiro. Em tela pequena a câmera chega perto e segue o seu mago.
function aimCamera(r, S, dt, dpr) {
  const top = touch ? hudTop : 0, h = r.height - top, fit = Math.min(r.width / W, h / (H + SKY));
  let p = S?.p.find(q => q.id === me && q.al);
  if (!p && S && fit < .4) {
    // Quem caiu ou só assiste numa tela pequena acompanha um mago vivo, de preferência quem o derrubou.
    p = S.p.find(q => q.id === watch && q.al) ?? S.p.filter(q => q.al).sort((a, b) => b.hp - a.hp)[0];
    watch = p?.id ?? 0;
  }
  const want = p && room.phase !== 'over' ? Math.max(fit, Math.min(.62, Math.min(r.width, h) / 600)) : fit;
  const first = !cam.s, k = first ? 1 : 1 - Math.exp(-dt * 7);
  cam.s += (want - cam.s) * k; hall.quick = Math.max(want, fit) * dpr;
  const s = cam.s, edge = touch ? 300 : 40;
  const axis = (v, half, lo, hi) => (half * 2 >= hi - lo - 1 ? (lo + hi) / 2 : clamp(v, lo + half - edge, hi - half + edge));
  const tx = axis(p?.x ?? W / 2, r.width / 2 / s, 0, W), ty = axis(p?.y ?? H / 2, h / 2 / s, -SKY, H), j = first ? 1 : 1 - Math.exp(-dt * 10);
  cam.x += (tx - cam.x) * j; cam.y += (ty - cam.y) * j; som.listen(p?.x ?? cam.x, p?.y ?? cam.y);
  view = hall.view = { s, x: r.width / 2 - cam.x * s, y: top + h / 2 - cam.y * s };
}

// ---------- desenho ----------
// Os rivais aparecem um instante no passado, entre duas notícias, para andar macio. O seu mago e o que o ameaça aparecem no
// presente: o que você vê encostar em você é o que o servidor vai decidir.
const glide = new Map();   // onde cada mago estava no último quadro
function sample() {
  const n = snaps.at(-1), o = snaps.at(-2), now = performance.now();
  if (!n) return null;
  const gap = Math.min(.25, (now - sync.seen) / 1000), still = sync.off === null || n.c === o?.c, own = live() ? ahead.spot(now) : null; sync.seen = now;
  if (still) sync.at = null;
  else {
    // O instante dos rivais corre um pouco mais ou menos até se acertar, e nunca volta atrás.
    const want = (now - sync.off - sync.delay) / 1000;
    sync.at = sync.at === null || Math.abs(want - sync.at) > .3 ? want : sync.at + gap * (1 + clamp((want - sync.at) * 5, -.4, .4));
  }
  const at = sync.at ?? n.c; let i = snaps.length - 1; while (i > 0 && snaps[i].c > at) i--;
  if (!still && i && i === snaps.length - 1) i--;
  // Faltou notícia: eles seguem na mesma direção, cada vez mais devagar, por no máximo 0,2 s.
  const A = snaps[i], B = snaps[i + 1] ?? A, late = at - B.c, k = A === B ? 1 : Math.max(0, (late > 0 ? B.c + .2 * (1 - Math.exp(-late / .2)) : at) - A.c) / (B.c - A.c || 1), mix = (a, b, k) => a + (b - a) * k;
  const p = n.p.map(p => {
    if (own && p.id === me) { glide.set(me, { ...own, ex: 0, ey: 0 }); return { ...p, ...own, inv: own.inv || p.inv, a: mouse && !touch ? point(own) : aim }; }
    const a = A.p.find(q => q.id === p.id) ?? p, b = B.p.find(q => q.id === p.id) ?? p, d = Math.hypot(a.x - b.x, a.y - b.y), j = d > 150 ? 1 : k > 1 ? 1 + Math.min(k - 1, 41 / (d || 1)) : k;
    const q = { x: mix(a.x, b.x, j), y: mix(a.y, b.y, j) }; if (j > 1) collide(hall.grid, q, 15);
    // Notícia atrasada não pode dar tranco: a diferença some aos poucos.
    const g = glide.get(p.id) ?? { ...q, ex: 0, ey: 0 }, jump = Math.hypot(q.x - g.x, q.y - g.y), fade = Math.exp(-gap * 8);
    if (jump > 150) g.ex = g.ey = 0; else if (jump > 700 * gap + 1) { g.ex += g.x - q.x; g.ey += g.y - q.y; }
    g.ex *= fade; g.ey *= fade; g.x = q.x; g.y = q.y; glide.set(p.id, g); return { ...p, x: q.x + g.ex, y: q.y + g.ey };
  });
  const lead = still ? 0 : (own ? ahead.c : at) - n.c;
  const b = own ? spells.list(n, o, ahead.c, now, hall.grid, p, p.find(q => q.id === me).h)
    : B.b.map(b => { const a = A.b.find(q => q[0] === b[0]), j = Math.min(k, 1); return a ? [b[0], mix(a[1], b[1], j), mix(a[2], b[2], j), ...b.slice(3)] : b; });
  return { ...n, p, b, w: n.w.map(([id, x, y, r]) => [id, x, y, Math.max(0, r + 400 * lead)]), e: n.e?.on && n.e.type === 'ponteiro' ? { ...n.e, a: n.e.a + .85 * lead } : n.e };
}

// Perguntar tamanhos e margens a cada quadro obriga o navegador a recalcular a página.
const css = getComputedStyle(root), inset = {}; let rect;
function measure() { rect = cv.getBoundingClientRect(); for (const k of ['sl', 'sr', 'sb']) inset[k] = parseFloat(css.getPropertyValue('--' + k)) || 0; }
measure(); new ResizeObserver(measure).observe(cv); addEventListener('resize', measure);

// Aparelho lento: menos nitidez e menos faíscas em vez de travar. Conta tempo, não quadros, para agir também em quem mal desenha.
let prev = performance.now(), sharp = 2;
const pace = { all: 0, slow: 0, n: 0, late: 0 };
function adapt(raw) {
  if (!live() || raw > 1) return;   // mais de um segundo parado é troca de aba, não lentidão
  pace.all += raw; pace.n++; if (raw > .027) { pace.slow += raw; pace.late++; }
  if (pace.all < 1.2) return;
  // Um engasgo isolado não conta: precisam ser vários quadros lentos seguidos.
  if (pace.late > 3 && pace.slow > pace.all * .7) {
    const each = pace.all / pace.n; if (sharp > 1) sharp = each < .05 ? sharp - .5 : 1; else if (each > .04) sharp = .75;
    hall.sparks = Math.min(hall.sparks, sharp > 1 ? .7 : .4);
  }
  pace.all = pace.slow = pace.n = pace.late = 0;
}
let still = '', away = 0;
const renew = () => { art.forget(); still = ''; if (!$('#lobby').hidden) seats(); };
cv.addEventListener('contextrestored', renew);
// Nem todo navegador avisa que perdeu as imagens: depois de um tempo fora, refaz por garantia.
document.addEventListener('visibilitychange', () => { if (document.hidden) away = performance.now(); else if (performance.now() - away > 15000) renew(); else still = ''; });
function frame(now) {
  requestAnimationFrame(frame);
  // Em celular de 120 Hz, desenhar um quadro sim e outro não economiza bateria e evita esquentar.
  if (touch && now - prev < 10) return;
  const raw = (now - prev) / 1000, dt = Math.min(.05, raw), t = now / 1000; prev = now; adapt(raw);
  const r = rect, dpr = Math.min(sharp, devicePixelRatio || 1), w = Math.round(r.width * dpr), h = Math.round(r.height * dpr);
  if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; }
  const S = room && room.phase !== 'lobby' ? sample() : null;
  aimCamera(r, S, dt, dpr);
  // Sem partida, o salão fica parado atrás da tela de entrada: um desenho basta.
  const pose = S ? '' : [w, h, hall.theme, view.s.toFixed(4), view.x.toFixed(1), view.y.toFixed(1)].join(); if (pose && pose === still) return; still = pose;
  c.setTransform(dpr, 0, 0, dpr, 0, 0); c.fillStyle = '#1d1236'; c.fillRect(0, 0, r.width, r.height);
  c.save(); c.translate(view.x, view.y); c.scale(view.s, view.s);
  if (shake > .3) { if (!calm) c.translate((Math.random() - .5) * shake, (Math.random() - .5) * shake); shake *= Math.exp(-dt * 9); }
  hall.guide = touch && stick.aim ? aim : null;
  hall.draw(S, t, dt, r.width, r.height);
  if (S && playing()) hall.veil(S, t);
  if (S) countdown(S.p.find(q => q.id === me && q.al), r);
  c.restore();
  if (S && live()) { markers(S, r); if (touch) sticks(S, r); }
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
    c.save(); c.translate(cx + dx * k, cy + dy * k); art.marker(c, Math.atan2(dy, dx), col, icon, hall.part); c.restore();
  };
  if (Math.hypot((p.x - W / 2) / (W / 2), (p.y - H / 2) / (H / 2)) > S.safe) mark(W / 2, H / 2, '#ff6a5e');
  if (!fog(S, p)) for (const q of S.p) if (q.al && q.id !== me && !q.fx.veu) mark(q.x, q.y - 20, HOUSES[q.h].color, art.iconPath[q.h]);
}
function sticks(S, r) {
  if (!S.p.some(q => q.id === me && q.al)) return;
  const home = { move: [92 + inset.sl, r.height - 92 - inset.sb], aim: [r.width - 92 - inset.sr, r.height - 92 - inset.sb] };
  for (const k in stick) {
    const s = stick[k];
    pad(c, s ? s.ox - r.left : home[k][0], s ? s.oy - r.top : home[k][1], s?.x ?? 0, s?.y ?? 0, k === 'aim' ? '#d9a441' : '#f2ecff', !!s, hall.part);
  }
}
onRoom(); requestAnimationFrame(frame);
// Mostra a tela só com as fontes prontas, para os botões não mudarem de lugar sob o dedo.
Promise.race([Promise.all([...document.fonts].map(f => f.load())), new Promise(ok => setTimeout(ok, 1500))]).catch(() => {}).then(() => body.classList.remove('loading'));
