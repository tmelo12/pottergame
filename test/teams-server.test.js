import test from 'node:test';
import assert from 'node:assert/strict';
import { once } from 'node:events';
import WebSocket from 'ws';
import { createServer } from '../server.js';

const pause = ms => new Promise(r => setTimeout(r, ms));

test('servidor: só o anfitrião escolhe o modo e sorteia; cada um escolhe o próprio time; o salão mostra times e vitórias', async t => {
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
  const last = ws => ws.log.filter(m => m.t === 'room').at(-1);
  const host = await open('Ana'), guest = await open('Bia'), third = await open('Cid');
  const say = (ws, m) => ws.send(JSON.stringify(m));

  say(guest, { t: 'mode', mode: 'times', size: 3 }); say(guest, { t: 'shuffle' }); await pause(80);
  assert.equal(game.mode, 'solo');
  say(host, { t: 'mode', mode: 'times', size: 3 }); await pause(80);
  assert.equal(last(guest).mode, 'times'); assert.equal(last(guest).size, 3);

  say(guest, { t: 'team', n: 2 }); say(third, { t: 'team', n: 99 }); await pause(80);
  const room = last(third);
  assert.deepEqual(room.players.map(p => p.team), [0, 2, 0]);
  assert.equal(room.blocked, '');

  say(host, { t: 'team', n: 2 }); say(third, { t: 'team', n: 2 }); await pause(80);
  assert.match(last(host).blocked, /mesmo time/);
  say(host, { t: 'start' }); await pause(80);
  assert.equal(game.phase, 'lobby');

  say(host, { t: 'shuffle' }); await pause(80);
  assert.equal(last(host).blocked, '');
  say(host, { t: 'start' }); await pause(200);
  assert.equal(game.phase, 'reveal');
  const snap = host.log.filter(m => m.t === 's').at(-1);
  assert.ok(snap.p.every(p => p.tm >= 1 && p.tm <= 2));
  say(guest, { t: 'team', n: 1 }); await pause(80);
  assert.equal(new Set(game.players.map(p => p.team)).size, 2);

  game.phase = 'play';
  const [a, b, c] = game.players, lone = [a, b, c].find(p => [a, b, c].filter(q => q.team === p.team).length === 1);
  for (const p of game.players) if (p !== lone) game.kill(p, lone);
  await pause(120);
  const over = last(host);
  assert.equal(over.phase, 'over');
  assert.deepEqual(over.result.winners, [lone.id]);
  assert.equal(over.players.find(p => p.id === lone.id).wins, 1);
});
