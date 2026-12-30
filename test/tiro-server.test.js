import test from 'node:test';
import assert from 'node:assert/strict';
import { once } from 'node:events';
import WebSocket from 'ws';
import { createServer } from '../server.js';

const pause = ms => new Promise(r => setTimeout(r, ms));

test('servidor: a mensagem de tiro único chega com a direção, e direção inválida é ignorada', async t => {
  const { server, game, wss } = createServer();
  t.after(() => { for (const c of wss.clients) c.terminate(); server.close(); server.closeAllConnections(); });
  server.listen(0, '127.0.0.1'); await once(server, 'listening');
  const open = async name => {
    const ws = new WebSocket(`ws://127.0.0.1:${server.address().port}`); ws.log = [];
    ws.on('message', d => ws.log.push(JSON.parse(d)));
    await once(ws, 'open'); ws.send(JSON.stringify({ t: 'join', name }));
    while (!ws.log.some(m => m.t === 'room')) await once(ws, 'message');
    return ws;
  };
  const a = await open('Ana'); await open('Bia');
  a.send('{"t":"start"}'); await pause(80);
  game.phase = 'play'; game.grid.fill(0); game.eventNext = game.spawnNext = 999;
  const me = game.players[0];
  a.send(JSON.stringify({ t: 'p', k: 'shot', a: 'longe' })); await pause(80);
  assert.ok(!game.bolts.some(b => b.owner === me.id), 'sem direção, sem tiro');
  a.send(JSON.stringify({ t: 'p', k: 'shot', a: 1.2 })); await pause(80);
  const bolt = game.bolts.find(b => b.owner === me.id);
  assert.ok(bolt, 'o tiro saiu');
  assert.ok(Math.abs(Math.atan2(bolt.vy, bolt.vx) - 1.2) < 1e-6);
});
