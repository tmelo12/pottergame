import { W, H, CELL, COLS, MAX_PLAYERS, HOUSES, PETS, ITEMS, EVENTS, THEMES, TEAMS, BOLT, boltRange } from './shared.js';
import * as art from './art.js';
import { Stage, REACH, calm, clamp, ell, fog, pad } from './stage.js';
import * as som from './audio.js';
import { aimCamera as frameCamera } from './camera.js';
const { play, unlock } = som;

const $ = s => document.querySelector(s), body = document.body, root = document.documentElement;
const cv = $('#game'), c = cv.getContext('2d'), SKY = 56;   // SKY: folga acima do salão para nomes e chapéus
let ws, me = 0, token = sessionStorage.token, myName = '', room = null, snaps = [], urls = [];
let shake = 0, full = false, retry = 0, seed = 0, heard = { heart: 0 }, lobbyAt = 0, beats = [], touch = matchMedia('(pointer:coarse)').matches, hudTop = 0;
const hall = new Stage(c, id => (id === me ? 'Você' : name(id)), () => play('step', { theme: hall.theme }));
const svg = (h, cls = '') => `<svg viewBox="0 0 24 24" class="${cls}" aria-hidden="true"><path d="${HOUSES[h].icon}" fill="${HOUSES[h].color}"/></svg>`;
const teamSvg = (t, cls = '') => `<svg viewBox="0 0 24 24" class="${cls}" aria-hidden="true"><path d="${TEAMS[t].icon}" fill="${TEAMS[t].color}" fill-rule="evenodd"/></svg>`;
const el = (tag, text) => { const e = document.createElement(tag); if (text != null) e.textContent = text; return e; };
const playing = () => room?.phase === 'play';
const buzz = ms => { if (touch && !calm) navigator.vibrate?.(ms); };

function setTheme(id) { if (id !== hall.theme) hall.setFloor(id, touch ? 1.5 : 2); }
setTheme('relogio');
function setMap(m) {
  setTheme(m.theme); hall.reset(Uint8Array.from(m.grid, Number)); snaps = []; cam.s = 0; heard = { heart: 0 };
  seed = hall.grid.reduce((a, v, i) => (v === 1 ? (a * 31 + i) % 9973 : a), 7);
}

// ---------- conexão ----------
function connect() {
  clearTimeout(retry);
  // Cada conexão só responde enquanto for a atual: depois de sair da sala, a antiga não volta a mexer na tela.
  const sock = ws = new WebSocket((location.protocol === 'https:' ? 'wss://' : 'ws://') + location.host);
  ws.onopen = () => { sock.send(JSON.stringify({ t: 'join', name: myName, token })); $('#error').textContent = ''; };
  ws.onmessage = e => {
    if (sock !== ws) return;
    const m = JSON.parse(e.data);
    if (m.t === 'you') { me = hall.me = m.id; token = sessionStorage.token = m.token; urls = m.urls; full = false; beats = []; lobbyTime(m.time); }
    if (m.t === 'c') lobbyTime(m.time);
    if (m.t === 'full') { full = true; $('#error').textContent = 'O salão já tem seis magos. Espere alguém sair e tente de novo.'; ws.close(); }
    if (m.t === 'map') setMap(m);
    if (m.t === 'room') { const was = room?.phase; room = m; onRoom(was); }
    if (m.t === 's') { m.at = performance.now(); snaps.push(m); if (snaps.length > 40) snaps.shift(); syncClock(); m.ev.forEach(onEvent); countdown(m); hud(m); }
  };
  ws.onclose = e => {
    if (sock !== ws) return;
    snaps = []; som.music(null); hideCount();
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
// Sair da sala: o servidor libera o lugar e a ficha de reconexão é esquecida, para a próxima entrada ser nova.
function leave() {
  if ($('#confirm').open) $('#confirm').close();
  clearTimeout(retry); token = undefined; delete sessionStorage.token;
  const old = ws; ws = null;
  if (old?.readyState === 1) { old.send(JSON.stringify({ t: 'leave' })); setTimeout(() => old.readyState < 2 && old.close(), 1500); }
  else old?.close();
  room = null; me = hall.me = 0; snaps = []; full = false; som.music(null);
  $('#error').textContent = ''; onRoom(); toast('Você saiu da sala.');
}
// No meio do duelo pede confirmação, porque sair conta como eliminação.
function quit() {
  const mine = room?.players.find(p => p.id === me);
  const alive = room?.phase === 'reveal' || room?.phase === 'count' || (room?.phase === 'play' && snaps.at(-1)?.p.find(q => q.id === me)?.al);
  if (!mine?.inMatch || !alive) { leave(); return; }
  letGo(); soundPanel(false); $('#confirm').showModal();
}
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
$('#leave').onclick = leave;
$('#quit').onclick = quit;
$('#quitYes').onclick = leave;
$('#quitNo').onclick = () => $('#confirm').close();
$('#confirm').addEventListener('click', e => { if (e.target === $('#confirm')) $('#confirm').close(); });
$('#shuffle').onclick = () => send({ t: 'shuffle' });
$('#mode').onclick = e => { const b = e.target.closest('button'); if (b) send({ t: 'mode', mode: b.dataset.mode, size: Number(b.dataset.size) || undefined }); };
$('#teams').onclick = e => { const b = e.target.closest('button'); if (b && !b.disabled) send({ t: 'team', n: Number(b.dataset.team) }); };

$('#lobby').addEventListener('scroll', () => body.classList.toggle('reading', $('#lobby').scrollTop > 40), { passive: true });

const teams = () => room?.mode === 'times';
function seats() {
  const ol = $('#seats'); ol.replaceChildren();
  // Nos times, os colegas sentam lado a lado; quem ainda não escolheu fica por último.
  const list = teams() ? [...room.players].sort((a, b) => (a.team || 9) - (b.team || 9)) : room?.players ?? [];
  for (let i = 0; i < MAX_PLAYERS; i++) {
    const p = list[i], li = el('li'), k = el('canvas'); k.width = 300; k.height = 270;
    const x = k.getContext('2d'); x.translate(150, 225); x.scale(3, 3); art.wizard(x, { a: .5, t: 1, seed: p?.id ?? 0, house: null });
    if (!p) li.className = 'empty';
    li.append(k, el('strong', p?.name ?? 'Lugar vago'),
      el('span', !p ? '' : (p.id === me ? 'Você' : p.bot ? 'Autômato' : p.on ? 'Pronto' : 'Reconectando') + (p.wins ? `, ${p.wins} ${p.wins > 1 ? 'vitórias' : 'vitória'}` : '')));
    if (p && teams()) {
      const tag = el('em');
      if (p.team) { li.classList.add('tm'); li.style.setProperty('--team', TEAMS[p.team].color); tag.innerHTML = teamSvg(p.team); tag.append(TEAMS[p.team].name); }
      else tag.textContent = 'Sorteio decide';
      li.append(tag);
    }
    ol.append(li);
  }
}

// Ranking da sala: vitórias de cada mago desde que entrou. Empates dividem a posição.
const wins = n => `${n} ${n === 1 ? 'vitória' : 'vitórias'}`;
function ranking(ol, won = []) {
  const list = [...(room?.players ?? [])].sort((a, b) => b.wins - a.wins || a.id - b.id);
  ol.replaceChildren(...list.map(p => {
    const li = el('li'), pos = list.findIndex(q => q.wins === p.wins) + 1;
    li.className = (p.id === me ? 'me ' : '') + (won.includes(p.id) ? 'won' : '');
    li.append(el('b', pos + 'º'), el('span', p.id === me ? `${p.name} (você)` : p.name), el('em', wins(p.wins)));
    return li;
  }));
  return list.some(p => p.wins);
}

function modes(host) {
  const t = teams(), size = room.size, mine = room.players.find(p => p.id === me);
  for (const b of $('#mode').children) b.setAttribute('aria-pressed', b.dataset.mode === room.mode && (!t || Number(b.dataset.size) === size));
  $('#mode').hidden = !host;
  const name = t ? `Times de ${size}` : 'Todos contra todos';
  $('#modeNote').textContent = host ? (t ? 'Feitiços não ferem os colegas. Vence o time que ainda tiver alguém de pé.' : '')
    : `Modo: ${name}. ${room.players.find(p => p.id === room.host)?.name ?? 'O anfitrião'} escolhe o modo.`;
  $('#teamLabel').hidden = $('#teams').hidden = !t; $('#shuffle').hidden = !t;
  if (!t) return;
  const box = $('#teams'); box.replaceChildren();
  for (let n = 1; n <= MAX_PLAYERS / size; n++) {
    const b = el('button'), count = room.players.filter(p => p.team === n).length, here = mine?.team === n;
    b.type = 'button'; b.className = 'quiet'; b.dataset.team = n; b.style.setProperty('--team', TEAMS[n].color);
    b.innerHTML = teamSvg(n); b.append(`${TEAMS[n].name} ${count}/${size}`);
    b.setAttribute('aria-pressed', here); b.disabled = !here && count >= size;
    box.append(b);
  }
  const any = el('button', 'Tanto faz'); any.type = 'button'; any.className = 'quiet'; any.dataset.team = 0; any.setAttribute('aria-pressed', !mine?.team);
  box.append(any);
}

let crowd = 0;
function onRoom(was) {
  const phase = room?.phase, mine = room?.players.find(p => p.id === me), lobby = !room || phase === 'lobby';
  const reopened = lobby && $('#lobby').hidden;
  $('#lobby').hidden = !lobby; if (reopened) $('#lobby').scrollTop = 0;
  body.classList.toggle('inlobby', lobby); body.classList.toggle('playing', phase === 'play');
  $('#back').textContent = $('#top span').textContent = room ? 'Voltar ao salão' : 'Entrar no salão';
  $('#join').hidden = !!room; $('#room').hidden = !room; $('#pitch').hidden = !!room;
  $('#skills').hidden = !(phase === 'play' && mine?.inMatch);
  $('#quit').hidden = lobby; if (lobby && $('#confirm').open) $('#confirm').close();
  $('#results').hidden = phase !== 'over'; $('#reveal').hidden = phase !== 'reveal';
  if (phase !== 'count' && !(phase === 'play' && goT)) hideCount();   // o "Já!" pode ainda estar na tela
  if (phase !== 'play') { $('#banner').hidden = true; letGo(); som.mood(18000); }
  if (phase === 'lobby') som.music('lobby', () => (performance.now() - lobbyAt) / 1000);
  else if (phase === 'play') som.music('duelo', () => (sync.off === null ? null : (performance.now() - sync.off) / 1000), seed);
  else som.music(null);
  const n = room?.players.length ?? 0; if (lobby && room && crowd && n !== crowd) play(n > crowd ? 'join' : 'leave'); crowd = lobby ? n : 0;
  if (lobby) {
    $('#plates').replaceChildren(); seats();
    if (room) {
      const host = room.host === me, n = room.players.length;
      $('#hostbar').hidden = !host; $('#start').disabled = !!room.blocked;
      $('#botAdd').disabled = n >= MAX_PLAYERS; $('#botDel').disabled = !room.players.some(p => p.bot);
      $('#waiting').textContent = host ? (room.blocked || (teams() ? 'As casas e o mapa são sorteados quando o duelo começa. Quem escolheu "Tanto faz" vai para o time com menos gente.' : 'As casas e o mapa são sorteados quando o duelo começa.'))
        : `${room.players.find(p => p.id === room.host)?.name ?? 'O anfitrião'} começa o duelo.`;
      modes(host);
      $('#rank').hidden = false;
      $('#rank p').textContent = ranking($('#rank ol')) ? '' : 'Ninguém venceu ainda. Cada vitória aparece aqui.';
      $('#address').textContent = urls[0] ?? location.origin;
      if (!$('#qr').src) $('#qr').src = '/qr.svg';
    }
  }
  if (phase === 'reveal' && was !== 'reveal') reveal(mine);
  if (phase === 'play' && was !== 'play') toast(THEMES[hall.theme].name, 2200);
  if (phase === 'over' && was !== 'over') {
    const r = room.result, w = r.rows.find(x => x.id === r.winner), won = r.winners ?? (w ? [w.id] : []), team = TEAMS[r.team];
    if (w) play(won.includes(me) || !mine?.inMatch ? 'win' : 'lose');
    const h2 = $('#results h2'); h2.style.color = team?.color ?? '';
    h2.textContent = !w ? 'Ninguém ficou de pé' : team ? (won.includes(me) ? 'Seu time venceu o duelo' : `Time ${team.name} venceu o duelo`)
      : w.id === me ? 'Você venceu o duelo' : `${w.name} venceu o duelo`;
    $('#results tbody').replaceChildren(...r.rows.map(x => {
      const tr = el('tr'), td = el('td'); td.innerHTML = svg(x.house); td.append(x.name);
      if (x.team) { td.style.color = TEAMS[x.team].color; td.insertAdjacentHTML('beforeend', teamSvg(x.team, 'tm')); }
      tr.append(td, el('td', x.kills), el('td', x.dealt)); return tr;
    }));
    ranking($('#results .rank ol'), won);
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
  if (!h) { $('#verdict .team').hidden = true; title.textContent = 'O duelo vai começar'; $('#verdict .pass').textContent = 'Você assiste a esta partida e entra na próxima.'; $('#verdict .grand').textContent = ''; dial.className = 'done'; return; }
  title.textContent = `Casa ${h.name}`; $('#verdict .pass').textContent = h.passive;
  const tm = TEAMS[mine.team], tp = $('#verdict .team'); tp.hidden = !(teams() && tm); tp.replaceChildren();
  if (teams() && tm) { tp.style.color = tm.color; tp.innerHTML = teamSvg(mine.team); tp.append(`Time ${tm.name}, com ${room.players.filter(p => p.team === mine.team && p.id !== me).map(p => p.name).join(' e ') || 'só você'}`); }
  $('#verdict .grand').replaceChildren(el('b', h.grand + '. '), h.grandText + ' Só uma vez.');
  $('#grandName').textContent = h.grand; $('#grandIcon').setAttribute('d', h.icon);
  const end = names.indexOf(mine.house) * 60 + (calm ? 0 : 1440);
  needle.animate([{ transform: 'rotate(0deg)' }, { transform: `rotate(${end}deg)` }], { duration: calm ? 1 : 2600, easing: 'cubic-bezier(.12,.7,.2,1)', fill: 'forwards' })
    .finished.then(() => { dial.className = 'done'; play('house', { h: mine.house }); }).catch(() => {});
  if (!calm) for (let i = 0; i < 14; i++) setTimeout(() => play('tick'), 2300 * (i / 14) ** 1.9);
}

// ---------- contagem antes do duelo ----------
// O número vem de cada snapshot (n), então se acerta sozinho para quem reconecta ou chega no meio.
const cnt = $('#count'); let countN = 0, goT = 0;
function showCount(s, go) {
  const b = cnt.firstElementChild; cnt.hidden = false; cnt.classList.toggle('go', go); b.textContent = s;
  b.classList.remove('pulse'); void b.offsetWidth; b.classList.add('pulse');   // o reflow reinicia a animação
}
function hideCount() { clearTimeout(goT); goT = countN = 0; cnt.hidden = true; }
function countdown(s) {
  if (room?.phase !== 'count' || s.n == null || goT) return;
  const k = Math.max(1, Math.ceil(s.n));
  if (k !== countN) { countN = k; showCount(k, false); play('tick'); buzz(30); }
}

let toastT;
function toast(s, ms = 2600) { $('#toast').textContent = s; $('#toast').classList.add('on'); clearTimeout(toastT); toastT = setTimeout(() => $('#toast').classList.remove('on'), ms); }

const plates = new Map();
function hud(s) {
  if (!room || room.phase === 'lobby') return;
  const box = $('#plates');
  if (box.children.length !== s.p.length || s.p.some(p => !plates.get(p.id)?.isConnected)) {
    box.replaceChildren(); plates.clear();
    for (const p of [...s.p].sort((a, b) => a.tm - b.tm)) {
      const d = el('div'); d.className = 'plate' + (p.id === me ? ' me' : ''); d.innerHTML = svg(p.h) + '<span class="n"></span><span class="star">★</span><div class="bar"><i></i></div>';
      d.querySelector('.n').textContent = name(p.id); d.querySelector('i').style.background = HOUSES[p.h].color;
      if (p.tm) { d.querySelector('.n').style.color = TEAMS[p.tm].color; d.title = 'Time ' + TEAMS[p.tm].name; }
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
function onEvent(e) {
  if (e.k === 'quit') { play('leave'); hall.event({ ...e, k: 'ko' }); toast(`${e.name} saiu da sala`); return; }
  if (e.k !== 'over') play(e.k, { ...e, h: e.h ?? room?.players.find(p => p.id === e.id)?.house, mine: !!e.id && e.id === me });
  hall.event(e);
  if (e.k === 'hit' && e.id === me) { shake = Math.max(shake, 7); buzz(35); }
  if (e.k === 'boom') shake = Math.max(shake, 5);
  if (e.k === 'go') { showCount('Já!', true); clearTimeout(goT); goT = setTimeout(hideCount, 800); }
  if (e.k === 'grand') { shake = 12; toast(`${name(e.id)} lançou ${HOUSES[e.h].grand}`); }
  if (e.k === 'take' && e.id === me) { const i = PETS[e.type] ?? ITEMS[e.type]; toast(`${i.name}: ${i.text}`); }
  if (e.k === 'hex' && e.id === me) toast('Uma gralha embaralhou seus passos');
  if (e.k === 'ko') { toast(e.by ? `${name(e.by)} eliminou ${name(e.id)}` : `${name(e.id)} caiu`); if (e.id === me) { buzz([60, 40, 140]); watch = e.by; } }
}

// ---------- controles ----------
const keys = new Set(), stick = { move: null, aim: null };
let mouse = null, firing = false, aim = 0;
// Celular: arrastar além de AIM_ON começa a mirar; voltar para dentro de AIM_OFF cancela o tiro. HOLD: segurar
// parado por esse tempo (ms) passa a atirar sozinho no rival mais próximo. TAP: toque rápido, um tiro automático.
const AIM_ON = .35, AIM_OFF = .25, HOLD = 280, TAP = 220;
const cam = { x: W / 2, y: H / 2, s: 0, id: null };
let view = hall.view, watch = 0;
function letGo() { keys.clear(); firing = false; stick.move = stick.aim = null; }
addEventListener('blur', letGo);
addEventListener('keydown', e => {
  if ($('#confirm').open) return;
  if (e.target.id === 'name' || (e.target.type === 'range' && e.code.startsWith('Arrow')) || e.ctrlKey || e.metaKey || e.altKey) return;
  if (e.code === 'Escape') soundPanel(false);
  if (e.code === 'KeyF' && !e.repeat) toggleFull();
  if (e.code === 'KeyM' && !e.repeat) { som.setVolume('mudo', !som.volume.mudo); toast(som.volume.mudo ? 'Som desligado' : 'Som ligado', 1200); tools(); }
  // Na contagem as direções já ficam guardadas, para quem segura uma tecla sair andando no "Já!".
  if (!playing() && room?.phase !== 'count') return;
  if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) e.preventDefault();
  keys.add(e.code);
  const k = { KeyE: 'rune', Space: 'dash', ShiftLeft: 'dash', KeyQ: 'grand' }[e.code];
  if (k && !e.repeat && playing()) send({ t: 'p', k });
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
    s.x = dx / REACH; s.y = dy / REACH;
    const l = Math.hypot(s.x, s.y); if (l > AIM_ON) s.moved = true;
    s.cancel = s.moved && l < AIM_OFF;
  }
});
// Mira de arrastar e soltar: o feitiço sai quando o dedo solta, na direção da linha de mira.
function release(e) {
  for (const k in stick) if (stick[k]?.id === e.pointerId) {
    const s = stick[k]; stick[k] = null;
    if (k !== 'aim' || !playing()) continue;
    if (s.moved && !s.cancel) shoot(Math.atan2(s.y, s.x));
    else if (!s.moved && performance.now() - s.t0 < TAP) { const S = snaps.at(-1), p = S?.p.find(q => q.id === me && q.al); if (p) shoot(autoAim(S, p) ?? aim); }
  }
  if (e.pointerType !== 'touch' && e.button !== 2) firing = false;
}
addEventListener('pointerup', release); addEventListener('pointercancel', release);
document.querySelectorAll('#skills button').forEach(b => b.addEventListener('pointerdown', e => { e.preventDefault(); if (b.dataset.k !== 'fire') { send({ t: 'p', k: b.dataset.k }); buzz(12); } }));

const clear = (a, b) => {
  const n = Math.ceil(Math.hypot(a.x - b.x, a.y - b.y) / 14);
  for (let i = 1; i < n; i++) if (hall.grid[Math.floor((a.y + (b.y - a.y) * i / n) / CELL) * COLS + Math.floor((a.x + (b.x - a.x) * i / n) / CELL)]) return false;
  return true;
};
function shoot(a) { aim = a; send({ t: 'p', k: 'shot', a }); buzz(10); }
// No toque, o tiro automático vai no rival visível mais próximo, um pouco à frente de quem está andando.
function autoAim(S, p) {
  const reach = fog(S, p) || boltRange(p.h), near = S.p.filter(q => q.al && q.id !== me && !q.fx.veu && !(p.tm && q.tm === p.tm))
    .map(q => ({ q, d: Math.hypot(q.x - p.x, q.y - p.y) })).filter(o => o.d < reach && clear(p, o.q)).sort((a, b) => a.d - b.d)[0];
  if (!near) return null;
  const { q, d } = near, O = snaps.at(-5), o = O?.p.find(x => x.id === q.id), span = O ? S.c - O.c : 0;
  let vx = 0, vy = 0;
  if (o && span > .02 && span < .5) { vx = (q.x - o.x) / span; vy = (q.y - o.y) / span; const v = Math.hypot(vx, vy); if (v > 400) vx = vy = 0; }
  const lead = d / (BOLT.speed * (p.h === 'eclipse' ? BOLT.fast : 1));
  return Math.atan2(q.y + vy * lead - p.y, q.x + vx * lead - p.x);
}
// No computador, a direção do mago até o ponteiro do mouse.
function mouseAim(p) { const r = cv.getBoundingClientRect(); return Math.atan2((mouse.y - r.top - view.y) / view.s - p.y, (mouse.x - r.left - view.x) / view.s - p.x); }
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
    // Arrastando, só mira: o tiro sai ao soltar (release). Parado, atira sozinho enquanto segurar.
    const s = stick.aim;
    if (s?.moved) { if (!s.cancel) aim = Math.atan2(s.y, s.x); }
    else if (s && performance.now() - s.t0 > HOLD) { aim = autoAim(S, p) ?? aim; f = true; }
    else if (!s && (dx || dy)) aim = Math.atan2(dy, dx);
  } else if (mouse) aim = mouseAim(p);
  send({ t: 'i', dx, dy, a: aim, f });
}, 1000 / 40);

// ---------- câmera ----------
// Durante a partida a câmera segue o seu mago, com ele no centro da tela (ver camera.js).
function aimCamera(r, S, dt) {
  const top = touch ? hudTop : 0, h = r.height - top, fit = Math.min(r.width / W, h / (H + SKY));
  let p = S?.p.find(q => q.id === me && q.al);
  if (!p && S && fit < .4) {
    // Quem caiu ou só assiste numa tela pequena acompanha um mago vivo, de preferência quem o derrubou.
    p = S.p.find(q => q.id === watch && q.al) ?? S.p.filter(q => q.al).sort((a, b) => b.hp - a.hp)[0];
    watch = p?.id ?? 0;
  }
  const follow = p && room.phase !== 'over' ? p : null;
  som.listen(p?.x ?? cam.x, p?.y ?? cam.y);
  view = hall.view = frameCamera(cam, { width: r.width, top, height: h, W, H, sky: SKY, follow, dt });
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
  hall.guide = guide(S);
  hall.draw(S, t, dt, r.width, r.height);
  if (S && playing()) hall.veil(S, t);
  c.restore();
  if (S && playing()) { markers(S, r); if (touch) sticks(S, r); }
}

// Linha de mira: no celular enquanto o polegar direito mira (mais fraca quando ele atira sozinho);
// no computador, sempre que o mouse está sobre o jogo, mais forte com o botão apertado.
function guide(S) {
  const p = playing() && S?.p.find(q => q.id === me && q.al);
  if (!p) return null;
  if (touch) {
    const s = stick.aim;
    if (!s || s.cancel || (!s.moved && performance.now() - s.t0 < HOLD)) return null;
    return { a: s.moved ? Math.atan2(s.y, s.x) : aim, k: s.moved ? 1 : .55 };
  }
  return mouse ? { a: mouseAim(p), k: firing ? .95 : .5 } : null;
}

// Quando o salão não cabe na tela, a borda mostra onde estão os rivais e o centro seguro.
function markers(S, r) {
  const p = S.p.find(q => q.id === me && q.al);
  if (!p) return;
  const top = (touch ? hudTop : 0) + 20, box = { l: 20, r: r.width - 20, t: top, b: r.height - 20 }, cx = r.width / 2, cy = (box.t + box.b) / 2;
  const mark = (wx, wy, col, icon, rule = 'nonzero') => {
    const x = view.x + wx * view.s, y = view.y + wy * view.s;
    if (x > box.l - 12 && x < box.r + 12 && y > box.t - 12 && y < box.b + 12) return;
    const dx = x - cx, dy = y - cy, k = Math.min(dx ? ((dx > 0 ? box.r : box.l) - cx) / dx : 9, dy ? ((dy > 0 ? box.b : box.t) - cy) / dy : 9);
    c.save(); c.translate(cx + dx * k, cy + dy * k); const a = Math.atan2(dy, dx);
    c.save(); c.rotate(a); c.beginPath(); c.moveTo(20, 0); c.lineTo(9, -9); c.lineTo(9, 9); c.closePath(); c.fillStyle = col; c.fill(); c.restore();
    ell(c, 0, 0, 13); c.fillStyle = '#1d1236'; c.fill(); c.strokeStyle = col; c.lineWidth = 2.5; c.stroke();
    if (icon) { c.scale(.66, .66); c.translate(-12, -12); c.fillStyle = col; c.fill(icon, rule); } else { ell(c, 0, 0, 5); c.fillStyle = col; c.fill(); }
    c.restore();
  };
  if (Math.hypot((p.x - W / 2) / (W / 2), (p.y - H / 2) / (H / 2)) > S.safe) mark(W / 2, H / 2, '#ff6a5e');
  // Colegas de time aparecem sempre, com a cor e o símbolo do time; rivais, com a casa, quando há visão.
  for (const q of S.p) {
    if (!q.al || q.id === me) continue;
    if (p.tm && q.tm === p.tm) mark(q.x, q.y - 20, TEAMS[q.tm].color, teamIcon[q.tm], 'evenodd');
    else if (!fog(S, p) && !q.fx.veu) mark(q.x, q.y - 20, q.tm ? TEAMS[q.tm].color : HOUSES[q.h].color, art.iconPath[q.h]);
  }
}
const teamIcon = TEAMS.map(t => t && new Path2D(t.icon));
const css = getComputedStyle(root), inset = k => parseFloat(css.getPropertyValue('--' + k)) || 0;
function sticks(S, r) {
  if (!S.p.some(q => q.id === me && q.al)) return;
  const home = { move: [92 + inset('sl'), r.height - 92 - inset('sb')], aim: [r.width - 92 - inset('sr'), r.height - 92 - inset('sb')] };
  for (const k in stick) {
    const s = stick[k];
    pad(c, s ? s.ox - r.left : home[k][0], s ? s.oy - r.top : home[k][1], s?.x ?? 0, s?.y ?? 0, k === 'aim' ? (s?.cancel ? '#b9b2dc' : '#d9a441') : '#f2ecff', !!s);
  }
}
onRoom(); requestAnimationFrame(frame);
// Mostra a tela só com as fontes prontas, para os botões não mudarem de lugar sob o dedo.
Promise.race([Promise.all([...document.fonts].map(f => f.load())), new Promise(ok => setTimeout(ok, 1500))]).catch(() => {}).then(() => body.classList.remove('loading'));
