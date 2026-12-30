import test from 'node:test';
import assert from 'node:assert/strict';

// O módulo de som espera um navegador; aqui basta o mínimo para ler a trilha.
globalThis.document = { addEventListener() {}, hidden: false }; globalThis.localStorage = {};
const { band, playStep, rehearsal, OFTEN, FX, BAR } = await import('../public/audio.js');

test('o ensaio grava toda nota que o duelo pode tocar', () => {
  const fx = new Map(), notes = new Map(), cords = new Map(), synth = { cords, string: m => cords.set(m, 1), record: (tapes, key) => !tapes.has(key) && !!tapes.set(key, 1) };
  for (const save of rehearsal(synth, fx, notes)) save();
  const missing = new Set(), all = band({ pluck(out, t, m) { if (!cords.has(m)) missing.add(m); } }, null, key => { if (!notes.has(key)) missing.add(key); });
  for (let seed = 0; seed < 12; seed++) for (let level = 0; level < 4; level++) for (let k = 0; k < BAR.duelo * 130; k++) playStep(all, null, 'duelo', k, 0, level, seed);
  // A orquestra da trilha (cordas, metais, coro, tímpanos) toca ao vivo; o que passa por gravação precisa estar pronto.
  assert.deepEqual([...missing], []);
  for (const kind in OFTEN) { assert.ok(FX[kind], kind); assert.ok([...fx.keys()].some(k => k.startsWith(kind)), kind); }
});
