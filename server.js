import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { readFile } from 'node:fs/promises';
import { randomUUID } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { WebSocketServer } from 'ws';
import qrcode from 'qrcode-generator';
import { Game } from './game.js';

const ROOT = path.dirname(fileURLToPath(import.meta.url));
const font = (pkg, file) => path.join(ROOT, 'node_modules/@fontsource', pkg, 'files', file);
// Lista fechada: nada além destes arquivos é servido na rede.
const FILES = {
  '/': ['public/index.html', 'text/html'], '/style.css': ['public/style.css', 'text/css'],
  ...Object.fromEntries(['shared', 'art', 'stage', 'audio', 'main', 'tutorial', 'camera'].map(n => [`/${n}.js`, [`public/${n}.js`, 'text/javascript']])),
  // As imagens do tutorial são duelos em miniatura: o navegador roda as mesmas regras do servidor.
  '/game.js': ['game.js', 'text/javascript'], '/map.js': ['map.js', 'text/javascript'], '/public/shared.js': ['public/shared.js', 'text/javascript'],
  '/manifest.webmanifest': ['public/manifest.webmanifest', 'application/manifest+json'],
  '/icone-192.png': ['public/icone-192.png', 'image/png'], '/icone-512.png': ['public/icone-512.png', 'image/png'],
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
    ws.alive = true;
    ws.on('pong', () => { ws.alive = true; });
    ws.on('error', () => {});
    ws.on('message', data => {
      let m;
      try { m = JSON.parse(data); } catch { return; }
      if (!m || typeof m !== 'object') return;
      if (m.t === 'join' && !ws.pid) {
        const name = String(m.name ?? '').replace(/[\p{C}<>]/gu, '').trim().slice(0, 14) || 'Aprendiz';
        let p = typeof m.token === 'string' ? game.players.find(q => q.token === m.token) : null;
        if (p) { for (const o of wss.clients) if (o.pid === p.id) { o.pid = null; o.close(4001); } p.connected = true; }
        else {
          p = game.add(name);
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
      if (m.t === 'leave') {
        // O lugar fica livre na hora, e a ficha de reconexão deixa de valer.
        game.remove(p.id); ws.pid = null; syncRoom();
        send(ws, { t: 'left' }); ws.close(4002);
        return;
      }
      if (m.t === 'i') game.setInput(p, m);
      else if (m.t === 'p') game.pressKey(p, m.k, m.a);
      else if (m.t === 'team') game.pickTeam(p, m.n);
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

  let last = performance.now(), acc = 0, odd = false;
  const loop = setInterval(() => {
    const now = performance.now();
    acc += Math.min(.25, (now - last) / 1000); last = now;
    let ran = false;
    while (acc >= 1 / 60) {
      acc -= 1 / 60; game.tick(1 / 60); ran = true; odd = !odd;
      if (odd && game.phase !== 'lobby') { syncRoom(); all(game.snapshot()); }
    }
    if (ran) syncRoom();
  }, 8);
  // Horário do servidor, para a trilha do lobby tocar junta em todos os aparelhos.
  const hour = setInterval(() => { if (game.phase === 'lobby') all({ t: 'c', time: Math.round(game.time * 1000) / 1000 }); }, 1000);
  const beat = setInterval(() => {
    for (const ws of wss.clients) { if (!ws.alive) { ws.terminate(); continue; } ws.alive = false; ws.ping(); }
  }, 5000);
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
