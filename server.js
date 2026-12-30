import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { readFile } from 'node:fs/promises';
import { randomUUID } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { WebSocketServer } from 'ws';
import qrcode from 'qrcode-generator';
import { Game } from './game.js';
import { SHEETS } from './public/magos.js';

const ROOT = path.dirname(fileURLToPath(import.meta.url));
const font = (pkg, file) => path.join(ROOT, 'node_modules/@fontsource', pkg, 'files', file);
// Lista fechada: nada além destes arquivos é servido na rede.
const FILES = {
  '/': ['public/index.html', 'text/html'], '/style.css': ['public/style.css', 'text/css'],
  ...Object.fromEntries(['shared', 'walk', 'predict', 'art', 'avatar', 'photos', 'builder', 'mirror', 'magos', 'crests', 'stage', 'audio', 'main', 'tutorial', 'camera', 'watch', 'curses', 'tela'].map(n => [`/${n}.js`, [`public/${n}.js`, 'text/javascript']])),
  // As imagens do tutorial são duelos em miniatura: o navegador roda as mesmas regras do servidor.
  '/game.js': ['game.js', 'text/javascript'], '/map.js': ['map.js', 'text/javascript'], '/public/shared.js': ['public/shared.js', 'text/javascript'],
  '/public/walk.js': ['public/walk.js', 'text/javascript'], '/public/avatar.js': ['public/avatar.js', 'text/javascript'],
  '/manifest.webmanifest': ['public/manifest.webmanifest', 'application/manifest+json'],
  '/icone-192.png': ['public/icone-192.png', 'image/png'], '/icone-512.png': ['public/icone-512.png', 'image/png'],
  '/magia.png': ['public/magia.png', 'image/png'],
  // As fotos dos magos, uma por peça do avatar.
  ...Object.fromEntries(Object.entries(SHEETS).flatMap(([kind, looks]) => Object.entries(looks).flatMap(([look, s]) => Object.keys(s.pieces).map(n => `magos/${look}/${kind}-${n}.webp`))).map(f => ['/' + f, ['public/' + f, 'image/webp']])),
  '/titulo.woff2': [font('grenze-gotisch', 'grenze-gotisch-latin-600-normal.woff2'), 'font/woff2'],
  '/texto.woff2': [font('alegreya-sans', 'alegreya-sans-latin-500-normal.woff2'), 'font/woff2'],
  '/texto-forte.woff2': [font('alegreya-sans', 'alegreya-sans-latin-700-normal.woff2'), 'font/woff2'],
};

export function lanAddresses() {
  const out = [];
  for (const [name, list] of Object.entries(os.networkInterfaces())) for (const a of list) {
    if (a.family !== 'IPv4' || a.internal || a.address.startsWith('169.254.')) continue;
    if (/vethernet|wsl|docker|virtual|vmware|vpn|tap|tun\b/i.test(name)) continue;
    out.push(a.address);
  }
  return out.sort((a, b) => b.startsWith('192.168.') - a.startsWith('192.168.'));
}

export function createServer({ rng, fixed = process.env.ENDERECO } = {}) {
  const game = new Game(rng);
  // Endereço que os outros aparelhos usam. Quem já entrou pela rede chegou por um que funciona. Em container, o jogo
  // não enxerga a rede do computador, e quem o inicia informa ENDERECO.
  const address = req => {
    const host = req.headers.host ?? '';
    if (/^[\w.-]+(:\d+)?$/.test(host) && !/^(localhost|127\.)/i.test(host)) return `http://${host}`;
    return fixed || `http://${lanAddresses()[0] ?? 'localhost'}:${server.address().port}`;
  };
  const server = http.createServer(async (req, res) => {
    let route;
    try { route = new URL(req.url, 'http://x').pathname; } catch { res.writeHead(400).end('Endereço inválido'); return; }
    if (route === '/qr.svg' && req.method === 'GET') {
      const qr = qrcode(0, 'M'); qr.addData(address(req)); qr.make();
      res.writeHead(200, { 'content-type': 'image/svg+xml', 'cache-control': 'no-store' }).end(qr.createSvgTag({ cellSize: 4, margin: 12 }));
      return;
    }
    if (route === '/endereco' && req.method === 'GET') { res.writeHead(200, { 'content-type': 'text/plain; charset=utf-8', 'cache-control': 'no-store' }).end(address(req)); return; }
    const entry = FILES[route];
    if (!entry || req.method !== 'GET') { res.writeHead(404).end('Não encontrado'); return; }
    try {
      const body = await readFile(path.resolve(ROOT, entry[0]));
      res.writeHead(200, { 'content-type': entry[1] + (entry[1].startsWith('text') ? '; charset=utf-8' : ''), 'cache-control': /^(font|image)/.test(entry[1]) ? 'max-age=86400' : 'no-cache', 'x-content-type-options': 'nosniff' }).end(body);
    } catch { res.writeHead(500).end('Erro ao ler arquivo'); }
  });
  const wss = new WebSocketServer({ server, maxPayload: 1024,
    verifyClient: ({ origin, req }) => { try { return !origin || new URL(origin).host === req.headers.host; } catch { return false; } } });
  const send = (ws, m) => { if (ws.readyState === 1 && ws.bufferedAmount < 1e6) ws.send(JSON.stringify(m)); };
  const all = m => { const s = JSON.stringify(m); for (const ws of wss.clients) if (ws.readyState === 1 && ws.pid && ws.bufferedAmount < 1e6) ws.send(s); };
  let roomKey = '';
  const syncRoom = () => {
    const room = game.roomState(), key = JSON.stringify(room);
    if (key !== roomKey) { roomKey = key; all(room); }
  };

  wss.on('connection', (ws, req) => {
    // sent e got: mensagens de estado enviadas e confirmadas. ev: avisos que ainda não foram. trip: tempos de ida e volta.
    Object.assign(ws, { alive: true, sent: 0, got: null, ev: [], held: 0, trip: [] });
    ws.on('pong', d => { ws.alive = true; const ms = performance.now() - Number(d.toString()); if (game.phase === 'play' && ms >= 0) ws.trip.push(ms); });
    ws.on('error', () => {});
    ws.on('message', data => {
      let m;
      try { m = JSON.parse(data); } catch { return; }
      if (!m || typeof m !== 'object') return;
      if (m.t === 'join' && !ws.pid) {
        const name = String(m.name ?? '').replace(/[\p{C}<>]/gu, '').trim().slice(0, 14) || 'Aprendiz';
        let p = typeof m.token === 'string' ? game.players.find(q => q.token === m.token) : null;
        if (p) { for (const o of wss.clients) if (o.pid === p.id) { o.pid = null; o.close(4001); } p.connected = true; game.setAvatar(p, m.avatar); }
        else {
          p = game.add(name, false, m.avatar);
          if (!p) return send(ws, { t: 'full' });
          p.token = randomUUID();
        }
        ws.pid = p.id;
        send(ws, { t: 'you', id: p.id, token: p.token, time: game.time, urls: [address(req)] });
        send(ws, game.mapState()); send(ws, game.roomState());
        return;
      }
      const p = game.player(ws.pid);
      if (!p) return;
      if (Number.isInteger(m.q)) ws.got = Math.min(m.q, ws.sent);
      if (m.t === 'leave') {
        // O lugar fica livre na hora, e a ficha de reconexão deixa de valer.
        game.remove(p.id); ws.pid = null; syncRoom();
        send(ws, { t: 'left' }); ws.close(4002);
        return;
      }
      if (m.t === 'i') game.setInput(p, m);
      else if (m.t === 'p') game.pressKey(p, m.k, m.a);
      else if (m.t === 'team') game.pickTeam(p, m.n);
      else if (m.t === 'avatar') game.setAvatar(p, m.avatar);
      else if (p.id === game.host && game.phase === 'lobby') {
        if (m.t === 'mode') game.setMode(m.mode, m.size);
        if (m.t === 'shuffle') game.shuffleTeams();
        if (m.t === 'start' && game.start()) all(game.mapState());
        if (m.t === 'bot+') game.addBot();
        if (m.t === 'bot-') game.removeBot();
      }
    });
    ws.on('close', () => {
      const p = game.player(ws.pid);
      if (p) { p.connected = false; p.lostAt = game.time; p.input = { ...p.input, dx: 0, dy: 0, f: false }; }
    });
  });

  // O estado da partida, para cada aparelho. Cada um confirma o que recebeu. Com LATE mensagens sem confirmar, o Wi-Fi dele
  // travou: mandar mais só faria fila, e ele veria o jogo atrasado. Então espera, e depois manda só o estado mais novo.
  const LATE = 12;
  const tell = () => {
    const { ev, ...state } = game.snapshot(), body = JSON.stringify(state).slice(0, -1);
    for (const ws of wss.clients) {
      if (ws.readyState !== 1 || !ws.pid) continue;
      if (ws.got === null ? ws.bufferedAmount > 1e6 : ws.sent - ws.got >= LATE) {
        // Dos avisos antigos, só os livros que caíram ainda importam: eles mudam o salão.
        ws.held++; ws.ev = [...ws.ev.filter(e => e.k === 'crate'), ...ev]; continue;
      }
      const p = game.player(ws.pid), own = p?.inMatch && p.alive ? `,"me":${JSON.stringify(game.selfState(p))}` : '';
      ws.send(`${body},"q":${++ws.sent},"ev":${JSON.stringify([...ws.ev, ...ev])}${own}}`); ws.ev = [];
    }
  };
  const report = () => {
    const rows = [...wss.clients].filter(ws => ws.trip.length).map(ws => {
      const v = ws.trip.sort((a, b) => a - b), q = k => Math.round(v[Math.floor((v.length - 1) * k)]);
      return `${game.player(ws.pid)?.name}: ${q(.5)} ms (pior ${q(1)} ms${ws.held ? `, ${ws.held} mensagens seguradas` : ''})`;
    });
    if (rows.length) console.log('Conexão na partida, ida e volta. ' + rows.join('; '));
    for (const ws of wss.clients) { ws.trip = []; ws.held = 0; }
  };

  let last = performance.now(), due = 0;
  const loop = setInterval(() => {
    // Cada volta avança exatamente o tempo que passou. O horário de cada mensagem é o verdadeiro, e o navegador não
    // confunde a irregularidade do temporizador com oscilação do Wi-Fi.
    const now = performance.now(), dt = Math.min(.25, (now - last) / 1000), steps = Math.max(1, Math.ceil(dt * 60 - .1)), was = game.phase;
    last = now;
    for (let i = 0; i < steps; i++) game.tick(dt / steps);
    syncRoom();
    if (was === 'play' && game.phase === 'over') report();
    if (game.phase === 'lobby' || now < due) return;
    due = Math.max(due + 1000 / 30, now + 20); tell();
  }, 8);
  // Horário do servidor, para a trilha do lobby tocar junta em todos os aparelhos.
  const hour = setInterval(() => { if (game.phase === 'lobby') all({ t: 'c', time: Math.round(game.time * 1000) / 1000 }); }, 1000);
  let round = 0;
  const beat = setInterval(() => {
    round++;
    for (const ws of wss.clients) {
      if (round % 5 === 0) { if (!ws.alive) { ws.terminate(); continue; } ws.alive = false; }
      ws.ping(String(performance.now()));
    }
  }, 1000);
  server.on('close', () => { clearInterval(loop); clearInterval(beat); clearInterval(hour); });
  return { server, game, wss };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const port = Number(process.env.PORT) || 7777;
  const busy = () => { console.error(`A porta ${port} já está em uso. Feche o outro jogo ou defina PORT.`); process.exit(1); };
  // No Windows, este programa e o Docker conseguem abrir a mesma porta, e os jogadores cairiam em salas diferentes.
  if (await fetch(`http://localhost:${port}/`, { signal: AbortSignal.timeout(700) }).then(() => true, () => false)) busy();
  const { server } = createServer();
  server.on('error', e => { if (e.code === 'EADDRINUSE') busy(); console.error(e.message); process.exit(1); });
  server.listen(port, '0.0.0.0', () => {
    console.log('\nDuelo em Umbravale está no ar.');
    if (!process.env.ENDERECO) console.log(`  Neste computador: http://localhost:${port}`);
    const urls = process.env.ENDERECO ? [process.env.ENDERECO] : lanAddresses().map(a => `http://${a}:${port}`);
    for (const url of urls) console.log(`  Na mesma rede:    ${url}`);
    console.log('\nCtrl+C encerra o jogo.\n');
  });
}
