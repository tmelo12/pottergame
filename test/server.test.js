import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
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
  for (const p of ['/', '/main.js', '/art.js', '/stage.js', '/tutorial.js', '/camera.js', '/audio.js', '/style.css', '/shared.js', '/game.js', '/map.js', '/public/shared.js', '/endereco', '/titulo.woff2', '/texto.woff2', '/texto-forte.woff2', '/manifest.webmanifest', '/icone-192.png', '/icone-512.png', '/qr.svg']) assert.equal((await fetch('http://' + base + p)).status, 200, p);
  assert.match(await (await fetch(`http://${base}/endereco`)).text(), new RegExp(`^http://[\\w.]+:${server.address().port}$`));
});

test('endereço mostrado: repete o da rede para quem entrou por ela e usa ENDERECO para quem abriu em localhost', async t => {
  const { server } = createServer({ fixed: 'http://10.0.0.5:9000' });
  t.after(() => { server.close(); server.closeAllConnections(); });
  server.listen(0, '127.0.0.1'); await once(server, 'listening');
  const port = server.address().port;
  const ask = host => new Promise(ok => http.get({ port, host: '127.0.0.1', path: '/endereco', headers: { host } }, res => { let s = ''; res.on('data', d => { s += d; }); res.on('end', () => ok(s)); }));
  assert.equal(await ask(`localhost:${port}`), 'http://10.0.0.5:9000');
  assert.equal(await ask(`127.0.0.1:${port}`), 'http://10.0.0.5:9000');
  assert.equal(await ask('192.168.7.7:7777'), 'http://192.168.7.7:7777');
  assert.equal(await ask('<b>:1'), 'http://10.0.0.5:9000');
  const ws = new WebSocket(`ws://127.0.0.1:${port}`); await once(ws, 'open'); ws.send('{"t":"join","name":"Ana"}');
  assert.deepEqual(JSON.parse((await once(ws, 'message'))[0]).urls, ['http://10.0.0.5:9000']); ws.terminate();
});

test('servidor: sair da sala libera o lugar na hora, avisa os outros e a ficha antiga não volta', async t => {
  const { server, game, wss } = createServer();
  t.after(() => { for (const c of wss.clients) c.terminate(); server.close(); server.closeAllConnections(); });
  server.listen(0, '127.0.0.1'); await once(server, 'listening');
  const base = `127.0.0.1:${server.address().port}`;
  const wait = ms => new Promise(r => setTimeout(r, ms));
  const open = async (token) => {
    const ws = new WebSocket('ws://' + base); ws.log = [];
    ws.on('message', d => ws.log.push(JSON.parse(d)));
    await once(ws, 'open'); ws.send(JSON.stringify({ t: 'join', name: 'Mago', token }));
    while (!ws.log.length) await once(ws, 'message');
    return ws;
  };
  const cs = []; for (let i = 0; i < 6; i++) cs.push(await open());
  const { id, token } = cs[0].log[0];
  // No salão: o anfitrião sai, o lugar abre para o sétimo e o comando passa adiante.
  cs[0].send('{"t":"leave"}');
  const [code] = await once(cs[0], 'close');
  assert.equal(code, 4002);
  assert.ok(cs[0].log.some(m => m.t === 'left'));
  assert.equal(game.players.length, 5);
  assert.equal(game.host, cs[1].log[0].id);
  await wait(60);
  assert.ok(!cs[1].log.filter(m => m.t === 'room').at(-1).players.some(p => p.id === id));
  const seventh = await open(); assert.equal(seventh.log[0].t, 'you');
  // A ficha de quem saiu não devolve o lugar antigo.
  seventh.send('{"t":"leave"}'); await once(seventh, 'close');
  const again = await open(token); assert.notEqual(again.log[0].id, id);
  // No duelo: quem sai é eliminado e, com um só de pé, a partida acaba.
  for (const c of [cs[3], cs[4], cs[5], again]) c.send('{"t":"leave"}');
  await wait(100);
  assert.equal(game.players.length, 2);
  cs[1].send('{"t":"start"}'); await wait(100);
  assert.equal(game.phase, 'reveal');
  game.phaseEnd = game.time; await wait(100);
  assert.equal(game.phase, 'count');
  game.phaseEnd = game.time; await wait(100);
  assert.equal(game.phase, 'play');
  cs[2].send('{"t":"leave"}'); await wait(200);
  assert.equal(game.phase, 'over');
  assert.equal(game.result.winner, cs[1].log[0].id);
  assert.ok(cs[1].log.some(m => m.t === 's' && m.ev.some(e => e.k === 'quit' && e.name === 'Mago')));
});
