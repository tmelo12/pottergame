import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';

// O servidor só entrega os arquivos da sua lista fechada. Um módulo novo que o navegador importa e
// não está na lista quebra o jogo inteiro, então todo import entre os arquivos de public/ precisa estar lá.
test('todo módulo que o navegador importa está na lista do servidor', () => {
  const server = readFileSync(new URL('../server.js', import.meta.url), 'utf8');
  const listed = new Set(server.match(/\[('[\w-]+'(?:,\s*'[\w-]+')*)\]\.map\(n => \[`\/\$\{n\}\.js`/)[1].match(/[\w-]+/g));
  for (const [, n] of server.matchAll(/'\/([\w-]+)\.js': \[/g)) listed.add(n);   // os que têm entrada própria, como game.js
  for (const f of readdirSync(new URL('../public/', import.meta.url)).filter(f => f.endsWith('.js'))) {
    const code = readFileSync(new URL(`../public/${f}`, import.meta.url), 'utf8');
    for (const [, name] of code.matchAll(/from '\.\/([\w-]+)\.js'/g)) assert.ok(listed.has(name), `${f} importa ${name}.js, que o servidor não entrega`);
  }
  // As regras do jogo também rodam no navegador (tutorial) e buscam os módulos pelo caminho da pasta.
  for (const f of ['game.js', 'map.js', ...readdirSync(new URL('../public/', import.meta.url)).filter(f => server.includes(`'/public/${f}': [`)).map(f => 'public/' + f)]) {
    const code = readFileSync(new URL('../' + f, import.meta.url), 'utf8');
    for (const [, path] of code.matchAll(/from '(\.[^']+)'/g)) { const url = new URL(path, 'http://x/' + f).pathname; assert.ok(server.includes(`'${url}': [`), `${f} importa ${url}, que o servidor não entrega`); }
  }
});
