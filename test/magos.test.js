import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFile, readdir } from 'node:fs/promises';
import { HOUSES } from '../public/shared.js';
import { SHEETS } from '../public/magos.js';
import { CHOICES, FEMALE, LOOSE, random, read } from '../public/avatar.js';
import { EAR, KINDS, OPEN, band, names, pieces, rowsOf, still } from '../public/builder.js';
import { FLAG, flagSvg } from '../public/crests.js';

globalThis.Path2D = class {};   // só existe no navegador
const { TURN, shot } = await import('../public/art.js');

const NAMES = Object.keys(HOUSES), DIR = new URL('../public/magos/', import.meta.url), TAU = Math.PI * 2;
const each = (key, name) => CHOICES[key].slice(1).map((_, i) => name + (i + 1).toString(36));
const PIECES = ['c0', 'c1', ...each('hair', 'h'), ...each('beard', 'b'), ...[0, 1].flatMap(s => CHOICES.eyes.map((_, i) => `e${s}${i}`)), ...each('glass', 'g'), ...each('ear', 'j'), ...each('paint', 'p')];
// Largura e altura de uma imagem WebP, com ou sem perda.
const size = f => (f.toString('latin1', 12, 16) === 'VP8L' ? [1 + (f.readUInt32LE(21) & 0x3fff), 1 + (f.readUInt32LE(21) >>> 14 & 0x3fff)] : [1 + f.readUIntLE(24, 3), 1 + f.readUIntLE(27, 3)]);

test('fotos dos magos: toda peça do avatar existe em toda casa, e a tabela descreve as imagens que estão na pasta', async () => {
  assert.deepEqual(Object.keys(SHEETS), Object.keys(KINDS)); assert.deepEqual(Object.keys(SHEETS.duelo).sort(), [...NAMES].sort()); assert.deepEqual(Object.keys(SHEETS.retrato).sort(), ['aprendiz', ...NAMES].sort());
  assert.deepEqual((await readdir(DIR)).sort(), ['aprendiz', ...NAMES].sort());
  for (const look of ['aprendiz', ...NAMES]) assert.deepEqual((await readdir(new URL(look + '/', DIR))).sort(), Object.keys(SHEETS).filter(k => SHEETS[k][look]).flatMap(k => PIECES.map(p => `${k}-${p}.webp`)).sort(), look);
  for (const [kind, looks] of Object.entries(SHEETS)) for (const [look, { v, pieces: list }] of Object.entries(looks)) {
    const { k, rows, cols: every } = KINDS[kind], hash = createHash('sha1'); assert.deepEqual(Object.keys(list).sort(), [...PIECES].sort(), `${kind} ${look}`);
    for (const name of Object.keys(list).sort((a, b) => (`${kind}-${a}.webp` < `${kind}-${b}.webp` ? -1 : 1))) {
      const file = await readFile(new URL(`${look}/${kind}-${name}.webp`, DIR)), sheet = list[name], cols = sheet[0], at = `${kind} ${look} ${name}`; hash.update(file);
      assert.equal(file.toString('latin1', 8, 12), 'WEBP', at); assert.ok(cols === every || cols === (kind === 'duelo' ? 4 : 1), `${at}: ${cols} poses`);
      let wide = 0, tall = 0;
      for (let layer = 1; layer < sheet.length; layer++) for (const b of rowsOf(sheet, layer, rows).filter(Boolean)) {
        assert.equal(b.y, tall, `${at}: uma fileira embaixo da outra`); tall += b.h; wide = Math.max(wide, b.w * cols);
        assert.ok(b.w > 0 && b.h > 0 && b.l >= -47 * k && b.l + b.w <= 47 * k && b.t >= -72 * k && b.t + b.h <= 14 * k, `${at}: longe do mago`);
      }
      assert.deepEqual(size(file), [wide, tall], `${at}: tamanho da imagem`);
    }
    assert.equal(hash.digest('hex').slice(0, 8), v, `${kind} ${look}: a versão no endereço muda com as imagens`);
    for (const c of ['c0', 'c1']) assert.equal(rowsOf(list[c], 1, rows).filter(Boolean).length, rows, 'o corpo aparece em toda direção');
  }
});

test('peças do avatar: o corpo vem primeiro, o cabelo cobre o rosto, e a barba e os adornos voltam na abertura dele', () => {
  for (let i = 0; i < 400; i++) {
    const a = random(), list = pieces(a), at = n => list.findIndex(p => p.name === n), hair = 'h' + a.hair.toString(36);
    assert.deepEqual([list[0].name, list[1].name], ['c' + a.sex, 'c' + a.sex]); for (const n of names(a)) assert.ok(PIECES.includes(n), n);
    if (a.sex === FEMALE) assert.ok(!list.some(p => p.name[0] === 'b'));
    if (!a.hair) { assert.ok(!list.some(p => p.name[0] === 'h' || ['open', 'ear', 'both'].includes(p.over))); continue; }
    for (const [n, on] of [['b' + a.beard, a.beard], ['g' + a.glass, a.glass], ['j' + a.ear, a.ear]]) if (on) { assert.ok(at(n) < at(hair), n); assert.ok(list.findLastIndex(p => p.name === n) > at(hair), n); }
  }
  assert.equal(OPEN.length, CHOICES.hair.length); assert.equal(EAR.length, CHOICES.hair.length);
});

test('peças do avatar: a faixa que passa por cima do cabelo cabe no mago, e o brinco fica na frente da barba do lado de cá', () => {
  for (let hair = 1; hair < CHOICES.hair.length; hair++) for (let turn = 0; turn < 9; turn++) for (let pose = 0; pose < 13; pose++) for (const over of ['open', 'ear', 'beard', 'both']) {
    const [from, to] = band(hair, over, turn, pose); assert.ok(from <= to && from >= -99 && to <= 99, `${hair} ${over} ${turn}`); if (over === 'open' && turn < 4) assert.deepEqual([from, to], [0, 0], 'de costas o cabelo cobre tudo');
  }
  assert.deepEqual(band(0, undefined, 3, 0), [-99, 99]); assert.deepEqual(band(0, 'beard', 2, 0), [-99, 99]); assert.deepEqual(band(0, 'beard', 6, 0), [-99, 0]); assert.deepEqual(band(0, 'beard', 8, 0), [0, 0]);
  assert.deepEqual(band(7, 'both', 5, 0), [0, 0], 'as tranças cobrem a orelha'); assert.deepEqual(band(8, 'both', 5, 0), [-99, 0]);
  // O que é preso na cabeça usa uma foto por inclinação do corpo e só sobe e desce com ela.
  for (let i = 0; i < 13; i++) { const [j, up] = still(i); assert.ok(j >= 0 && j < 4 && Math.abs(up) < 2.5, `${i}: ${j} ${up}`); } for (const i of [0, 3, 9, 10]) assert.equal(still(i)[1], 0);
  for (const look of NAMES) for (let h = 1; h < CHOICES.hair.length; h++) assert.equal(SHEETS.duelo[look].pieces['h' + h.toString(36)][0], LOOSE.includes(h) ? 13 : 4);
  assert.equal(read('zz'), null);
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
  for (const t of [-.001, -.3, -7.77]) for (let i = 0; i < 16; i++) { const f = shot(i * TURN, t, 0, false); assert.ok(f >= 0 && f % 13 < 3, `relógio antes do zero: ${t} ${f}`); }
  assert.ok(shot(-TAU / 4, 0, 0, false) < 13 && shot(TAU / 4, 0, 0, false) >= 104, 'de costas ao subir, de frente ao descer');
});

test('bandeiras: cada casa tem a sua, com a cor e o logo dela, e a academia também', () => {
  assert.ok(FLAG.tall > 1);
  const all = NAMES.map(flagSvg);
  NAMES.forEach((n, i) => { for (const part of [HOUSES[n].color, HOUSES[n].dark, HOUSES[n].icon]) assert.ok(all[i].includes(part), n); });
  assert.equal(new Set([...all, flagSvg('aprendiz')]).size, 7); assert.match(flagSvg('aprendiz'), /^<svg/);
  assert.equal(new Set(NAMES.map(n => HOUSES[n].icon)).size, 6);
  assert.equal(flagSvg('nenhuma'), '');
});
