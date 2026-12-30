// Modo espectador: quem foi eliminado, ou só assiste, escolhe qual mago a câmera acompanha.
// Funções puras, sem página: recebem a notícia do servidor (S) e o estado da escolha (spy).
// spy = { id, pick }: id é o mago seguido ou WHOLE (salão inteiro); pick diz se a pessoa escolheu ou se foi automático.

export const WHOLE = -1;

const others = (S, me) => S.p.filter(q => q.al && q.id !== me);
const teamOf = (S, id) => S.p.find(q => q.id === id)?.tm ?? 0;

// O melhor mago para seguir sem escolha: nos times, um colega de pé; senão, quem tem mais vida.
export function best(S, me) {
  const tm = teamOf(S, me), list = others(S, me);
  return list.sort((a, b) => (tm ? (b.tm === tm) - (a.tm === tm) : 0) || b.hp - a.hp)[0]?.id ?? WHOLE;
}

// Quando cai o mago seguido (ou você): nos times, a câmera passa a um colega de pé; senão, a quem o derrubou.
export function handoff(S, e, me) {
  const tm = teamOf(S, me), mate = tm && others(S, me).some(q => q.tm === tm);
  return mate ? best(S, me) : e.by || WHOLE;
}

// Quem a câmera segue agora. big: tela grande (computador), onde sem escolha aparece o salão inteiro.
export function resolve(S, spy, { me, big }) {
  const list = others(S, me);
  if (!list.length) return WHOLE;
  if (spy.id === WHOLE) { if (spy.pick || big) return WHOLE; }
  else if (!spy.pick && big) return WHOLE;
  else if (list.some(q => q.id === spy.id)) return spy.id;
  return best(S, me);
}

// As opções na ordem das placas do alto da tela (times juntos), com o salão inteiro no começo.
export function options(S, me) {
  return [WHOLE, ...others(S, me).sort((a, b) => (a.tm || 0) - (b.tm || 0)).map(q => q.id)];
}

// Setas: a próxima opção (dir 1) ou a anterior (dir -1), dando a volta.
export function step(S, now, dir, me) {
  const list = options(S, me), i = Math.max(0, list.indexOf(now));
  return list[(i + dir + list.length) % list.length];
}

// O mago de pé mais perto de um ponto do salão (toque ou clique), até a distância r. O corpo fica 20 acima dos pés.
export function nearest(S, x, y, r, me) {
  let found = null, d = r;
  for (const q of others(S, me)) { const k = Math.hypot(q.x - x, q.y - 20 - y); if (k < d) { d = k; found = q.id; } }
  return found;
}
