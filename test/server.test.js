import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { once } from 'node:events';
import WebSocket from 'ws';
import { createServer } from '../server.js';
import { SHEETS } from '../public/magos.js';
import { plain } from '../public/avatar.js';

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
  for (const p of ['/server.js', '/../package.json', '/%2e%2e/server.js', '/package.json', '/README.md', '/.git/config', '/public/main.js', '/test/server.test.js', '/node_modules/ws/package.json', '/magos/brasa.webp', '/magos/brasa/duelo-zz.webp', '/magos/aprendiz/duelo-c0.webp', '/magos/brasa/../../main.js.webp', '/arte/magos3d.js']) assert.equal((await fetch('http://' + base + p)).status, 404);
  for (const p of ['/', '/main.js', '/art.js', '/stage.js', '/tutorial.js', '/audio.js', '/style.css', '/shared.js', '/walk.js', '/predict.js', '/camera.js', '/game.js', '/map.js', '/public/shared.js', '/public/walk.js', '/endereco', '/titulo.woff2', '/texto.woff2', '/texto-forte.woff2', '/manifest.webmanifest', '/icone-192.png', '/icone-512.png', '/magia.png', '/qr.svg', '/magos.js', '/crests.js', '/avatar.js', '/public/avatar.js', '/photos.js', '/builder.js', '/mirror.js']) assert.equal((await fetch('http://' + base + p)).status, 200, p);
  const photos = Object.entries(SHEETS).flatMap(([kind, looks]) => Object.entries(looks).flatMap(([look, s]) => Object.keys(s.pieces).map(n => `${look}/${kind}-${n}`)));
  while (photos.length) await Promise.all(photos.splice(0, 24).map(async n => { const r = await fetch(`http://${base}/magos/${n}.webp?v=1`); assert.equal(r.status, 200, n); assert.equal(r.headers.get('content-type'), 'image/webp'); await r.arrayBuffer(); }));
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
  assert.equal(game.phase, 'ready');
  game.phaseEnd = game.time; await wait(100);
  assert.equal(game.phase, 'play');
  cs[2].send('{"t":"leave"}'); await wait(200);
  assert.equal(game.phase, 'over');
  assert.equal(game.result.winner, cs[1].log[0].id);
  assert.ok(cs[1].log.some(m => m.t === 's' && m.ev.some(e => e.k === 'quit' && e.name === 'Mago')));
});

test('avatar: vai na entrada, muda no salão para todos verem e fica como está durante o duelo', async t => {
  const { server, game, wss } = createServer();
  t.after(() => { for (const c of wss.clients) c.terminate(); server.close(); server.closeAllConnections(); });
  server.listen(0, '127.0.0.1'); await once(server, 'listening');
  const open = async extra => { const ws = new WebSocket(`ws://127.0.0.1:${server.address().port}`); ws.log = []; ws.on('message', d => ws.log.push(JSON.parse(d))); await once(ws, 'open'); ws.send(JSON.stringify({ t: 'join', name: 'Mago', ...extra })); while (!ws.log.some(m => m.t === 'room')) await once(ws, 'message'); return ws; };
  const seen = (ws, who) => ws.log.filter(m => m.t === 'room').at(-1).players.find(p => p.id === who.log[0].id).avatar;
  const a = await open({ avatar: '147200104' }), b = await open({}), c = await open({ avatar: { x: 1 } }); await pause(60);
  assert.equal(seen(b, a), '147200104'); for (const ws of [b, c]) assert.equal(seen(a, ws), plain(ws.log[0].id));
  b.send(JSON.stringify({ t: 'avatar', avatar: '038431010' })); await pause(60); assert.equal(seen(a, b), '038431010');
  for (const bad of ['038431', 'zzzzzzzzz', 7, null, ['038431010']]) b.send(JSON.stringify({ t: 'avatar', avatar: bad })); await pause(60); assert.equal(seen(a, b), '038431010');
  // Quem volta para a sala com outro visual aparece com ele; no duelo, não.
  const { token, id } = c.log[0]; c.close(); await pause(40); const back = await open({ token, avatar: '000000000' }); assert.equal(back.log[0].id, id); await pause(40); assert.equal(seen(a, back), '000000000');
  a.send('{"t":"start"}'); while (game.phase !== 'reveal') await pause(5);
  b.send(JSON.stringify({ t: 'avatar', avatar: '147200104' })); back.close(); await pause(40); const again = await open({ token, avatar: '147200104' }); await pause(60);
  assert.equal(seen(a, b), '038431010'); assert.equal(seen(a, again), '000000000');
});

const room = async (t, n) => {
  const { server, game, wss } = createServer();
  t.after(() => { for (const c of wss.clients) c.terminate(); server.close(); server.closeAllConnections(); });
  server.listen(0, '127.0.0.1'); await once(server, 'listening'); const cs = [];
  for (let i = 0; i < n; i++) {
    const ws = new WebSocket(`ws://127.0.0.1:${server.address().port}`); ws.log = []; ws.ack = true; ws.on('message', d => { const m = JSON.parse(d); m.at = performance.now(); ws.log.push(m); if (m.t === 's' && ws.ack) ws.send(JSON.stringify({ t: 'k', q: m.q })); });
    await once(ws, 'open'); ws.send(JSON.stringify({ t: 'join', name: 'Mago ' + i })); while (!ws.log.length) await once(ws, 'message'); ws.id = ws.log[0].id; cs.push(ws);
  }
  cs[0].send('{"t":"start"}'); while (game.phase !== 'reveal') await new Promise(r => setTimeout(r, 5));
  return { game, cs, states: ws => ws.log.filter(m => m.t === 's') };
};
const pause = ms => new Promise(r => setTimeout(r, ms));

test('Wi-Fi travado: o servidor segura a fila e, na volta, manda só o estado mais novo, com os livros que caíram', async t => {
  const { game, cs: [good, stuck, old], states } = await room(t, 3); old.ack = false; await pause(250);
  stuck.ack = false; await pause(150); const got = states(stuck).at(-1).q, n = states(good).length; assert.ok(got > 0);
  await pause(700); const held = states(stuck).at(-1).q; assert.ok(held - got <= 12, `mandou ${held - got} sem resposta`); assert.ok(states(good).length - n > 15, 'os outros seguem recebendo');
  const books = [...game.crateHp.keys()].slice(0, 2); for (const i of books) game.breakCrate(i, 9); game.emit('hit', { id: 1, x: 0, y: 0, n: 1 }); await pause(150); assert.equal(states(stuck).at(-1).q, held);
  stuck.ack = true; stuck.send(JSON.stringify({ t: 'k', q: held })); await pause(200); const back = states(stuck).find(m => m.q === held + 1); assert.ok(back);
  assert.deepEqual(back.ev.filter(e => e.k === 'crate').map(e => e.i), books); assert.equal(back.ev.some(e => e.k === 'hit'), false, 'aviso velho não volta'); assert.ok(states(stuck).at(-1).q > held + 3);
  // Página aberta antes da atualização não confirma nada e continua funcionando.
  assert.ok(states(old).length > 25);
});

test('cada um recebe os dados do próprio mago, e o comando volta confirmado', async t => {
  const { game, cs, states } = await room(t, 2); await pause(120);
  for (const c of cs) { const p = game.player(c.id), { me } = states(c).at(-1); assert.deepEqual([me[2], me[3]], [Math.round(p.x * 100) / 100, Math.round(p.y * 100) / 100]); }
  cs[0].send(JSON.stringify({ t: 'i', n: 7, dx: 1, dy: 0, a: 0, f: false, q: 1 })); await pause(120); assert.equal(states(cs[0]).at(-1).me[0], 7); assert.equal(states(cs[1]).at(-1).me[0], 0);
  game.player(cs[1].id).alive = false; await pause(80); assert.equal(states(cs[1]).at(-1).me, undefined);
  for (const bad of [{ n: 'x' }, { c: 'x', n: 1e400 }, { c: -1e9, dx: 1 }, { q: 'x', k: 'nada' }, { k: { a: 1 } }]) cs[0].send(JSON.stringify({ t: 'i', dx: 0, dy: 0, a: 0, f: false, ...bad })); await pause(80);
  const p = game.player(cs[0].id); assert.ok(Number.isFinite(p.x + p.y + p.input.n)); assert.equal(cs[0].readyState, 1);
});

test('a contagem dura três segundos no relógio de verdade, e o horário das mensagens não oscila', async t => {
  const { game, cs: [a], states } = await room(t, 2); await pause(80); game.phaseEnd = game.time; while (game.phase !== 'ready') await pause(4);
  const t0 = performance.now(); while (game.phase === 'ready') await pause(4); const took = performance.now() - t0; assert.equal(game.phase, 'play'); assert.ok(Math.abs(took - 3000) < 80, `durou ${took}`); await pause(300);
  assert.deepEqual([...new Set(a.log.filter(m => m.t === 'room').map(m => m.phase))], ['lobby', 'reveal', 'ready', 'play']);
  const s = states(a).filter(m => m.c !== 0), off = s.map(m => m.at - m.c * 1000).sort((x, y) => x - y); assert.ok(s[0].c < -2.9 && s.at(-1).c > .1); for (let i = 1; i < s.length; i++) assert.ok(s[i].c > s[i - 1].c);
  assert.ok(off[Math.floor(off.length * .95)] - off[0] < 12, `horário oscila ${off[Math.floor(off.length * .95)] - off[0]} ms`);
  const rate = (s.length - 1) / (s.at(-1).at - s[0].at) * 1000; assert.ok(rate > 26 && rate < 32, `${rate} por segundo`);
});
