// Trilha e efeitos sintetizados na hora pelo navegador. Composição própria, sem nenhum arquivo de áudio.
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), rnd = (a, b) => a + Math.random() * (b - a);
const hz = m => 440 * 2 ** ((m - 69) / 12);

// ---------- instrumentos ----------
export class Synth {
  // from: outro Synth de quem aproveitar o ruído e as cordas já calculados.
  constructor(ctx, from) {
    this.ctx = ctx; this.cords = from?.cords ?? new Map(); if (from) { this.white = from.white; return; }
    this.white = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    const d = this.white.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }
  env(out, t, vol, attack, dur) {
    const g = this.ctx.createGain(); g.gain.setValueAtTime(1e-4, t); g.gain.exponentialRampToValueAtTime(vol, t + attack);
    g.gain.exponentialRampToValueAtTime(1e-4, t + Math.max(dur, attack + .01)); g.connect(out); return g;
  }
  osc(out, t, type, f0, f1, dur, vol, attack = .004) {
    const o = this.ctx.createOscillator(); o.type = type; o.frequency.setValueAtTime(f0, t); if (f1 !== f0) o.frequency.exponentialRampToValueAtTime(f1, t + dur);
    o.connect(this.env(out, t, vol, attack, dur)); o.start(t); o.stop(t + dur + .03);
  }
  filter(type, f, q = .8) { const b = this.ctx.createBiquadFilter(); b.type = type; b.frequency.value = f; b.Q.value = q; return b; }
  hiss(out, t, dur, type, f0, f1, vol, { q = .8, attack = .004, mid = 0 } = {}) {
    const s = this.ctx.createBufferSource(), f = this.filter(type, f0, q); s.buffer = this.white; s.loop = true;
    f.frequency.setValueAtTime(f0, t); if (mid) f.frequency.exponentialRampToValueAtTime(mid, t + dur * .45); f.frequency.exponentialRampToValueAtTime(f1, t + dur);
    s.connect(f).connect(this.env(out, t, vol, attack, dur)); s.start(t, Math.random() * 1.5); s.stop(t + dur + .03);
  }
  // Som áspero (rosnado, grasnado, coaxo): a nota treme "rate" vezes por segundo.
  rasp(out, t, type, f0, f1, dur, vol, rate, tone, q = 1.4) {
    const am = this.ctx.createGain(), l = this.ctx.createOscillator(), depth = this.ctx.createGain(), f = this.filter('bandpass', tone, q);
    am.gain.value = .5; depth.gain.value = .5; l.type = 'triangle'; l.frequency.value = rate; l.connect(depth).connect(am.gain); l.start(t); l.stop(t + dur + .03);
    am.connect(f).connect(this.env(out, t, vol, .015, dur));
    const o = this.ctx.createOscillator(); o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + dur); o.connect(am); o.start(t); o.stop(t + dur + .03);
  }
  bell(out, t, f, dur, vol) { for (const [r, v, d] of [[1, .6, 1], [2.76, .26, .55], [5.4, .12, .3], [.5, .2, 1.1]]) this.osc(out, t, 'sine', f * r, f * r, dur * d, vol * v, .002); }
  // Corda dedilhada (Karplus-Strong), calculada uma vez por nota.
  string(m) {
    let s = this.cords.get(m);
    if (!s) {
      const sr = this.ctx.sampleRate, n = Math.max(2, Math.round(sr / hz(m) - .5)), len = Math.round(sr * (m < 50 ? 1.6 : 1.2)), buf = this.ctx.createBuffer(1, len, sr), d = buf.getChannelData(0);
      let p = 0, mean = 0, top = 1e-6; for (let i = 0; i < n; i++) { p = p * .5 + (Math.random() * 2 - 1) * .5; d[i] = p; mean += p / n; }
      for (let i = 0; i < n; i++) d[i] -= mean;
      const keep = m < 50 ? .995 : .997; for (let i = n; i < len; i++) d[i] = keep * .5 * (d[i - n] + d[Math.max(0, i - n - 1)]);
      for (let i = 0; i < len; i++) top = Math.max(top, Math.abs(d[i])); for (let i = 0; i < len; i++) d[i] *= Math.min(1, (len - i) / 2400) / top;
      this.cords.set(m, s = { buf, rate: hz(m) * (n + .5) / sr });
    }
    return s;
  }
  pluck(out, t, m, vol, pan = 0) {
    const s = this.ctx.createBufferSource(), g = this.ctx.createGain(), { buf, rate } = this.string(m); s.buffer = buf; s.playbackRate.value = rate; g.gain.value = vol;
    if (pan && this.ctx.createStereoPanner) { const p = this.ctx.createStereoPanner(); p.pan.value = pan; s.connect(g).connect(p).connect(out); } else s.connect(g).connect(out);
    s.start(t);
  }
  held(out, t, dur, vol, attack, release = .08) {
    const g = this.ctx.createGain(); attack = Math.min(attack, dur * .5); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + attack);
    g.gain.setValueAtTime(vol, t + Math.max(attack, dur - .06)); g.gain.linearRampToValueAtTime(0, t + dur + release); g.connect(out); return g;
  }
  flute(out, t, m, dur, vol) {
    const f = hz(m), g = this.held(out, t, dur, vol, .05), vib = this.ctx.createOscillator(), amt = this.ctx.createGain();
    vib.frequency.value = 5.2; amt.gain.setValueAtTime(0, t); amt.gain.linearRampToValueAtTime(f * .008, t + Math.min(.35, dur)); vib.connect(amt); vib.start(t); vib.stop(t + dur + .1);
    for (const [type, k, v] of [['sine', 1, .8], ['triangle', 2, .13], ['sine', 3, .05]]) { const o = this.ctx.createOscillator(), a = this.ctx.createGain(); o.type = type; o.frequency.value = f * k; a.gain.value = v; amt.connect(o.frequency); o.connect(a).connect(g); o.start(t); o.stop(t + dur + .1); }
    this.hiss(out, t, dur, 'bandpass', f * 2, f * 2, vol * .16, { q: 3, attack: .04 });
  }
  viola(out, t, m, dur, vol) {
    const f = this.filter('lowpass', 700, 1.2), g = this.held(out, t, dur, vol, .06); f.frequency.setValueAtTime(600, t); f.frequency.linearRampToValueAtTime(1700, t + Math.min(.3, dur)); f.connect(g);
    for (const c of [-5, 5]) { const o = this.ctx.createOscillator(); o.type = 'sawtooth'; o.frequency.value = hz(m); o.detune.value = c; o.connect(f); o.start(t); o.stop(t + dur + .1); }
  }
  pad(out, t, notes, dur, vol) {
    const f = this.filter('lowpass', 850, .5), g = this.held(out, t, dur, vol, dur * .35); f.connect(g);
    for (const m of notes) for (const c of [-7, 7]) { const o = this.ctx.createOscillator(); o.type = 'triangle'; o.frequency.value = hz(m); o.detune.value = c; o.connect(f); o.start(t); o.stop(t + dur + .1); }
  }
  // Montar um som cria dezenas de peças, e em celular isso pesa. Cada um é gravado à parte uma única vez, e depois só a
  // gravação toca. secs: duração. fine: fração da taxa do aparelho, que basta menor para sons sem agudos.
  record(tapes, key, live, secs, fine = 1) {
    if (tapes.has(key)) return false;
    tapes.set(key, null);   // gravando, ou aparelho sem gravação: segue ao vivo
    try {
      const sr = this.ctx.sampleRate * fine, off = new OfflineAudioContext(1, Math.ceil(secs * sr), sr);
      off.oncomplete = e => tapes.set(key, e.renderedBuffer); live(new Synth(off, this), off.destination, 0); off.startRendering()?.catch?.(() => {});
    } catch { /* aparelho sem gravação */ }
    return true;
  }
  // vary: quanto a afinação muda de uma vez para outra.
  tape(tapes, key, out, t, vary, live, ...how) {
    const b = tapes.get(key);
    if (b) { const s = this.ctx.createBufferSource(); s.buffer = b; if (vary) s.playbackRate.value = rnd(1 - vary, 1 + vary); s.connect(out); s.start(t); return; }
    live(this, out, t); this.record(tapes, key, live, ...how);
  }
  drum(out, t, vol, f = 88) { this.osc(out, t, 'sine', f * 1.8, f * .7, .26, vol, .002); this.hiss(out, t, .05, 'lowpass', 1400, 500, vol * .5); }
  wood(out, t, f, vol) { this.osc(out, t, 'triangle', f, f * .82, .045, vol, .001); this.hiss(out, t, .02, 'bandpass', f * 1.6, f * 1.6, vol * .6, { q: 2, attack: .001 }); }

  // ---------- orquestra ----------
  place(out, pan) { if (!pan || !this.ctx.createStereoPanner) return out; const p = this.ctx.createStereoPanner(); p.pan.value = pan; p.connect(out); return p; }
  // Vibrato em centésimos, para ligar no detune de várias vozes de uma vez.
  wobble(t, end, rate, cents, delay = .25) {
    const l = this.ctx.createOscillator(), a = this.ctx.createGain(); l.frequency.value = rate; a.gain.setValueAtTime(0, t); a.gain.linearRampToValueAtTime(cents, t + delay);
    l.connect(a); l.start(t); l.stop(end); return a;
  }
  voices(dest, t, end, list, wob) {
    for (const [type, f, c] of list) { const o = this.ctx.createOscillator(); o.type = type; o.frequency.value = f; o.detune.value = c; wob?.connect(o.detune); o.connect(dest); o.start(t); o.stop(end); }
  }
  // Naipe de cordas: duas serras levemente desafinadas por nota, um filtro e um vibrato para o acorde todo.
  strings(out, t, notes, dur, vol, attack = .3, bright = 2200, release = .35, pan = 0) {
    const end = t + dur + release + .05, f = this.filter('lowpass', bright, .6), g = this.held(this.place(out, pan), t, dur, vol / Math.sqrt(notes.length), attack, release);
    f.frequency.setValueAtTime(bright * .45, t); f.frequency.linearRampToValueAtTime(bright, t + Math.min(dur, attack + .25)); f.connect(g);
    this.voices(f, t, end, notes.flatMap(m => [['sawtooth', hz(m), rnd(-10, -6)], ['sawtooth', hz(m), rnd(6, 10)]]), this.wobble(t, end, 5.4, 9));
  }
  // Arcada curta (spiccato), o motor rítmico das cenas de ação.
  bow(out, t, m, vol, dur = .13, pan = 0) {
    const f = this.filter('lowpass', Math.min(5200, hz(m) * 6), .9); f.connect(this.env(this.place(out, pan), t, vol, .008, dur));
    this.voices(f, t, t + dur + .05, [['sawtooth', hz(m), -6], ['sawtooth', hz(m), 6]]);
  }
  // Metais: o filtro abre no ataque ("bwaa") e a nota entra um pouco abaixo, como num bocal.
  brass(out, t, m, dur, vol, bright = 1, pan = 0) {
    const fr = hz(m), end = t + dur + .2, f = this.filter('lowpass', fr * 1.2, 1.1), g = this.held(this.place(out, pan), t, dur, vol, .04, .14), w = this.wobble(t, end, 5, 5, .35);
    f.frequency.setValueAtTime(fr * 1.2, t); f.frequency.linearRampToValueAtTime(Math.min(9000, fr * (3 + 5 * bright)), t + .07); f.frequency.setTargetAtTime(Math.min(7000, fr * (2.2 + 3 * bright)), t + .09, .25); f.connect(g);
    for (const c of [-4, 4]) { const o = this.ctx.createOscillator(); o.type = 'sawtooth'; o.frequency.value = fr; o.detune.setValueAtTime(c - 35, t); o.detune.linearRampToValueAtTime(c, t + .05); w.connect(o.detune); o.connect(f); o.start(t); o.stop(end); }
  }
  celesta(out, t, m, vol, pan = 0) {
    const f = hz(m), o = this.place(out, pan);
    this.osc(o, t, 'sine', f, f, 1.6, vol, .002); this.osc(o, t, 'sine', f * 4, f * 4, .22, vol * .3, .001); this.osc(o, t, 'triangle', f * 2, f * 2, .5, vol * .1, .002);
  }
  // Coro: serras passando por três formantes da vogal.
  choir(out, t, notes, dur, vol, vowel = 'a') {
    const end = t + dur + .5, g = this.held(out, t, dur, vol / Math.sqrt(notes.length), Math.min(.6, dur * .4), .45), mix = this.ctx.createGain();
    for (const [fq, q, v] of VOWEL[vowel]) { const b = this.filter('bandpass', fq, q), a = this.ctx.createGain(); a.gain.value = v; mix.connect(b).connect(a).connect(g); }
    this.voices(mix, t, end, notes.flatMap(m => [['sawtooth', hz(m), rnd(-7, -2)], ['sawtooth', hz(m), rnd(4, 9)]]), this.wobble(t, end, 4.8, 14, .4));
  }
  timp(out, t, m, vol, dur = 1.1) {
    while (m > 55) m -= 12; while (m < 38) m += 12; // tímpanos ficam entre o ré e o sol graves
    const f = hz(m); this.osc(out, t, 'sine', f * 1.04, f, dur, vol, .003); this.osc(out, t, 'sine', f * 1.5, f * 1.49, dur * .4, vol * .3, .003); this.osc(out, t, 'sine', f * 2, f * 2, dur * .25, vol * .14, .003);
    this.hiss(out, t, .09, 'lowpass', 900, 250, vol * .45, { attack: .002 });
  }
  // Rufo de tímpano que cresce até o tempo seguinte.
  roll(out, t, m, dur, vol) {
    while (m > 55) m -= 12; while (m < 38) m += 12;
    const am = this.ctx.createGain(), l = this.ctx.createOscillator(), depth = this.ctx.createGain(), o = this.ctx.createOscillator();
    am.gain.value = .6; depth.gain.value = .4; l.frequency.value = 15; l.connect(depth).connect(am.gain); o.frequency.value = hz(m);
    o.connect(am).connect(this.env(out, t, vol, dur * .95, dur)); l.start(t); o.start(t); l.stop(t + dur + .05); o.stop(t + dur + .05);
    this.hiss(out, t, dur, 'lowpass', 400, 700, vol * .3, { attack: dur * .9 });
  }
  crash(out, t, vol, dur = 2.2) { this.hiss(out, t, dur, 'highpass', 4500, 3000, vol, { attack: .004, q: .5 }); this.hiss(out, t, dur * .5, 'bandpass', 9000, 7000, vol * .5, { q: .7, attack: .002 }); }
  // Prato ao contrário: cresce e corta na chegada da frase.
  swell(out, t, dur, vol) { this.hiss(out, t, dur, 'highpass', 2500, 6000, vol, { attack: dur * .94, q: .5 }); }
  snare(out, t, vol) { this.hiss(out, t, .14, 'bandpass', 2200, 1600, vol, { q: .6, attack: .002 }); this.osc(out, t, 'triangle', 210, 160, .07, vol * .5, .002); }
}

// ---------- trilha ----------
// Orquestra de fantasia: valsa misteriosa com celesta no salão de espera e marcha de duelo com metais na partida.
// Composição própria: nenhuma melodia vem de outra trilha.
const VOWEL = { a: [[730, 6, 3], [1100, 7, 1.7], [2600, 9, .6]], o: [[450, 6, 3], [800, 7, 1.4], [2500, 10, .4]] };
// Colcheias por compasso: valsa em 3/4 e duelo em 4/4.
export const BAR = { lobby: 6, duelo: 8 };
// Acordes: [baixo, ...vozes de cima], em notas MIDI.
const CH = {
  Dm: [38, 57, 62, 65], DmM7: [38, 57, 61, 65], Dm7: [38, 57, 60, 65], Dm6: [38, 57, 59, 65], BbM7: [34, 57, 62, 65], Gm: [43, 55, 58, 62], Eb: [39, 55, 58, 63],
  A7: [33, 55, 61, 64], F: [41, 57, 60, 65], Db: [37, 56, 61, 65], Bbm: [34, 58, 61, 65], Asus: [33, 57, 62, 64], A: [33, 57, 61, 64],
  Cm: [36, 55, 60, 63], Ab: [32, 56, 60, 63], Fm: [41, 56, 60, 65], G: [43, 55, 59, 62], Bb: [34, 58, 62, 65], E: [40, 56, 59, 64], Gsus: [43, 55, 60, 62],
};
// Melodias: [colcheia, duração em colcheias, nota], um item por compasso.
export const WALTZ = {
  harmony: { A: ['Dm', 'DmM7', 'Dm7', 'Dm6', 'BbM7', 'Gm', 'Eb', 'A7'], B: ['F', 'Db', 'Bbm', 'F', 'Gm', 'Eb', 'Asus', 'A'] },
  tune: {
    A: [[[0, 3, 81], [3, 1, 77], [4, 2, 74]], [[0, 2, 73], [2, 2, 76], [4, 2, 81]], [[0, 3, 84], [3, 1, 82], [4, 2, 81]], [[0, 3, 83], [3, 1, 81], [4, 2, 77]],
      [[0, 2, 77], [2, 1, 76], [3, 1, 74], [4, 2, 72]], [[0, 4, 74], [4, 2, 70]], [[0, 2, 79], [2, 2, 75], [4, 2, 82]], [[0, 2, 79], [2, 4, 73]]],
    B: [[[0, 3, 72], [3, 1, 74], [4, 2, 77]], [[0, 4, 80], [4, 2, 77]], [[0, 3, 77], [3, 1, 73], [4, 2, 70]], [[0, 6, 72]],
      [[0, 2, 74], [2, 2, 77], [4, 2, 79]], [[0, 3, 82], [3, 1, 79], [4, 2, 75]], [[0, 3, 74], [3, 3, 76]], [[0, 6, 73]]],
  },
};
export const MARCH = {
  harmony: { A: ['Cm', 'Ab', 'Fm', 'G', 'Cm', 'Eb', 'Db', 'G'], B: ['Ab', 'Bb', 'Eb', 'Cm', 'Fm', 'E', 'Gsus', 'G'] },
  tune: {
    A: [[[0, 2, 72], [2, 1, 70], [3, 1, 72], [4, 4, 75]], [[0, 3, 75], [3, 1, 72], [4, 4, 68]], [[0, 2, 68], [2, 2, 72], [4, 3, 77], [7, 1, 75]], [[0, 6, 74], [6, 1, 71], [7, 1, 74]],
      [[0, 2, 79], [2, 1, 77], [3, 1, 75], [4, 4, 72]], [[0, 3, 70], [3, 1, 72], [4, 4, 75]], [[0, 3, 77], [3, 1, 80], [4, 4, 77]], [[0, 4, 79], [4, 2, 74], [6, 2, 71]]],
    B: [[[0, 4, 75], [4, 2, 72], [6, 2, 77]], [[0, 4, 74], [4, 2, 70], [6, 2, 77]], [[0, 6, 79], [6, 2, 82]], [[0, 3, 79], [3, 1, 77], [4, 4, 75]],
      [[0, 4, 72], [4, 2, 75], [6, 2, 77]], [[0, 6, 80], [6, 2, 76]], [[0, 4, 74], [4, 4, 72]], [[0, 6, 71], [6, 2, 74]]],
  },
};
const FORMS = ['AABA', 'ABAB', 'AABB', 'ABBA'], ARPS = [[0, 1, 2, 1, 0, 1, 2, 1], [0, 2, 1, 2, 0, 2, 1, 2], [2, 1, 0, 1, 2, 1, 0, 1]], OST = [0, 0, 12, 0, 0, 0, 12, 7];
// Depois de 90 segundos o salão desaba: a marcha acelera e sobe meio tom.
const PACE = { lobby: .29, duelo: .227, queda: .2 }, TURN = Math.ceil(90 / (PACE.duelo * BAR.duelo)) * BAR.duelo, TURN_AT = TURN * PACE.duelo;
export const paceOf = (mode, k) => (mode === 'lobby' ? PACE.lobby : k < TURN ? PACE.duelo : PACE.queda);
export const timeOf = (mode, k) => (mode === 'lobby' || k <= TURN ? k * paceOf(mode, 0) : TURN_AT + (k - TURN) * PACE.queda);
const stepAfter = (mode, c) => Math.max(0, mode === 'lobby' || c <= TURN_AT ? Math.ceil(c / paceOf(mode, 0)) : TURN + Math.ceil((c - TURN_AT) / PACE.queda));

export function playStep(s, out, mode, k, t, level, seed) { (mode === 'lobby' ? waltz : march)(s, out, k, t, level, seed); }

function waltz(s, out, k, t) {
  const len = BAR.lobby, u = PACE.lobby, bar = Math.floor(k / len), p = k % len, b = bar % 8, sec = Math.floor(bar / 8), part = 'AABA'[sec % 4];
  const [low, ...tri] = CH[WALTZ.harmony[part][b]], line = WALTZ.tune[part][b].filter(n => n[0] === p);
  if (p === 0) { s.pluck(out, t, low, .34); s.strings(out, t, tri, len * u, .065, .5, 1300, .5); if (b === 0) s.timp(out, t, low, .2, 2); }
  // Harpa no "pá-pá" da valsa e, depois da primeira volta, em arpejo.
  if (p === 2 || p === 4) { s.pluck(out, t, tri[1], .12, -.3); s.pluck(out, t, tri[2], .12, .3); }
  if (sec && p % 2) s.pluck(out, t, tri[(p + bar) % 3] + 12, .06, .45);
  for (const [, d, m] of line) {
    if (part === 'A') { s.celesta(out, t, m, .15); if (sec % 4 === 1) s.flute(out, t, m - 12, d * u * .95, .035); }
    else { s.strings(out, t, [m - 12], d * u * .97, .09, .08, 2600, .25, -.15); if (d >= 3) s.celesta(out, t + u, m + 12, .045, .4); }
  }
  if (part === 'B' && p === 0) s.choir(out, t, tri, len * u, .05, 'o');
  if (b === 7 && p === 4) s.bell(out, t, hz(93), 1.2, .05);
}

function march(s, out, k, t, level, seed) {
  const len = BAR.duelo, bar = Math.floor(k / len), p = k % len, b = bar % 8, u = paceOf('duelo', k), fall = k >= TURN, tr = fall ? 1 : 0, lv = fall ? Math.max(level, 2) : level;
  const part = FORMS[seed % FORMS.length][Math.floor(bar / 8) % 4], [low, ...tri] = CH[MARCH.harmony[part][b]].map(m => m + tr), line = MARCH.tune[part][b].filter(n => n[0] === p);
  // Violoncelos e contrabaixos em ostinato curto: o motor do duelo.
  s.bow(out, t, low + 12 + OST[p], p % 4 === 0 ? .2 : .13);
  if (p === 0) { s.bow(out, t, low, .16, .2); s.timp(out, t, low, lv ? .55 : .38); if (lv < 2) s.strings(out, t, tri, len * u, .045, .4, 1200, .3); }
  if (lv >= 1) {
    s.bow(out, t, tri[ARPS[seed % 3][p]] + 12, .09, .11, p % 2 ? .35 : -.35);
    if (p === 6 || (p === 3 && bar % 2)) s.timp(out, t, low + (p === 6 ? 7 : 0), .3);
    for (const [, d, m0] of line) {
      const m = m0 + tr, dur = d * u * .94;
      if (part === 'A') s.brass(out, t, m, dur, .16, .6 + lv * .15);
      else { s.strings(out, t, [m + 12], dur, .12, .05, 4200, .2); if (lv >= 2) s.brass(out, t, m, dur, .09, .4); }
      if (lv >= 3) part === 'A' ? s.brass(out, t, m + 12, dur, .07, 1.1, .2) : s.bell(out, t, hz(m + 24), .6, .06);
    }
  }
  if (lv >= 2) {
    if (p === 0) { s.strings(out, t, [low + 12, ...tri], len * u, .1, .25, 1600, .3); s.choir(out, t, tri, len * u, .08, part === 'A' ? 'o' : 'a'); }
    if (p === 2 || p === 6) s.snare(out, t, .22); if (p === 7 || (p === 5 && bar % 2)) s.snare(out, t, .08);
    if (b === 0 && p === 0) s.crash(out, t, .25);
    if (b === 7 && p === 4) s.swell(out, t, 4 * u, .25);
  }
  if (lv >= 3) {
    if (p === 0 || (p === 3 && b % 2)) for (const m of tri.slice(0, 3)) s.brass(out, t, m - 12, u * (p ? 1 : 2), .07, .8);
    if (bar % 4 === 3 && p === 4) s.roll(out, t, low, 4 * u, .4);
  }
}

// Os mesmos instrumentos, tocando gravações: duração e taxa de cada um. A corda já é uma gravação.
// Os instrumentos da orquestra que não estão aqui (cordas, metais, coro, celesta, tímpanos...) tocam ao vivo; no ensaio
// antes do duelo (live = false) eles ficam em silêncio, porque não há gravação para aprontar.
const LASTS = { wood: () => [.09], drum: () => [.32], hiss: d => [d + .05], flute: (m, d) => [d + .15, .5], viola: (m, d) => [d + .15, .5], pad: (n, d) => [d + .15, .5] };
export function band(syn, tapes, use = (key, out, t, live, how) => syn.tape(tapes, key, out, t, 0, live, ...how), live = true) {
  const all = {};
  for (const k of Object.getOwnPropertyNames(Synth.prototype)) if (k !== 'constructor') all[k] = live ? (...a) => syn[k]?.(...a) : () => {};
  all.pluck = (...a) => syn.pluck(...a);
  for (const k in LASTS) all[k] = (out, t, ...a) => use(k + JSON.stringify(a), out, t, (s, o, at) => s[k](o, at, ...a), LASTS[k](...a));
  return all;
}

// ---------- efeitos ----------
const seq = (list, gap, f) => list.forEach((v, i) => f(v, i * gap, i));
const CAST = {
  brasa(s, o, t) { s.hiss(o, t, .2, 'lowpass', 3200, 500, .5); s.osc(o, t, 'sawtooth', 300, 120, .14, .13); },
  mare(s, o, t) { s.osc(o, t, 'sine', 380, 860, .11, .34); s.hiss(o, t, .15, 'bandpass', 900, 1800, .3, { q: 2 }); },
  raiz(s, o, t) { s.wood(o, t, 520, .4); s.osc(o, t, 'triangle', 250, 150, .13, .34); },
  vento(s, o, t) { s.hiss(o, t, .2, 'bandpass', 1300, 5200, .62, { q: 1.6, attack: .03 }); },
  eclipse(s, o, t) { s.osc(o, t, 'sawtooth', 420, 105, .18, .17); s.osc(o, t, 'sine', 210, 60, .2, .36); },
  quartzo(s, o, t) { s.bell(o, t, 1480, .28, .32); s.osc(o, t, 'triangle', 900, 1500, .08, .15); },
};
const GRAND = {
  brasa(s, o, t) { s.hiss(o, t, 1.5, 'lowpass', 300, 200, .8, { attack: .3, mid: 1800 }); seq([98, 131, 165, 196], .06, (f, d) => s.osc(o, t + d, 'sawtooth', f, f * 1.5, 1.1, .1, .1)); for (let i = 0; i < 14; i++) s.hiss(o, t + rnd(.1, 1.4), .03, 'highpass', 3000, 3000, rnd(.1, .3)); },
  mare(s, o, t) { s.hiss(o, t, 1.9, 'lowpass', 250, 180, 1, { attack: .5, mid: 2600 }); s.osc(o, t, 'sine', 70, 42, 1.4, .55, .2); seq([392, 523, 659], .12, (f, d) => s.osc(o, t + d, 'sine', f, f * 1.12, .5, .1, .05)); },
  raiz(s, o, t) { seq([50, 46, 43, 41, 38, 36], .1, (m, d) => s.pluck(o, t + d, m, .6)); s.rasp(o, t, 'sawtooth', 75, 130, 1.2, .8, 17, 420); s.hiss(o, t + .1, .9, 'bandpass', 500, 900, .4, { q: 3, attack: .2 }); },
  vento(s, o, t) { for (const d of [0, .32, .64]) s.hiss(o, t + d, .75, 'bandpass', 420, 500, .75, { q: 3.5, attack: .2, mid: 1900 }); s.osc(o, t, 'triangle', 196, 392, 1.1, .16, .2); },
  eclipse(s, o, t) { s.hiss(o, t, 1.1, 'highpass', 5000, 900, .4, { attack: .95 }); s.osc(o, t + .1, 'sine', 55, 41, 1.8, .7, .6); s.osc(o, t + .1, 'sawtooth', 110, 82, 1.6, .1, .6); s.osc(o, t + .1, 'sawtooth', 116, 87, 1.6, .1, .6); },
  quartzo(s, o, t) { seq([74, 79, 81, 86, 91, 93, 98, 103], .055, (m, d) => s.bell(o, t + d, hz(m), 1.1, .26)); s.hiss(o, t + .4, .5, 'highpass', 5000, 8000, .22); },
};
const TAKE = {
  coruja(s, o, t) { s.osc(o, t, 'sine', 430, 370, .17, .5, .04); s.osc(o, t + .24, 'sine', 445, 350, .34, .55, .05); },
  dragao(s, o, t) { s.rasp(o, t, 'sawtooth', 105, 72, .5, 1.3, 27, 480); s.hiss(o, t + .32, .4, 'lowpass', 2400, 400, .55, { attack: .05 }); },
  sapo(s, o, t) { for (const d of [0, .22]) s.rasp(o, t + d, 'square', 175, 135, .16, .8, 46, 720, 2); },
  lesma(s, o, t) { s.osc(o, t, 'sine', 300, 120, .16, .4, .02); s.osc(o, t + .14, 'sine', 130, 290, .2, .4, .02); s.hiss(o, t, .3, 'lowpass', 700, 300, .5); },
  gralha(s, o, t) { for (const d of [0, .23]) s.rasp(o, t + d, 'sawtooth', 900, 620, .18, 1, 62, 1550, 1.8); },
  raposa(s, o, t) { for (const d of [0, .15]) { s.osc(o, t + d, 'triangle', 720, 1500, .05, .4); s.osc(o, t + d + .05, 'triangle', 1500, 820, .08, .4); } },
  cha(s, o, t) { s.hiss(o, t, .42, 'bandpass', 800, 2300, .4, { q: 3, attack: .08 }); s.bell(o, t + .38, 2093, .5, .3); },
  cometa(s, o, t) { s.hiss(o, t, .5, 'bandpass', 500, 5200, .6, { q: 1.5, attack: .2 }); seq([88, 91, 95], .08, (m, d) => s.bell(o, t + .2 + d, hz(m), .5, .22)); },
  espelho(s, o, t) { s.bell(o, t, 1568, 1.1, .34); s.bell(o, t + .07, 2349, .9, .26); },
  vela(s, o, t) { seq([62, 65, 69], .1, (m, d) => { s.hiss(o, t + d, .1, 'bandpass', 1500, 2600, .5); s.pluck(o, t + d, m, .45); }); },
  relogio(s, o, t) { seq([0, .09, .22, .42, .74], 0, (d, _, i) => s.wood(o, t + d, 1900 - i * 220, .5)); s.bell(o, t + .78, 330, 1.3, .4); },
  bolo(s, o, t) { s.osc(o, t, 'sine', 190, 560, .13, .45); s.osc(o, t + .13, 'sine', 560, 250, .11, .4); s.osc(o, t + .24, 'sine', 250, 700, .16, .35); },
  tinta(s, o, t) { s.hiss(o, t, .28, 'lowpass', 1500, 180, .8); s.osc(o, t, 'sine', 260, 60, .24, .5); },
  geleia(s, o, t) { s.osc(o, t, 'sine', 130, 330, .17, .5, .02); s.osc(o, t + .14, 'sine', 110, 280, .2, .45, .02); },
};
const BEGIN = {
  nevoa(s, o, t) { s.hiss(o, t, 2.4, 'lowpass', 250, 250, .7, { attack: .9, mid: 700 }); },
  gelo(s, o, t) { for (let i = 0; i < 9; i++) s.bell(o, t + i * .07, rnd(1900, 4200), .5, .13); s.hiss(o, t, .8, 'highpass', 7000, 4000, .14, { attack: .2 }); },
  ponteiro(s, o, t) { for (let i = 0; i < 7; i++) { s.wood(o, t + i * .11, 420 + (i % 2) * 130, .5); s.hiss(o, t + i * .11, .06, 'bandpass', 1100, 700, .4, { q: 4 }); } s.osc(o, t, 'sawtooth', 65, 98, .9, .13, .1); },
  estrelas(s, o, t) { seq([98, 95, 91, 88, 86, 83, 79], .07, (m, d) => s.bell(o, t + d, hz(m), .7, .2)); },
  cha(s, o, t) { for (const d of [0, .16, .32]) s.bell(o, t + d, 1865, .5, .3); },
  troca() {},
};
export const FX = {
  ui: (s, o, t) => { s.pluck(o, t, 79, .22); s.wood(o, t, 1300, .1); },
  join: (s, o, t) => seq([67, 74], .09, (m, d) => s.pluck(o, t + d, m, .5)),
  leave: (s, o, t) => seq([70, 62], .09, (m, d) => s.pluck(o, t + d, m, .4)),
  tick: (s, o, t) => s.wood(o, t, 1900, .4),
  house: (s, o, t, e) => {
    const b = { brasa: 62, mare: 60, raiz: 55, vento: 67, eclipse: 58, quartzo: 69 }[e.h] ?? 60; seq([0, 7, 12, 16, 19], .06, (d, at) => s.pluck(o, t + at, b + d, .45));
    s.timp(o, t, b - 24, .6); s.brass(o, t + .28, b - 12, 1.1, .1, .5); s.brass(o, t + .28, b - 5, 1.1, .08, .5); s.celesta(o, t + .3, b + 24, .22); s.celesta(o, t + .45, b + 31, .12);
  },
  go: (s, o, t) => { s.timp(o, t, 48, .95); s.crash(o, t, .3, 1.6); for (const m of [48, 55, 60, 63]) s.brass(o, t, m, .45, .085, 1); seq([43, 50, 55, 62, 67, 74], .025, (m, d) => s.pluck(o, t + d, m, .35)); },
  count: (s, o, t) => { s.pluck(o, t, 50, .5); s.pluck(o, t, 62, .5); s.wood(o, t, 1300, .3); },
  fire: (s, o, t, e) => (CAST[e.h] ?? CAST.raiz)(s, o, t),
  hit: (s, o, t, e) => { s.osc(o, t, 'sine', 190, 65, .13, e.mine ? .75 : .45); s.hiss(o, t, .07, 'lowpass', 1800, 500, e.mine ? .6 : .35); if (e.mine) s.osc(o, t, 'square', 130, 80, .1, .14); },
  puff: (s, o, t) => s.hiss(o, t, .06, 'bandpass', 1400, 600, .3),
  crack: (s, o, t) => { s.wood(o, t, rnd(300, 380), .4); s.hiss(o, t, .05, 'bandpass', 1100, 700, .35); },
  crate: (s, o, t) => { s.hiss(o, t, .08, 'bandpass', 1500, 500, .7); s.osc(o, t, 'triangle', 170, 70, .13, .4); for (let i = 0; i < 6; i++) s.hiss(o, t + .04 + i * rnd(.025, .045), .035, 'highpass', rnd(2200, 4200), 2500, rnd(.1, .22)); },
  boom: (s, o, t, e) => {
    if (e.kind === 'raiz') { s.rasp(o, t, 'sawtooth', 70, 150, .4, 1, 22, 420); s.hiss(o, t, .35, 'lowpass', 900, 200, .7); s.osc(o, t, 'sine', 95, 45, .3, .5); }
    else if (e.kind === 'estrela') { s.bell(o, t, 1320, .7, .3); s.bell(o, t + .02, 1976, .5, .2); s.hiss(o, t, .25, 'bandpass', 2400, 600, .5); s.osc(o, t, 'sine', 140, 50, .22, .45); }
    else { const k = e.kind === 'runa' ? 1 : .7; s.hiss(o, t, .65 * k, 'lowpass', 1700, 110, 1 * k); s.osc(o, t, 'sine', 125, 32, .55 * k, .95 * k, .003); s.hiss(o, t, .05, 'highpass', 2500, 2500, .35 * k); }
  },
  rune: (s, o, t) => { s.osc(o, t, 'sine', 220, 440, .22, .36, .02); s.bell(o, t + .08, 880, .5, .14); },
  dash: (s, o, t) => s.hiss(o, t, .2, 'bandpass', 700, 800, .7, { q: 1.6, attack: .03, mid: 3400 }),
  shield: (s, o, t) => { s.bell(o, t, 1760, .7, .36); s.hiss(o, t, .08, 'highpass', 5000, 5000, .22); },
  hex: (s, o, t) => { TAKE.gralha(s, o, t); s.osc(o, t + .1, 'triangle', 600, 180, .5, .22); },
  take: (s, o, t, e) => { TAKE[e.type]?.(s, o, t); if (e.mine && !['tinta', 'geleia'].includes(e.type)) seq([79, 86], .07, (m, d) => s.pluck(o, t + d, m, .22)); },
  ko: (s, o, t, e) => { s.hiss(o, t, .45, 'lowpass', 1400, 150, .6); seq([67, 62, 58, 50], .1, (m, d) => s.pluck(o, t + d, m, .55)); s.bell(o, t, e.mine ? 98 : 196, e.mine ? 2.4 : 1, e.mine ? .7 : .28); },
  grand: (s, o, t, e) => { s.drum(o, t, .8, 62); (GRAND[e.h] ?? GRAND.raiz)(s, o, t); },
  warn: (s, o, t) => { for (const d of [0, .55]) s.bell(o, t + d, 294, 1.5, .6); },
  begin: (s, o, t, e) => BEGIN[e.type]?.(s, o, t),
  swap: (s, o, t) => { s.osc(o, t, 'sine', 260, 1700, .32, .34, .03); s.osc(o, t + .1, 'sine', 1700, 260, .36, .3, .03); s.hiss(o, t, .4, 'bandpass', 600, 700, .45, { q: 2, attack: .1, mid: 4000 }); },
  collapse: (s, o, t) => { s.hiss(o, t, 2.6, 'lowpass', 90, 90, 1.4, { attack: .4, mid: 260 }); s.osc(o, t, 'sine', 48, 34, 2.2, .75, .3); s.bell(o, t, 147, 2.6, .45); },
  heart: (s, o, t) => { s.osc(o, t, 'sine', 72, 44, .13, .75); s.osc(o, t + .2, 'sine', 64, 40, .15, .6); },
  step: (s, o, t, e) => (e.theme === 'terraco' ? s.hiss(o, t, .06, 'highpass', 2600, 3400, .2) : s.hiss(o, t, .045, 'lowpass', 750, 300, .42)),
  // Fanfarra de vitória: chamada dos metais, acorde de lá bemol e chegada em dó maior.
  win: (s, o, t) => {
    seq([[67, .15], [72, .15], [76, .15], [79, .42]], .17, ([m, d], at) => { s.brass(o, t + at, m, d, .13, 1); s.brass(o, t + at, m - 12, d, .07, .6); });
    s.roll(o, t + .5, 36, .95, .45); const a = t + 1, c = t + 1.45;
    for (const m of [56, 63, 68, 72, 75]) s.brass(o, a, m, .4, .055, .9);
    for (const m of [48, 55, 60, 64, 67, 72]) s.brass(o, c, m, 1.6, .05, 1);
    s.strings(o, c, [60, 64, 67, 72, 76], 1.9, .12, .05, 4000, .6); s.choir(o, c, [60, 64, 67], 1.9, .09, 'a'); s.timp(o, c, 36, 1); s.crash(o, c, .32, 2.8);
    seq([72, 76, 79, 84, 88, 91], .04, (m, d) => s.pluck(o, c + d, m, .28)); s.bell(o, c + .05, hz(96), 2, .1);
  },
  lose: (s, o, t) => {
    seq([[58, .42], [55, .42], [51, .42], [50, 1.6]], .44, ([m, d], at) => s.strings(o, t + at, [m], d, .16, .08, 1800, .3));
    s.strings(o, t, [43, 50, 55], 3, .09, .6, 900, .6); s.choir(o, t + .9, [55, 58, 62], 2.2, .06, 'o'); s.brass(o, t + 1.32, 50, 1.6, .08, .2); s.timp(o, t + 1.32, 43, .5, 2); s.celesta(o, t + 1.4, 86, .1);
  },
};

// Os efeitos que se repetem o tempo todo na partida: duração, o que muda o som e as opções. A última vale para as demais.
export const OFTEN = {
  fire: [.35, 'h', ['brasa', 'mare', 'vento', 'eclipse', 'quartzo', 'raiz']], hit: [.2, 'mine', [true, false]], boom: [.85, 'kind', ['runa', 'raiz', 'estrela', 'cinza']], step: [.1, 'theme', ['terraco', '']],
  puff: [.1], crack: [.1], crate: [.4], rune: [.7], dash: [.25], shield: [.85], tick: [.09], heart: [.4],
};
const pick = (kind, of, v) => [kind + (of ? v : ''), (s, o, at) => FX[kind](s, o, at, { [of]: v })];
export function effect(s, kind, out, t, e, tapes) {
  const [secs, of, all = []] = OFTEN[kind] ?? []; if (!secs) { FX[kind](s, out, t, e); return; }
  const [key, live] = pick(kind, of, all.includes(e[of]) ? e[of] : all.at(-1)); s.tape(tapes, key, out, t, .03, live, secs);
}
// Tudo o que o duelo vai tocar, para aprontar antes dele. Cada item apronta um som, ou devolve falso se ele já existe.
export function rehearsal(s, fx, notes) {
  const list = [], seen = new Set(), once = (key, save) => { if (!seen.has(key)) { seen.add(key); list.push(save); } };
  const all = band(s, notes, (key, out, t, live, how) => once(key, () => s.record(notes, key, live, ...how)), false); all.pluck = (out, t, m) => once(m, () => !s.cords.has(m) && !!s.string(m));
  for (const kind in OFTEN) { const [secs, of, opts = ['']] = OFTEN[kind]; for (const v of opts) { const [key, live] = pick(kind, of, v); list.push(() => s.record(fx, key, live, secs)); } }
  // A forma 1 passa pelas duas partes da melodia em 16 compassos.
  for (const from of [0, TURN]) for (let level = 0; level < 4; level++) for (let k = 0; k < BAR.duelo * 16; k++) playStep(all, null, 'duelo', from + k, 0, level, 1);
  return list;
}

// ---------- mesa de som ----------
export function wire(ctx) {
  const lim = ctx.createDynamicsCompressor(), mus = ctx.createGain(), fx = ctx.createGain(), duck = ctx.createGain(), tone = ctx.createBiquadFilter(), room = ctx.createConvolver(), wm = ctx.createGain(), wf = ctx.createGain(), floor = ctx.createBiquadFilter();
  lim.threshold.value = -10; lim.knee.value = 8; lim.ratio.value = 12; lim.attack.value = .003; lim.release.value = .18; lim.connect(ctx.destination);
  tone.type = 'lowpass'; tone.frequency.value = 18000; tone.Q.value = .5; wm.gain.value = .36; wf.gain.value = .2; floor.type = 'highpass'; floor.frequency.value = 35;
  const n = Math.round(ctx.sampleRate * 1.9), ir = ctx.createBuffer(2, n, ctx.sampleRate); for (let c = 0; c < 2; c++) { const d = ir.getChannelData(c); for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / n) ** 3.6; } room.buffer = ir;
  mus.connect(floor).connect(tone).connect(duck).connect(lim); fx.connect(lim); duck.connect(wm).connect(room); fx.connect(wf).connect(room); room.connect(lim);
  return { mus, fx, duck, tone };
}
export const volume = { musica: .6, efeitos: .8, mudo: false };
try { Object.assign(volume, JSON.parse(localStorage.som ?? '{}')); } catch { /* preferências ilegíveis: usa o padrão */ }
let ctx = null, syn, rig, track = null, todo = null;
const fxTapes = new Map(), duelTapes = new Map();
const ear = { x: 800, y: 480 }, last = {}, GAP = { fire: .035, hit: .03, puff: .06, crack: .05, crate: .04, boom: .04, step: .1, ui: .05 };
export const gains = v => ({ mus: v.mudo ? 0 : v.musica ** 1.6 * 1.15, fx: v.mudo ? 0 : v.efeitos ** 1.6 * 1.05 });
function apply() {
  if (!ctx) return;
  const g = gains(volume); rig.mus.gain.setTargetAtTime(g.mus, ctx.currentTime, .04); rig.fx.gain.setTargetAtTime(g.fx, ctx.currentTime, .04);
  if (volume.mudo) setTimeout(() => { if (volume.mudo) ctx.suspend(); }, 500); else ctx.resume();   // mudo não gasta processador
}
export function setVolume(k, v) { volume[k] = v; localStorage.som = JSON.stringify(volume); apply(); }
// O navegador só libera som depois de um toque ou clique.
export function unlock() {
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return;
  if (!ctx) { ctx = new AC({ latencyHint: 'interactive' }); rig = wire(ctx); syn = new Synth(ctx); const g = gains(volume); rig.mus.gain.value = g.mus; rig.fx.gain.value = g.fx; setInterval(pump, 60); }
  if (volume.mudo) ctx.suspend(); else if (ctx.state !== 'running' && !document.hidden) ctx.resume();
}
document.addEventListener('visibilitychange', () => { if (ctx) document.hidden || volume.mudo ? ctx.suspend() : ctx.resume(); });
const ready = () => ctx?.state === 'running' && !volume.mudo;
export const listen = (x, y) => { ear.x = x; ear.y = y; };
export function play(kind, e = {}) {
  if (!ready() || !FX[kind]) return;
  const now = ctx.currentTime; if (now - (last[kind] ?? -9) < (GAP[kind] ?? 0)) return; last[kind] = now;
  // Mais longe do seu mago soa mais baixo, e o lado acompanha a posição.
  const g = ctx.createGain(), away = e.mine || e.x === undefined ? 0 : Math.hypot(e.x - ear.x, e.y - ear.y); g.gain.value = e.mine || e.x === undefined ? 1 : clamp(1 - away / 1250, .16, .85);
  if (away && ctx.createStereoPanner) { const p = ctx.createStereoPanner(); p.pan.value = clamp((e.x - ear.x) / 800, -.75, .75); g.connect(p).connect(rig.fx); } else g.connect(rig.fx);
  effect(syn, kind, g, now + .005, e, fxTapes);
  if (['grand', 'ko', 'win', 'lose', 'collapse'].includes(kind)) { const d = rig.duck.gain; d.cancelScheduledValues(now); d.setTargetAtTime(.45, now, .03); d.setTargetAtTime(1, now + (kind === 'ko' ? .5 : 1.1), .3); }
}
// Abafa a música na névoa e no escuro.
export function mood(f) { if (ctx) rig.tone.frequency.setTargetAtTime(f, ctx.currentTime, .25); }
export function music(mode, clock, seed = 0) {
  if (track?.mode === mode) { track.clock = clock; return; }
  if (track?.bus) { const b = track.bus; b.gain.cancelScheduledValues(ctx.currentTime); b.gain.setTargetAtTime(0, ctx.currentTime, .3); setTimeout(() => b.disconnect(), 2500); }
  track = mode ? { mode, clock, seed, level: 0, band: null } : null;
}
export function intensity(n) { if (track) track.level = n; }
export const status = () => ({ estado: ctx?.state, modo: track?.mode ?? null, passo: track?.next, nivel: track?.level, relogio: track?.base === undefined ? null : ctx.currentTime - track.base + (ctx.outputLatency || ctx.baseLatency || 0) });
// Agenda as notas pelo relógio do servidor: aparelhos na mesma sala tocam juntos.
function pump() {
  if (ctx.state !== 'running') return;
  if (track?.mode !== 'duelo') { todo ??= rehearsal(syn, fxTapes, duelTapes); while (todo.length && !todo.shift()()); }   // um por vez, só fora da partida
  if (!track) return;
  const c = track.clock(); if (c == null) return;
  if (!gains(volume).mus) { track.next = undefined; return; }
  if (!track.bus) { track.band = band(syn, track.mode === 'duelo' ? duelTapes : new Map()); track.bus = ctx.createGain(); track.bus.gain.setValueAtTime(0, ctx.currentTime); track.bus.gain.linearRampToValueAtTime(1, ctx.currentTime + (track.mode === 'lobby' ? 1.5 : .05)); track.bus.connect(rig.mus); }
  const now = ctx.currentTime, base = now - c - (ctx.outputLatency || ctx.baseLatency || 0);
  track.base = track.base === undefined || Math.abs(base - track.base) > .08 ? base : track.base + (base - track.base) * .05;
  const at = k => timeOf(track.mode, k) + track.base;
  if (track.next === undefined || at(track.next) < now - .05 || at(track.next) > now + 1.2) track.next = stepAfter(track.mode, now - track.base);
  for (; at(track.next) < now + .3; track.next++) if (at(track.next) >= now) playStep(track.band, track.bus, track.mode, track.next, at(track.next), track.level, track.seed);
}
