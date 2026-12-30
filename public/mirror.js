// O espelho: a tela em que cada pessoa monta o seu avatar. Abre junto do nome e no salão. Cada escolha vale na hora, e Desfazer volta atrás.
import { CHOICES, FEMALE, random, read, write } from './avatar.js';
import { HOUSES } from './shared.js';
import { figure, snapshot, stockThumbs } from './art.js';
import { ACADEMY, flagSvg } from './crests.js';
import { calm } from './stage.js';

const $ = s => document.querySelector(s), box = $('#mirror');
const el = (tag, text, cls) => { const e = document.createElement(tag); if (text != null) e.textContent = text; if (cls) e.className = cls; return e; };

// As abas e o que se escolhe em cada uma: a chave do avatar, o nome e o recorte da miniatura (centro e lado, em unidades do jogo).
// Sem recorte, são amostras de cor.
const TABS = [
  ['Corpo', ['sex', 'Gênero', 2, -30, 78], ['skin', 'Tom de pele']],
  ['Cabelo', ['hair', 'Corte', 2, -20, 42], ['tint', 'Cor do cabelo']],
  ['Barba', ['beard', 'Barba', 3, -18, 34], ['tint', 'Cor do cabelo e da barba']],
  ['Rosto', ['eyes', 'Olhos', 3, -25, 25], ['paint', 'Pintura', 3, -25, 25]],
  ['Adornos', ['glass', 'Óculos', 2, -25, 28], ['ear', 'Brinco', 1, -24, 28]],
];
const BEARD = 2;   // a aba que só existe no masculino
// O que cada casa faz no cabelo e na barba.
const TOUCH = { brasa: 'as pontas do cabelo viram fogo', mare: 'as pontas do cabelo viram espuma do mar', raiz: 'nascem folhas e flores nos fios', vento: 'as pontas do cabelo clareiam como nuvem',
  quartzo: 'as pontas do cabelo viram cristal', eclipse: 'o cabelo ganha estrelas, e os olhos se acendem' };

const view = figure(6), groups = [], past = [];
let a, house = null, hung, tab = 0, run = 0, save, opener, seat, watcher;

// ---------- a página ----------
// Um grupo de escolhas. options: nome e, nas amostras, a cor. face faz o que aparece em cada uma.
function group(name, title, options, face, pick) {
  const f = el('fieldset'), head = el('legend', title), chosen = el('b'), grid = el('div'); head.append(chosen); f.append(head, grid);
  const items = options.map(([label, color], i) => {
    const l = el('label'), input = el('input'), e = face(color, i); input.type = 'radio'; input.name = name; input.setAttribute('aria-label', label); l.title = label;
    input.onchange = () => pick(i); l.append(input, e); grid.append(l); return { label, input, face: e, code: '' };
  });
  return { f, items, set(i) { items[i].input.checked = true; chosen.textContent = items[i].label; } };
}
const swatch = color => { const e = el('i'); e.style.background = color; return e; }, thumb = () => { const e = el('canvas'); e.width = e.height = 168; return e; };
TABS.forEach(([name, ...list], n) => {
  const t = el('button', name), p = el('div'); t.type = 'button'; t.id = 'tab' + n; p.id = 'panel' + n; t.setAttribute('role', 'tab'); t.setAttribute('aria-controls', p.id);
  p.setAttribute('role', 'tabpanel'); p.setAttribute('aria-labelledby', t.id); t.onclick = () => turnTo(n); $('#tabs').append(t); $('#panels').append(p);
  for (const [key, title, ...crop] of list) {
    const g = group(key + n, title, CHOICES[key].map(o => [].concat(o)), crop.length ? thumb : swatch, i => change({ ...a, [key]: i }));
    g.f.className = key + (crop.length ? ' thumbs' : ' paints'); if (key === 'sex') g.items.forEach(o => o.face.after(el('span', o.label)));
    p.append(g.f); groups.push(Object.assign(g, { n, key, crop }));
  }
});
const crest = d => { const e = el('i'); e.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${d.icon}" fill="${d.color}"/></svg>`; return e; };
const robes = [null, ...Object.keys(HOUSES)], robe = group('robe', 'Roupa', robes.map(h => [h ? HOUSES[h].name : 'Aprendiz']), (_, i) => crest(HOUSES[robes[i]] ?? ACADEMY), i => { house = robes[i]; sync(); });
robe.f.id = 'robes'; $('#pane').append(el('div'), view.e); $('#pane').after(robe.f);

// ---------- mostrar ----------
function note(s) {
  if (!house) return 'Assim você aparece no salão. No duelo, a casa sorteada veste você.';
  return `Se cair na Casa ${HOUSES[house].name}, ${s.hair || s.beard ? TOUCH[house] : house === 'eclipse' ? 'seus olhos se acendem' : 'esta é a sua roupa'}.`;
}
function sync() {
  const code = write(a), s = read(code), noBeard = s.sex === FEMALE;
  for (const g of groups) g.set(s[g.key]);
  robe.set(robes.indexOf(house)); $('#note').textContent = note(s); $('#undo').disabled = !past.length;
  // A bandeira troca junto com o mago, quando ele fica pronto.
  // A bandeira troca junto com o mago. Só a primeira não espera: em rede lenta, o lugar ficaria vazio.
  const hang = () => { if (hung !== house) { hung = house; $('#pane').firstElementChild.innerHTML = flagSvg(house ?? 'aprendiz'); } };
  if (hung === undefined) hang();
  view.show({ house, avatar: code }, hang);
  $('#tab' + BEARD).hidden = noBeard; if (noBeard && tab === BEARD) turnTo(BEARD - 1); else fill();
}
function turnTo(n) {
  if (tab !== n) $('#panels').scrollTop = 0; tab = n;
  for (const [i, t] of [...$('#tabs').children].entries()) { t.setAttribute('aria-selected', i === n); t.tabIndex = i === n ? 0 : -1; $('#panel' + i).hidden = i !== n; }
  fill();
}
// Cada miniatura é o próprio avatar com aquela escolha. Só refaz as que mudaram, uma por vez, e para se outra escolha vier antes do fim.
async function fill() {
  const mine = ++run;
  for (const { n, key, crop: [x, y, side], items } of groups) if (n === tab && side) for (const [i, o] of items.entries()) {
    const code = write({ ...a, [key]: i }); if (o.code === code) continue;
    const s = await snapshot(code); if (mine !== run) { s?.free(); return; } if (!s) continue;
    const c = o.face.getContext('2d'), w = o.face.width, k = w / side; c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, w, w); c.imageSmoothingQuality = 'high';
    c.setTransform(k, 0, 0, k, w / 2 - x * k, w / 2 - y * k); s.draw(c); s.free(); o.code = code;
  }
}

// ---------- mudar ----------
function put(next) { a = next; sync(); save(write(a)); }
function change(next) { past.push(a); put(next); }
// Sortear mantém o gênero: ele é escolha da pessoa.
$('#luck').onclick = () => { let r; do r = random(); while (r.sex !== a.sex); change(r); };
$('#undo').onclick = () => { put(past.pop()); if (!past.length) $('#luck').focus(); };
$('#done').onclick = close;
$('#tabs').onkeydown = e => {
  const list = [...$('#tabs').children].filter(t => !t.hidden), i = list.findIndex(t => t.tabIndex === 0), to = { ArrowLeft: i - 1, ArrowRight: i + 1, Home: 0, End: list.length - 1 }[e.key];
  if (to === undefined) return; e.preventDefault(); const t = list[(to + list.length) % list.length]; t.focus(); t.click();
};
addEventListener('keydown', e => { if (e.key === 'Escape' && !box.hidden) { e.preventDefault(); e.stopPropagation(); close(); } }, true);

// Abre com o avatar code. onChange recebe o novo a cada escolha.
export function open(code, onChange) {
  if (!box.hidden) return;
  a = read(code); save = onChange; past.length = 0; opener = document.activeElement; seat = !!opener?.closest('#seats'); stockThumbs(); box.hidden = false; for (const s of ['#lobby', '#tools']) $(s).inert = true;
  // No Android, o gesto de voltar fecha o espelho em vez de sair do jogo.
  if (typeof CloseWatcher !== 'undefined') { watcher = new CloseWatcher(); watcher.onclose = close; }
  turnTo(tab); sync(); if (!calm) view.play(); box.focus({ preventScroll: true });
}
export function close() {
  if (box.hidden) return;
  box.hidden = true; run++; const w = watcher; watcher = null; w?.destroy(); for (const s of ['#lobby', '#tools']) $(s).inert = false;
  // O lugar no salão é refeito a cada aviso da sala: o botão de agora pode ser outro.
  [opener, seat && $('#seats button'), $('#restyle'), $('#mine')].find(e => e?.isConnected && e.offsetParent && e !== document.body)?.focus({ preventScroll: true });
}
