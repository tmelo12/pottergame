// Tela deitada e sem zoom.
//
// Deitar: onde o navegador deixa travar a orientação (Chrome e outros no Android, em tela cheia), o aparelho
// fica na horizontal de verdade. Onde não deixa (Safari e todo navegador do iPhone), a página inteira gira
// 90 graus enquanto o aparelho está em pé, e quem joga deita o celular para a esquerda. Se o aparelho girar
// sozinho para a horizontal, o giro da página sai e fica a tela normal.
//
// Com a página girada, as coordenadas que o navegador entrega (toques, retângulos) continuam as da tela em pé.
// Quem desenha ou lê toques usa point() e box(), que devolvem tudo no "quadro": a página como quem joga vê.

const root = document.documentElement;
let want = localStorage.deitar === '1', turned = false, fw = innerWidth, fh = innerHeight, isTouch = () => false;
const changed = new Set();

export const deitado = () => turned;   // a página está girada agora
export const wanted = () => want;      // a pessoa pediu a tela deitada
export const width = () => fw;         // largura do quadro
export const height = () => fh;        // altura do quadro
export const onChange = f => changed.add(f);

// Ponto do navegador (clientX, clientY) no quadro. Giro de 90 graus no sentido do relógio.
export const point = (x, y) => (turned ? { x: y, y: fh - x } : { x, y });
// Retângulo de um elemento no quadro.
export function box(el) {
  const r = el.getBoundingClientRect();
  if (!turned) return r;
  const left = r.top, top = fh - r.right, w = r.height, h = r.width;
  return { left, top, x: left, y: top, width: w, height: h, right: left + w, bottom: top + h };
}

// Tamanhos de tela que antes eram media queries viram classes, porque com a página girada
// o navegador continua achando que a tela está em pé.
function apply() {
  const typing = document.activeElement?.matches?.('input:not([type=range],[type=radio])');
  const pw = innerWidth, ph = innerHeight;
  const next = want && isTouch() && ph > pw;
  // No Android o teclado encolhe a tela; com a página girada isso trocaria a largura toda. Espera o teclado sair.
  if (!(next && turned && typing)) {
    turned = next;
    fw = turned ? ph : pw; fh = turned ? pw : ph;
  }
  root.classList.toggle('deitado', turned);
  if (turned) {
    for (const [k, v] of [['--fw', fw], ['--fh', fh], ['--vw', fw / 100], ['--vh', fh / 100], ['--dvh', fh / 100]]) root.style.setProperty(k, v + 'px');
  } else for (const k of ['--fw', '--fh', '--vw', '--vh', '--dvh']) root.style.removeProperty(k);
  root.classList.toggle('narrow', fw <= 760 || fh <= 480);
  root.classList.toggle('tall', fw <= 760 && fh >= fw);
  root.classList.toggle('short', fh <= 480 && fw > fh);
  for (const f of changed) f();
}

const fullEl = () => document.fullscreenElement || document.webkitFullscreenElement;
async function lock() {
  if (!screen.orientation?.lock) return false;
  try { await screen.orientation.lock('landscape'); return true; } catch { return false; }
}

// Liga ou desliga a tela deitada. goFull abre a tela cheia, que o Android exige para travar.
// Devolve 'trava' (o aparelho ficou na horizontal), 'gira' (a página gira) ou 'pronto' (já estava deitado).
export async function toggle(goFull) {
  want = !want; localStorage.deitar = want ? '1' : '0';
  let how = 'pronto';
  if (want) {
    if (screen.orientation?.lock) {
      if (!fullEl() && goFull) await goFull().catch(() => {});
      if (await lock()) how = 'trava';
    }
    if (how !== 'trava' && innerHeight > innerWidth) how = 'gira';
  } else { try { screen.orientation?.unlock?.(); } catch { /* nada travado */ } }
  // Travado, o aparelho ainda leva um instante para virar; girar a página nesse meio tempo só piscaria.
  if (how === 'trava') setTimeout(apply, 400); else apply();
  return how;
}

export function setup(touch) {
  isTouch = touch;
  for (const e of ['resize', 'orientationchange']) addEventListener(e, apply);
  visualViewport?.addEventListener('resize', apply);
  addEventListener('focusout', () => setTimeout(apply, 50));
  // Ao entrar em tela cheia, com a tela deitada pedida, tenta travar de novo.
  for (const e of ['fullscreenchange', 'webkitfullscreenchange']) document.addEventListener(e, () => { if (want && fullEl()) lock().then(apply); else apply(); });
  apply();
}
export const refresh = apply;

// ---------- sem zoom ----------
// Pinça e toque duplo não aumentam a tela, no celular e no computador. A meta viewport e o
// touch-action do style.css já bastam no Android; o Safari do iPhone ignora os dois e precisa disto.
for (const t of ['gesturestart', 'gesturechange', 'gestureend']) document.addEventListener(t, e => e.preventDefault(), { passive: false });
document.addEventListener('touchmove', e => { if (e.scale !== undefined && e.scale !== 1) e.preventDefault(); }, { passive: false });
// No computador, a pinça do touchpad chega como roda com Ctrl, e o teclado tem Ctrl + e Ctrl -.
addEventListener('wheel', e => { if (e.ctrlKey) e.preventDefault(); }, { passive: false });
addEventListener('keydown', e => {
  if ((e.ctrlKey || e.metaKey) && (['+', '-', '=', '_', '0'].includes(e.key) || ['NumpadAdd', 'NumpadSubtract', 'Numpad0'].includes(e.code))) e.preventDefault();
}, true);
