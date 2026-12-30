// Bandeiras das seis casas e a da academia, feitas por código. As cores e o logo de cada uma estão em HOUSES (shared.js).
import { HOUSES } from './shared.js';
// O pano é da cor escura da casa. A cor viva fica no logo e na barra, onde o elemento da casa mexe no tecido.
// O latão fica todo no varão: dois ponteiros opostos do relógio parado, com o eixo no meio.
const INK = '#17102b', BRASS = '#d9a441';

// Medidas para quem posiciona: altura em relação à largura, e o balanço no formato de LOOP (art.js), com quadros por volta
// e radianos por segundo. Assim dá para guardar os quadros com piece(). Parada (calm), basta um.
export const FLAG = { tall: 1.52, loop: [16, 1.6] };

// cut: corte da barra, da direita para a esquerda, num pano de 100 de largura. hem: até onde sobe a cor viva da barra.
// weave: padrão do tecido, e over: o que fica por cima do contorno. Cada peça é [traçado, cor, cor da linha, espessura].
// Os traçados usam só M, L, Q, C e Z com pontos absolutos, para cada ponto balançar com o pano.
const CUTS = {
  // Chama de duas línguas, como o chapéu, com o losango da runa no meio. Barra em labaredas, cinzas caindo no pano.
  brasa: {
    cut: 'L86 104C87.5 114 84 123 77 131C78 122.5 77.6 116 71.6 111C73.4 122 70 134.5 62.6 144C64 133.5 63.4 122.5 57.2 116C58.8 128 55 140.5 46.6 149.5C48.8 138 48.4 123.5 42.8 116C43.8 124.5 40.4 132 32.6 139.5C34.6 129.5 34 118.5 28.4 111C29.2 118.5 25.6 124.5 18 130C15.4 123 14 113 14 104Z',
    hem: 'L86 95C84.5 103 80.4 109.5 74.4 114C75 108 73.6 103.5 68.6 99.5C69.2 108.5 66.4 116 60.8 122.5C61.8 114 60 107.5 54.4 103C55 113.5 52 121.5 46 128.5C47.4 119.5 45.6 110 40.4 103.5C40.6 110.5 38 116.5 32.4 121.5C33.6 113.5 32 106 27 100C26.6 106.5 24 111 19 114.5C16.6 109 14.6 102 14 95Z',
    weave: [['M25 32L27.6 36L25 40L22.4 36ZM74 27L76.2 30.4L74 33.8L71.8 30.4ZM78.5 52L81 56L78.5 60L76 56ZM21 60L23.6 64L21 68L18.4 64ZM76 78L79 83L76 88L73 83ZM27 83L30 87.6L27 92.2L24 87.6Z', '#f0683c99']] },
  // Onda que se fecha em caracol, como o chapéu. Barra em onda e as marcas que a maré deixa ao subir.
  mare: {
    cut: 'L86 128C83 122 80.5 119 77 119C69 119 67 146 59 146C51 146 49 119 41 119C33 119 31 146 23 146C19.5 146 16.5 142 14 135.5Z',
    hem: 'L86 119C83 113.5 80.5 111 77 111C69 111 67 138 59 138C51 138 49 111 41 111C33 111 31 138 23 138C19.5 138 16.5 134 14 127.5Z',
    weave: [['M86 109C83 104 80.5 102 77 102C69 102 67 127 59 127C51 127 49 102 41 102C33 102 31 127 23 127C19.5 127 16.5 124 14 118M86 99C83 95 80.5 93.4 77 93.4C69 93.4 67 115 59 115C51 115 49 93.4 41 93.4C33 93.4 31 115 23 115C19.5 115 16.5 113 14 108', '', '#41b0ea80', 2.6]] },
  // Cogumelo do chapéu com o tronco aberto em raízes. Elas descem pelo pano e se juntam na ponta da barra.
  raiz: {
    cut: 'L86 94C86 114 66 117 57.6 129C53.8 135 51.6 142 50 149.5C48.4 142 46.2 135 42.4 129C34 117 14 114 14 94Z',
    hem: 'L86 84C85 106 62.5 110.5 54.4 122C52.2 126 51 131 50 136C49 131 47.8 126 45.6 122C37.5 110.5 15 106 14 84Z',
    weave: [['M27 82C24 104 45 112 49.5 136M36 89C36 106 47 116 50 136M50 88L50 136M64 89C64 106 53 116 50 136M73 82C76 104 55 112 50.5 136', '', '#93c94f80', 2.6]] },
  // Cata-vento do chapéu com cinco pás, uma por ciclone. Barra em cinco fitas varridas pelo vento, com o corte das pás.
  vento: {
    cut: 'L86 94Q85 108 73 113.5L71.6 90L71 104Q70 117 58.6 122.5L57.2 98L56.6 113Q55.6 126 44.2 131.5L42.8 106L42.2 122Q41.2 135 29.8 140.5L28.4 114L27.8 131Q26.8 144 14 149.5Z',
    hem: 'L86 85Q84.6 99.5 73.1 105.5L71.6 90L70.9 97Q69.6 109 58.7 115L57.2 98L56.5 106Q55.2 118 44.3 124L42.8 106L42.1 115Q40.8 127 29.9 133L28.4 114L27.7 124Q26.4 136 14 142Z',
    weave: [['M71.6 19.5L71.6 90L70.9 97Q69.6 109 58.7 115L57.2 98L57.2 21ZM42.8 21L42.8 106L42.1 115Q40.8 127 29.9 133L28.4 114L28.4 19.5Z', '#17102b20']] },
  // A lua passa na frente do sol. Barra mordida em arco, com a sombra subindo pelo pano e a lua pendurada na mordida.
  eclipse: {
    cut: 'L86 149.5C80 131 68 111 50 111C32 111 20 131 14 149.5Z',
    hem: 'L86 133C78 115 66 103 50 103C34 103 22 115 14 133Z',
    weave: [['M86 108C70 86 30 86 14 108L14 133C22 115 34 103 50 103C66 103 78 115 86 133Z', '#17102b40']],
    over: [['M50 112L50 124', '', INK, 2.4], ['M50 123C54.4 123 58 126.6 58 131C58 135.4 54.4 139 50 139C45.6 139 42 135.4 42 131C42 126.6 45.6 123 50 123Z', '#b57bea', INK, 3]] },
  // Três cristais, como o chapéu, com o do meio rachado. Barra em três pontas de cristal, com a metade direita na sombra.
  quartzo: {
    cut: 'L86 110L74 133L63.5 116L50 149.5L36.5 116L26 133L14 110Z',
    hem: 'L86 97.5L74 120.5L63 102.5L50 135.5L37 102.5L26 120.5L14 97.5Z',
    weave: [['M50 21L63.5 20.6L63.5 116L50 149.5ZM74 2L86 2L86 110L74 133ZM29 19.5L36.5 20.8L36.5 116L26 133L26 2L29 2Z', '#17102b30']] },
};

// A da academia é de quem ainda não tem casa: o relógio parado, num pano liso que acaba em ponta.
export const ACADEMY = { color: '#8a8ec0', dark: '#3d4168', cut: 'L86 121L50 148L14 121Z', hem: 'L86 111L50 138L14 111Z', weave: [],
  icon: 'M12 1A11 11 0 1 1 12 23A11 11 0 1 1 12 1ZM12 4.3A7.7 7.7 0 1 0 12 19.7A7.7 7.7 0 1 0 12 4.3ZM10.8 6.4L13.2 6.4L13.2 11.4L16.7 14.9L15 16.6L10.8 12.4Z' };

// ---------- montagem ----------
const look = casa => (casa === 'aprendiz' ? ACADEMY : CUTS[casa] && { ...HOUSES[casa], ...CUTS[casa] });
const ROD = 'M1.6 8L10.4 2L10.4 4.6L50 3.6L89.6 4.6L89.6 2L98.4 8L89.6 14L89.6 11.4L50 12.4L10.4 11.4L10.4 14Z';
const HUB = 'M50 1.6C53.5 1.6 56.4 4.5 56.4 8C56.4 11.5 53.5 14.4 50 14.4C46.5 14.4 43.6 11.5 43.6 8C43.6 4.5 46.5 1.6 50 1.6Z', PIN = 'M50 6L52 8L50 10L48 8Z';
// Alças e borda de cima do pano, iguais nas seis, e a luz das paredes do jogo: clara em cima e à esquerda.
const TOP = 'M14 20L14 2L29 2L29 19.5Q50 22.5 71 19.5L71 2L86 2L86 20', LIGHT = 'M14 2L29 2L29 5.5L18 5.5Q18.5 50 14 84ZM71 2L86 2L86 5.5L71 5.5Z';
const layers = h => [[ROD, BRASS, INK, 3], [HUB, BRASS, INK, 3], [PIN, INK], [TOP + h.cut, h.color], [TOP + h.hem, h.dark], ...h.weave,
  [LIGHT, '#ffffff22'], [TOP + h.cut, '', INK, 3], ...(h.over ?? [])];
// O logo: centro em (50, MID), LOGO vezes maior que no placar, com contorno EDGE por fora.
const MID = 64, LOGO = 2.1, EDGE = 2.4;

// Lê o traçado uma vez só. Reta comprida vira trechos curtos, para os lados do pano curvarem no balanço junto com o padrão.
function parse(d) {
  const out = []; let x, y, x0, y0;
  const line = (a, b) => { const n = Math.ceil(Math.abs(b - y) / 12) || 1, u = x, v = y; for (let i = 1; i <= n; i++) out.push(['L', u + (a - u) * i / n, v + (b - v) * i / n]); };
  for (const s of d.match(/[A-Z][^A-Z]*/g)) {
    const k = s[0], p = k === 'Z' ? [x0, y0] : s.match(/-?[\d.]+/g).map(Number);
    if (k === 'L' || k === 'Z') line(...p); if (k !== 'L') out.push(k === 'Z' ? [k] : [k, ...p]);
    [x, y] = p.slice(-2); if (k === 'M') [x0, y0] = p;
  }
  return out;
}
const ready = {};
const parts = k => ready[k] ??= { icon: new Path2D(HOUSES[k].icon), list: layers(look(k)).map(([d, ...pen]) => [parse(d), ...pen]) };
// s(y) diz quanto o pano andou para o lado na altura y.
function trace(c, cmds, s) {
  c.beginPath();
  for (const [k, a, b, d, e, f, g] of cmds) {
    if (k === 'L') c.lineTo(a + s(b), b); else if (k === 'C') c.bezierCurveTo(a + s(b), b, d + s(e), e, f + s(g), g);
    else if (k === 'Q') c.quadraticCurveTo(a + s(b), b, d + s(e), e); else if (k === 'M') c.moveTo(a + s(b), b); else c.closePath();
  }
}

// Bandeira pendurada, com o alto do varão centrado em (x, y) e largura w, contando as pontas do varão.
// t em segundos: o balanço cresce para baixo, chega atrasado à barra e se repete a cada volta de FLAG.loop.
export function flag(c, casa, { x, y, w, t = 0, calm = false }) {
  const h = HOUSES[casa]; if (!CUTS[casa]) return;
  const { icon, list } = parts(casa), s = calm ? () => 0 : y => Math.sin(t * FLAG.loop[1] - y / 55) * (y / 150) ** 2 * 5;
  c.save(); c.translate(x - w / 2, y); c.scale(w / 100, w / 100); c.lineJoin = 'round';
  for (const [cmds, fill, line, lw] of list) {
    trace(c, cmds, s);
    if (fill) { c.fillStyle = fill; c.fill(); }
    if (line) { c.strokeStyle = line; c.lineWidth = lw; c.stroke(); }
  }
  // O logo acompanha o pano inclinado, sem refazer o traçado.
  const k = (s(MID + 25) - s(MID - 25)) / 50; c.transform(1, 0, k, 1, 50 + s(MID) - k * MID, 0); c.translate(0, MID); c.scale(LOGO, LOGO); c.translate(-12, -12);
  c.strokeStyle = INK; c.lineWidth = EDGE; c.stroke(icon); c.fillStyle = h.color; c.fill(icon); c.restore();
}

// A mesma bandeira parada, em SVG, para o HTML. Ocupa a largura de quem a contém.
export function flagSvg(casa) {
  const h = look(casa); if (!h) return '';
  const path = ([d, fill, line, lw]) => `<path d="${d}" fill="${fill || 'none'}"${line ? ` stroke="${line}" stroke-width="${lw}"` : ''}/>`;
  return `<svg viewBox="0 0 100 ${FLAG.tall * 100}" stroke-linejoin="round" aria-hidden="true">${layers(h).map(path).join('')}<g transform="translate(50 ${MID}) scale(${LOGO}) translate(-12 -12)">${path([h.icon, '', INK, EDGE])}${path([h.icon, h.color])}</g></svg>`;
}
