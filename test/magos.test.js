import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFile, readdir } from 'node:fs/promises';
import { HOUSES } from '../public/shared.js';
import { SHEETS } from '../public/magos.js';
import { FLAG, flagSvg } from '../public/crests.js';

globalThis.Path2D = class {};   // só existe no navegador
const { TURN, shot } = await import('../public/art.js');

const NAMES = Object.keys(HOUSES), DIR = new URL('../public/magos/', import.meta.url), TAU = Math.PI * 2;

test('folhas dos magos: a tabela descreve as imagens que estão na pasta', async () => {
  assert.deepEqual(Object.keys(SHEETS).sort(), ['retratos', ...NAMES].sort());
  assert.deepEqual((await readdir(DIR)).sort(), Object.keys(SHEETS).map(n => n + '.webp').sort());
  assert.deepEqual([...SHEETS.retratos.who].sort(), [...NAMES].sort());
  for (const [name, { v, k, w, h, cells }] of Object.entries(SHEETS)) {
    const file = await readFile(new URL(name + '.webp', DIR));
    assert.equal(file.toString('latin1', 8, 16), 'WEBPVP8X', name);
    assert.deepEqual([1 + file.readUIntLE(24, 3), 1 + file.readUIntLE(27, 3)], [w, h], `${name}: tamanho da imagem`);
    assert.equal(createHash('sha1').update(file).digest('hex').slice(0, 8), v, `${name}: a versão no endereço muda com a imagem`);
    assert.equal(cells.length, (name === 'retratos' ? 30 : 117) * 6, `${name}: quadros`);
    for (let i = 0; i < cells.length; i += 6) {
      const [x, y, a, b, l, t] = cells.slice(i, i + 6);
      assert.ok(a > 0 && b > 0 && x >= 0 && y >= 0 && x + a <= w && y + b <= h, `${name}: quadro ${i / 6} fora da folha`);
      assert.ok(l < 0 && l + a > 0 && t < 0 && t + b > 0 && -t / k < 75, `${name}: quadro ${i / 6} longe do chão`);
    }
  }
});

test('foto do mago: toda direção e toda pose caem num quadro que existe, e a esquerda repete a direita', () => {
  const seen = new Set();
  for (let i = 0; i < 16; i++) for (const cast of [false, true]) for (let n = 0; n < 24; n++) {
    const face = i * TURN, walk = n < 4 ? 0 : (n - 3) / 21 * TAU, t = n / 5, f = shot(face, t, walk, cast);
    assert.ok(Number.isInteger(f) && f >= 0 && f < 117, `${i} ${cast} ${n}: ${f}`);
    assert.equal(shot(Math.PI - face, t, walk, cast), f, 'espelho');
    assert.equal(shot(face - 3 * TAU, t, walk, cast), f, 'voltas a mais');
    seen.add(f);
  }
  assert.equal(seen.size, 117, 'todas as fotos são usadas');
  assert.ok(shot(-TAU / 4, 0, 0, false) < 13 && shot(TAU / 4, 0, 0, false) >= 104, 'de costas ao subir, de frente ao descer');
});

test('bandeiras: cada casa tem a sua, com a cor e o logo dela', () => {
  assert.ok(FLAG.tall > 1);
  const all = NAMES.map(flagSvg);
  NAMES.forEach((n, i) => { for (const part of [HOUSES[n].color, HOUSES[n].dark, HOUSES[n].icon]) assert.ok(all[i].includes(part), n); });
  assert.equal(new Set(all).size, 6);
  assert.equal(new Set(NAMES.map(n => HOUSES[n].icon)).size, 6);
  assert.equal(flagSvg('nenhuma'), '');
});
