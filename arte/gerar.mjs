// Gera as folhas de sprites dos magos a partir do modelo 3D (magos3d.js).
// Uso: node arte/gerar.mjs [casas separadas por vírgula]. Abra no navegador o endereço que aparecer; ele fecha sozinho no fim.
import http from 'node:http'; import { createHash } from 'node:crypto'; import path from 'node:path'; import { mkdir, readFile, writeFile } from 'node:fs/promises'; import { fileURLToPath, pathToFileURL } from 'node:url';
const HERE = path.dirname(fileURLToPath(import.meta.url)), OUT = process.env.SAIDA ?? path.join(HERE, '../public'), TABLE = path.join(OUT, 'magos.js'), PAGES = { '/': ['magos.html', 'text/html'], '/magos3d.js': ['magos3d.js', 'text/javascript'] };
await mkdir(path.join(OUT, 'magos'), { recursive: true });
const stamp = {};   // versão de cada folha: entra no endereço, para nenhum navegador juntar tabela nova com imagem velha
const server = http.createServer(async (req, res) => {
  const name = new URL(req.url, 'http://x').pathname;
  if (req.method === 'GET') { const p = PAGES[name]; if (!p) { res.writeHead(404).end(); return; } res.writeHead(200, { 'content-type': p[1] + '; charset=utf-8' }).end(await readFile(path.join(HERE, p[0]))); return; }
  const parts = []; for await (const b of req) parts.push(b); const body = Buffer.concat(parts);
  if (/^\/magos\/[a-z]+\.webp$/.test(name)) { await writeFile(path.join(OUT, name), body); stamp[path.basename(name, '.webp')] = createHash('sha1').update(body).digest('hex').slice(0, 8); console.log(name, Math.round(body.length / 1024) + ' KB'); }
  if (name === '/tabela') {
    const made = JSON.parse(body); for (const h in made) made[h].v = stamp[h];
    const old = await import(pathToFileURL(TABLE)).then(m => m.SHEETS, () => ({})), all = { ...old, ...made };
    await writeFile(TABLE, `// Gerado por arte/gerar.mjs: não edite à mão. Em cada casa, k são os pontos por unidade do jogo e cells traz, para cada\n// quadro, o lugar na folha (x, y, largura, altura) e onde ele começa em relação ao chão sob o mago.\nexport const SHEETS = {\n${Object.entries(all).map(([h, s]) => `  ${h}: { v: '${s.v}',${s.who ? ` who: ${JSON.stringify(s.who).replaceAll('"', "'")},` : ''} k: ${s.k}, w: ${s.w}, h: ${s.h}, cells: [${s.cells}] },`).join('\n')}\n};\n`);
    for (const [h, s] of Object.entries(made)) console.log(h, s.cells.length / 6, 'quadros,', s.w + ' × ' + s.h);
  }
  if (name === '/erro') { console.error('Erro: ' + body); process.exitCode = 1; }
  res.end(); if (name === '/tabela' || name === '/erro') server.close(() => process.exit());
  if (name === '/tabela' || name === '/erro') server.closeAllConnections();
});
server.listen(Number(process.env.PORTA) || 0, '127.0.0.1', () => console.log(`Abra no navegador: http://127.0.0.1:${server.address().port}/${process.argv[2] ? '?casas=' + process.argv[2] : ''}`));
