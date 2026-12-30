// Gera as fotos dos magos a partir do modelo 3D (magos3d.js), uma por peça do avatar (public/avatar.js).
// Uso: node arte/gerar.mjs [magos=brasa,mare] [tipos=duelo,retrato] [pecas=c0,h4]. Sem nada, gera tudo.
// Abra no navegador o endereço que aparecer; o programa fecha sozinho no fim.
import http from 'node:http'; import { createHash } from 'node:crypto'; import path from 'node:path'; import { mkdir, readFile, readdir, writeFile } from 'node:fs/promises'; import { fileURLToPath, pathToFileURL } from 'node:url';
const HERE = path.dirname(fileURLToPath(import.meta.url)), PUBLIC = path.join(HERE, '../public'), OUT = process.env.SAIDA ?? PUBLIC, TABLE = path.join(OUT, 'magos.js');
const PAGES = { '/': [HERE, 'magos.html', 'text/html'], '/magos3d.js': [HERE, 'magos3d.js', 'text/javascript'], '/avatar.js': [PUBLIC, 'avatar.js', 'text/javascript'] };
const sizes = {};
// A versão das fotos de um mago entra no endereço delas, para nenhum navegador juntar tabela nova com foto velha.
async function stamp(kind, look) {
  const dir = path.join(OUT, 'magos', look), hash = createHash('sha1'); for (const f of (await readdir(dir)).filter(f => f.startsWith(kind + '-')).sort()) hash.update(await readFile(path.join(dir, f)));
  return hash.digest('hex').slice(0, 8);
}
const show = v => JSON.stringify(v).replaceAll('"', '').replaceAll('null', '0');
const server = http.createServer(async (req, res) => {
  const name = new URL(req.url, 'http://x').pathname;
  if (req.method === 'GET') { const p = PAGES[name]; if (!p) { res.writeHead(404).end(); return; } res.writeHead(200, { 'content-type': p[2] + '; charset=utf-8' }).end(await readFile(path.join(p[0], p[1]))); return; }
  const parts = []; for await (const b of req) parts.push(b); const body = Buffer.concat(parts), photo = /^\/magos\/([a-z]+)\/([a-z]+)-([a-z0-9]+)\.webp$/.exec(name);
  if (photo) { const key = photo[2] + '/' + photo[1]; await mkdir(path.join(OUT, 'magos', photo[1]), { recursive: true }); await writeFile(path.join(OUT, name), body); sizes[key] = (sizes[key] ?? 0) + body.length; }
  if (name === '/tabela') {
    const made = JSON.parse(body), all = await import(pathToFileURL(TABLE)).then(m => structuredClone(m.SHEETS), () => ({}));
    for (const kind in made) for (const look in made[kind]) { all[kind] ??= {}; all[kind][look] = { v: await stamp(kind, look), pieces: { ...all[kind][look]?.pieces, ...made[kind][look] } }; }
    await writeFile(TABLE, `// Gerado por arte/gerar.mjs: não edite à mão. Fotos dos magos, por uso (duelo ou retrato), mago e peça. Em cada peça: quantas poses ela\n// tem e, de cada camada, a primeira direção em que ela aparece e, para cada fileira (ou uma só para todas), onde a foto começa (x, y)\n// e o tamanho (largura, altura), em pontos.\nexport const SHEETS = {\n${Object.entries(all).map(([kind, looks]) => `  ${kind}: {\n${Object.entries(looks).map(([l, s]) => `    ${l}: { v: '${s.v}', pieces: ${show(s.pieces)} },`).join('\n')}\n  },`).join('\n')}\n};\n`);
    for (const [k, n] of Object.entries(sizes)) console.log(k, Math.round(n / 1024) + ' KB');
  }
  if (name === '/erro') { console.error('Erro: ' + body); process.exitCode = 1; }
  res.end(); if (name === '/tabela' || name === '/erro') { server.close(() => process.exit()); server.closeAllConnections(); }
});
server.listen(Number(process.env.PORTA) || 0, '127.0.0.1', () => console.log(`Abra no navegador: http://127.0.0.1:${server.address().port}/?${process.argv.slice(2).join('&')}`));
