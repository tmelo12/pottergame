import test from 'node:test';
import assert from 'node:assert/strict';
import { once } from 'node:events';
import WebSocket from 'ws';
import { createServer } from '../server.js';

test('servidor: 6 conexões jogam, a 7ª é recusada, reconexão funciona e arquivos privados não vazam', async t => {
  const { server, game, wss } = createServer();
  t.after(() => { for (const c of wss.clients) c.terminate(); server.close(); server.closeAllConnections(); });
  server.listen(0, '127.0.0.1'); await once(server, 'listening');
  const base = `127.0.0.1:${server.address().port}`;
  const open = async (token) => {
    const ws = new WebSocket('ws://' + base); ws.log = [];
    ws.on('message', d => ws.log.push(JSON.parse(d)));
    await once(ws, 'open'); ws.send(JSON.stringify({ t: 'join', name: '<b>Ana', token }));
    while (!ws.log.length) await once(ws, 'message');
    return ws;
  };
  const cs = []; for (let i = 0; i < 6; i++) cs.push(await open());
  const extra = await open(); assert.equal(extra.log[0].t, 'full');
  assert.equal(game.players[0].name, 'bAna');
  cs[1].send('{"t":"start"}'); cs[1].send('null'); cs[1].send('lixo'); await new Promise(r => setTimeout(r, 100));
  assert.equal(game.phase, 'lobby');
  cs[0].send('{"t":"start"}'); await new Promise(r => setTimeout(r, 400));
  assert.equal(game.phase, 'reveal');
  for (const c of cs) assert.ok(c.log.filter(m => m.t === 's').length > 5);
  const { token, id } = cs[2].log[0]; cs[2].close(); await new Promise(r => setTimeout(r, 60));
  const back = await open(token); assert.equal(back.log[0].id, id);
  for (const p of ['/server.js', '/../package.json', '/%2e%2e/server.js', '/package.json', '/README.md', '/.git/config', '/public/main.js', '/test/server.test.js', '/node_modules/ws/package.json']) assert.equal((await fetch('http://' + base + p)).status, 404);
  for (const p of ['/', '/main.js', '/art.js', '/stage.js', '/tutorial.js', '/audio.js', '/style.css', '/shared.js', '/game.js', '/map.js', '/public/shared.js', '/endereco', '/titulo.woff2', '/texto.woff2', '/texto-forte.woff2', '/manifest.webmanifest', '/icone-192.png', '/icone-512.png', '/qr.svg']) assert.equal((await fetch('http://' + base + p)).status, 200, p);
  assert.match(await (await fetch(`http://${base}/endereco`)).text(), new RegExp(`^http://[\\w.]+:${server.address().port}$`));
});
