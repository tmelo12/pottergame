// Os magos em 3D: cada um é uma forma matemática (distância até a superfície), iluminada pela placa de vídeo.
// Daqui saem as fotos que o jogo usa. Unidades iguais às do jogo; y para cima e o mago olha para +z.
// A casa dá a roupa, o chapéu e o cajado. O corpo, o rosto, o cabelo e a barba são do avatar (public/avatar.js), e cada um sai
// numa foto separada, em cinza, para receber no aparelho a cor que a pessoa escolheu.
export const PITCH = 27 * Math.PI / 180;            // inclinação da câmera
export const BOX = { x: -47, y: -72, w: 94, h: 86 }; // quadro de cada foto, em unidades do jogo; (0,0) é o chão sob o mago
export const LOOKS = {
  aprendiz: { n: 0, main: '#4b4f82', trim: '#8a8ec0', hat: '#5a5f98', band: '#d9a441', orb: '#b9c1ea' },
  brasa: { n: 1, main: '#7d2a20', trim: '#f0683c', hat: '#3b1c1f', band: '#f0683c', orb: '#ffb04a' },
  mare: { n: 2, main: '#1f5a92', trim: '#7fd0f5', hat: '#41b0ea', band: '#eafaff', orb: '#7fe0ff' },
  raiz: { n: 3, main: '#3f6a2c', trim: '#93c94f', hat: '#7fb63f', band: '#f3eed0', orb: '#c9ef7a' },
  vento: { n: 4, main: '#66779a', trim: '#e9eef5', hat: '#4f5f82', band: '#d9a441', orb: '#f2f7ff' },
  quartzo: { n: 5, main: '#97406b', trim: '#f591bd', hat: '#8a3862', band: '#ffc4dc', orb: '#ffb3d3' },
  eclipse: { n: 6, main: '#3b2168', trim: '#b57bea', hat: '#47287a', band: '#b57bea', orb: '#ffe9a8' },
};
// O que cada foto mostra. O resto da cena continua lá, só para tapar o que fica atrás dela.
export const SHOW = { all: 0, base: 1, skin: 2, eyes: 3, brow: 4, hair: 5, hairFx: 6, beard: 7, beardFx: 8, glass: 9, ear: 10, paint: 11 };
// O cinza das peças que recebem cor no aparelho: metade da luz, para os claros não estourarem.
export const GREY = '#bababa';

const COMMON = `
const float PI = 3.14159265;
uniform vec4 uBox; uniform vec2 uAt, uSize; uniform float uDir, uWalk, uStep, uIdle, uCast, uPitch; uniform int uAA, uZero, uShow, uEyes, uGlass, uEar, uPaint;
uniform vec3 cMain, cTrim, cHat, cBand, cHair, cOrb, cSkin;
out vec4 frag;
float gBob, gLean, gT; vec3 gHR, gHL, gTip, gBut, gX, gF;

float smin(float a, float b, float k) { float h = max(k - abs(a - b), 0.) / k; return min(a, b) - h * h * k * .25; }
float smax(float a, float b, float k) { return -smin(-a, -b, k); }
mat2 rot(float a) { float c = cos(a), s = sin(a); return mat2(c, s, -s, c); }
float ell(vec3 p, vec3 r) { float a = length(p / r), b = length(p / (r * r)); return a * (a - 1.) / b; }
float cap(vec3 p, vec3 a, vec3 b, float ra, float rb) { vec3 q = p - a, d = b - a; float h = clamp(dot(q, d) / dot(d, d), 0., 1.); return length(q - d * h) - mix(ra, rb, h); }
float tor(vec3 p, float R, float r) { return length(vec2(length(p.xz) - R, p.y)) - r; }
vec2 U(vec2 a, vec2 b) { return a.x < b.x ? a : b; }
float hash(vec2 p) { return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5); }
// Cristal de seis lados, da base (y = 0) até a ponta em y = h.
float gem(vec3 p, float h, float r) { vec2 q = abs(p.xz); float hex = max(q.x * .866 + q.y * .5, q.y); return max((hex - r * clamp((h - p.y) / (1.7 * r), 0., 1.) * (.86 + .14 * clamp(p.y / (h * .6), 0., 1.))) * .82, max(-p.y - 2., p.y - h)); }
vec3 lay(vec3 p, vec3 at, vec3 up) { up = normalize(up); vec3 s = normalize(cross(up, vec3(.13, .2, 1.))), f = cross(s, up); p -= at; return vec3(dot(p, s), dot(p, up), dot(p, f)); }
vec3 world(vec3 p) { return p.x * gX + vec3(0., p.y, 0.) + p.z * gF; }
vec3 flip(vec3 p) { return vec3(abs(p.x), p.yz); }
// Repete em volta da cabeça, de w em w radianos, até n vezes para cada lado a partir da nuca. off .5: uma fileira desencontrada da outra. Devolve o ponto visto da mecha mais próxima (z para fora).
vec3 around(vec3 p, float w, float n, float off, out float id) { float a = atan(p.x, -p.z); id = clamp(floor(a / w - off + .5), -n, n - 2. * off) + off; float k = id * w, l = length(p.xz); return vec3(l * sin(a - k), p.y, l * cos(a - k)); }

void pose() {
  float s = sin(uWalk), c = cos(uWalk);
  gT = uStep > .5 ? uWalk : uIdle;
  gBob = uStep * abs(s) * 2. + (1. - uStep) * (sin(uIdle) * .4 + .2);
  gLean = uStep * .11 - uCast * .08;
  vec3 go = uStep * vec3(0., s * .7, c * 1.3) + vec3(0., (1. - uStep) * sin(uIdle) * .4, 0.);
  gHR = mix(vec3(-8.6, 16., 9.4), vec3(-5.4, 18.4, 14.5), uCast) + go;
  gTip = mix(vec3(-4.2, 25., 21.5), vec3(-2., 21.4, 30.), uCast) + go;
  gBut = gHR + (gHR - gTip) * .6;
  gHL = vec3(9.8, 12.6, 3.4) + uStep * vec3(-.6, abs(c) * 1.3, -c * 6.) + uCast * vec3(1.6, 2.4, -6.);
#if !FEM
  gHL.x += 1.6; gHR.x -= .8 * (1. - uCast);
#endif
  gF = vec3(cos(uDir), 0., sin(uDir)); gX = vec3(gF.z, 0., -gF.x);
}

// Materiais. Da casa:
#define ROBE 1.
#define HAT 4.
#define BRIM 5.
#define WOOD 7.
#define ORB 8.
#define BRASS 9.
#define BOOT 10.
#define FIRE 11.
#define GEM 12.
#define LEAF 13.
#define CLOTH 14.
#define MOON 15.
#define SLEEVE 16.
#define VANE 17.
#define LEG 18.
#define SASH 19.
#define DARK 20.
// Do avatar:
#define SKIN 2.
#define EYE 3.
#define LASH 21.
#define BROW 22.
#define LOCKS 6.
#define KNOT 23.
#define BUSH 24.
#define KNOB 25.
#define FRAME 26.
#define PATCH 27.
#define JEWEL 28.

#if FEM
// Vestido: corpete justo, cintura marcada e saia rodada até o chão.
const float LOW = 1.6;
float robeR(float y) { float u = clamp((y - 1.6) / 13.4, 0., 1.), v = clamp((y - 15.) / 9., 0., 1.); return 5.9 + 9.7 * pow(1. - u, .74) + 1.5 * smoothstep(0., .5, v) - 3.2 * smoothstep(.5, 1., v); }
#else
// Túnica: reta, curta e larga nos ombros, com a calça e a bota à mostra.
const float LOW = 5.2;
float robeR(float y) { float u = clamp((y - 5.2) / 18.8, 0., 1.); return 10.7 - 1.7 * smoothstep(0., .4, u) + 1.1 * smoothstep(.4, .7, u) - 4.4 * smoothstep(.74, 1., u); }
#endif
vec3 trunk(vec3 p) {
#if !FEM
  p.x /= 1. + .2 * smoothstep(13., 19.5, p.y);
#endif
  return p;
}
float robe(vec3 p) {
  float u = clamp((p.y - LOW) / 22.4, 0., 1.), k = (1. - u) * (1. - u); p.x -= uStep * cos(uWalk) * 2. * k; p.z += uStep * 1.6 * k; p = trunk(p);
#if FEM
  float wave = 1. * k * cos(atan(p.x, p.z) * 9. + gT * uStep);
#else
  float wave = .3 * k * cos(atan(p.x, p.z) * 6. + gT * uStep);
#endif
  float a = atan(p.x, p.z), r = robeR(p.y) + wave, l = length(p.xz);
#if H == 5
  float w = PI / 4.; l *= cos(mod(a + w * .5, w) - w * .5) * 1.03;
#endif
  return smax((l - r) * .74, abs(p.y - (LOW + 24.) * .5) - (24. - LOW) * .5 - .2, 1.8);
}
float brim(vec3 p, float R, float droop) { p.y += droop * dot(p.xz, p.xz); return ell(p, vec3(R, 1.5, R * .96)) * .8; }
// Onde o chapéu começa, seguindo a queda da aba: o cabelo não passa daqui para cima.
float hatFloor(vec3 h) {
  float q = min(dot(h.xz, h.xz), 330.);
#if H == 1
  return 37.8 - .004 * q;
#elif H == 2
  return 37.5 - .006 * q;
#elif H == 3
  return 37.6;
#elif H == 4
  return 37.2;
#elif H == 6
  return 37.7 - .007 * q;
#else
  return 37.7 - .008 * q;
#endif
}
// No capuz do Quartzo, o rosto e a frente do cabelo ficam de fora desta borda.
float hoodEdge(vec3 p) { return p.z + 2.8 - (p.y - 25.) * .46; }
`;

// O cabelo e a barba. Tudo cabe sob o chapéu; as mechas soltas balançam ao andar e, na casa do Vento, voam para trás.
const HEAD = `
vec3 sway(vec3 p, float top) {
  float k = smoothstep(top, top - 16., p.y);
  p.x += sin(p.y * .42 + gT) * .8 * k; p.z += uStep * 2.4 * k;
#if H == 4
  p.z += (3.4 + sin(gT + p.y * .3) * 1.1) * k * (1. - .5 * uStep); p.x += sin(gT + p.y * .22) * 1.3 * k;
#endif
#if H == 6
  // na Eclipse, o cabelo cai por fora da capa
  p.z += 4.6 * smoothstep(top + 1., top - 8., p.y) * smoothstep(2., -7., p.z);
#endif
  return p;
}
#if HAIR > 0
// t: 0 na raiz do cabelo, 1 na ponta. Serve para o toque de cada casa.
float tipOf(vec3 p) {
  float l = length(p.xz);
#if HAIR == 1
  return clamp(max((28.4 - p.y) / 3.2, p.z > 5. ? (36.9 - p.y) / 3.2 : 0.), 0., 1.);
#elif HAIR == 2
  return clamp((length(p - vec3(0., 32., -1.)) - 11.4) / 6., 0., 1.);
#elif HAIR == 3
  return clamp(p.z > 6.5 && p.y > 33. ? (37.6 - p.y) / 3.4 : (28.4 - p.y) / 7., 0., 1.);
#elif HAIR == 4
  return clamp((25.6 - p.y) / 9.6, 0., 1.);
#elif HAIR == 5
  return clamp((30. - p.y) / 10., 0., 1.);
#elif HAIR == 6
  return clamp((29. - p.y) / 11., 0., 1.);
#elif HAIR == 7
  return clamp((22.5 - p.y) / 11., 0., 1.);
#elif HAIR == 8
  return p.x < -11.4 || p.z < -10. ? clamp((26.5 - p.y) / 13., 0., 1.) : 0.;
#elif HAIR == 9
  return clamp((26. - p.y) / 9.5, 0., 1.);
#else
  return abs(p.x) > 11.6 ? clamp((26. - p.y) / 10.5, 0., 1.) : 0.;
#endif
}
// Devolve a distância até o cabelo e, em knot, até os elásticos e contas que o prendem.
float locks(vec3 p, out float knot) {
  knot = 1e4; float d, id; vec3 q = flip(p), k = sway(p, 28.), m = flip(k);
#if HAIR == 1
  // Curto: nuca aparada, costeletas e franja jogada para o lado
  d = ell(p - vec3(0., 31.9, -2.4), vec3(12., 10.4, 10.2)); d = smax(d, 25.4 - p.y - .3 * p.z, 1.6);
  d = smin(d, cap(q, vec3(10.7, 33.6, 2.6), vec3(10.6, 28.4, 3.8), 1.7, .8), 1.4);
  d = smin(d, cap(p, vec3(-8., 38., 6.), vec3(-4.6, 34.9, 10.2), 2.6, .7), .9); d = smin(d, cap(p, vec3(-3.4, 38.4, 8.4), vec3(1.6, 35., 11.4), 2.7, .7), .9);
  d = smin(d, cap(p, vec3(2., 38.4, 8.4), vec3(7.8, 34.9, 9.2), 2.7, .7), .9);
#elif HAIR == 2
  // Espetado: pontas para todo lado
  d = ell(p - vec3(0., 31.9, -2.2), vec3(11.6, 10.2, 10.)); d = smax(d, 24.8 - p.y - .3 * p.z, 1.4);
  vec3 s = around(p, .56, 4., 0., id); d = smin(d, cap(s, vec3(0., 33.4, 8.), vec3(0., 34.6 + .8 * sin(id * 2.6), 18.4), 3.3, .2), 1.);
  s = around(p, .56, 3., .5, id); d = smin(d, cap(s, vec3(0., 28.6, 7.4), vec3(0., 24.8 + .8 * cos(id * 2.), 16.2), 3.2, .2), 1.);
  for (int i = 0; i < 4; i++) { float x = float(i) - 1.5; d = smin(d, cap(p, vec3(x * 4.6, 38.2, 7.8 - abs(x)), vec3(x * 5.6 + 1.2, 33.9 + .5 * mod(float(i), 2.), 11.6 - abs(x) * 1.5), 2.5, .2), .6); }
#elif HAIR == 3
  // Chanel: na altura do queixo, com franja reta
  d = ell(p - vec3(0., 30.4, -1.8), vec3(13.4, 13.2, 11.6)); d = smax(d, 20.8 - p.y + .1 * (p.z + 4.), 1.8); d = smax(d, -ell(p - vec3(0., 27.4, 13.4), vec3(9.3, 10.4, 11.4)), 1.4);
  float f = ell(p - vec3(0., 31.2, .7), vec3(12.2, 11.4, 11.7)); f = smax(smax(f, 34.6 - p.y + .012 * p.x * p.x, .9), 1. - p.z, 1.); d = smin(d, f, .8);
#elif HAIR == 4
  // Comprido: cai pelas costas e em duas mechas na frente dos ombros
  d = ell(k - vec3(0., 27.4, -5.), vec3(12., 13., 7.8)); d = smin(d, ell(p - vec3(0., 32., -2.2), vec3(12., 10.2, 10.2)), 2.);
  d = smin(d, cap(m, vec3(10.6, 34., 2.6), vec3(11.2, 13.4, 5.4), 3.5, .9), 2.);
  d = smin(d, cap(q, vec3(.6, 39., 8.6), vec3(8.8, 34.2, 7.8), 2.7, 1.3), .9);
#elif HAIR == 5
  // Cacheado: cachos redondos em fileiras
  d = ell(p - vec3(0., 30.8, -2.4), vec3(12., 11., 10.2));
  vec3 s = around(p, .62, 3., 0., id); d = smin(d, length(s - vec3(0., 33.6, 11.4)) - 3.9, .7);
  s = around(p, .62, 4., .5, id); d = smin(d, length(s - vec3(0., 28.2, 11.8 - .5 * step(3.6, abs(id)))) - 3.8, .7);
  s = around(k, .62, 3., 0., id); d = smin(d, length(s - vec3(0., 22.8, 11.4)) - 3.6, .7);
  for (int i = 0; i < 4; i++) { float x = float(i) - 1.5; d = smin(d, length(p - vec3(x * 5., 36.6 - .5 * mod(float(i), 2.), 9.6 - .9 * x * x)) - 2.7, .5); }
#elif HAIR == 6
  // Black power: uma nuvem redonda
  d = ell(p - vec3(0., 31., -2.), vec3(17., 15.6, 14.8)); d = smax(d, -ell(p - vec3(0., 29., 14.6), vec3(9.8, 9.6, 12.4)), 2.2);
  d -= .42 * sin(p.x * 1.7) * sin(p.y * 1.7 + 1.) * sin(p.z * 1.7) + .16 * sin(p.x * 3.7 + 1.) * sin(p.y * 3.9) * sin(p.z * 3.5); d *= .8;
#elif HAIR == 7
  // Tranças: risca no meio e uma trança de cada lado, caindo na frente
  d = ell(p - vec3(0., 31.7, -2.4), vec3(12., 10.6, 10.2)); d = smax(d, 24. - p.y - .2 * p.z, 1.6); d = smin(d, cap(q, vec3(.5, 39., 8.4), vec3(9.4, 33.8, 7.), 2.5, 1.5), .9);
  vec3 A = vec3(11.4, 27.6, .6), B = vec3(12.8, 11.2, 6.4), D = B - A; float t = clamp(dot(m - A, D) / dot(D, D), 0., 1.); vec3 c = m - A - D * t; float s = t * 5.5;
  c.x += .55 * sin(s * 2. * PI); d = smin(d, (length(c * vec3(1., .8, 1.15)) - (3.1 - .9 * t) * (.8 + .28 * abs(sin(s * PI)))) * .8, .5);
  knot = length((m - B - vec3(-.1, .6, -.2)) * vec3(1., .8, 1.)) - 1.7; d = min(d, cap(m, B, B + vec3(.3, -3.4, 1.), 1.2, 1.7));
#elif HAIR == 8
  // Rabo de cavalo: preso atrás da orelha, cai por cima do ombro. Fica do lado que a câmera vê, para aparecer também de frente
  d = ell(p - vec3(0., 31.8, -2.4), vec3(11.8, 10.3, 10.2)); d = smax(d, 24.4 - p.y - .3 * p.z, 1.6); d = smin(d, cap(p, vec3(-3.4, 39., 8.6), vec3(7.8, 34.4, 8.6), 2.8, 1.), .9); d = smin(d, cap(p, vec3(-3.4, 39., 8.2), vec3(-9.4, 34., 6.4), 2.4, .9), .9);
  float t = cap(k, vec3(-12.4, 29.6, -9.6), vec3(-17., 24., -8.2), 3.4, 4.5); t = smin(t, cap(k, vec3(-17., 24., -8.2), vec3(-16.4, 9.6, -1.4), 4.5, .5), 1.8); d = min(d, t);
  knot = cap(p, vec3(-9.4, 30.4, -7.6), vec3(-10.8, 30.1, -8.6), 2.7, 2.7);
#elif HAIR == 9
  // Dreads: cordões em volta da cabeça, alguns com contas
  d = ell(p - vec3(0., 32., -2.4), vec3(11.8, 10.2, 10.2)); d = smax(d, 25. - p.y, 1.6);
  vec3 s = around(k, .37, 6., 0., id); float L = 16.4 + 2.2 * sin(id * 2.3); d = smin(d, cap(s, vec3(0., 34., 10.2), vec3(0., L, 12.8 - .16 * abs(id)), 2., 1.7), .5); knot = length((s - vec3(0., L + 2.4, 12.7 - .16 * abs(id))) * vec3(1., .7, 1.)) - 2.2 + 9. * step(.5, mod(id, 3.));
  s = around(k, .37, 5., .5, id); d = smin(d, cap(s, vec3(0., 34., 9.4), vec3(0., 20.4 + 1.6 * cos(id * 3.1), 14.), 2., 1.6), .5);
  for (int i = 0; i < 4; i++) { float x = float(i) - 1.5; d = smin(d, cap(p, vec3(x * 4.6, 39., 8.2 - abs(x)), vec3(x * 5.2 - .8, 34.6 + .7 * mod(float(i), 2.), 11.3 - abs(x) * 1.4), 1.8, 1.5), .4); }
#else
  // Maria-chiquinha: um tufo de cada lado, com franja
  d = ell(p - vec3(0., 31.8, -2.4), vec3(11.9, 10.4, 10.2)); d = smax(d, 24.4 - p.y - .3 * p.z, 1.6); float f = ell(p - vec3(0., 31.2, .7), vec3(11.9, 11.3, 11.5)); f = smax(smax(f, 35. - p.y + .02 * p.x * p.x, .9), 1.5 - p.z, 1.); d = smin(d, f, .8);
  d = min(d, smin(cap(m, vec3(14.6, 30., -2.2), vec3(17.6, 24., -1.6), 3.8, 4.6), cap(m, vec3(17.6, 24., -1.6), vec3(18.4, 13.6, .4), 4.6, .5), 1.6)); knot = cap(q, vec3(11.8, 30.4, -2.2), vec3(13., 30.3, -2.2), 2.6, 2.6);
#endif
  return d;
}
#endif
#if BEARD > 0
float stubOf(vec3 p) {
#if BEARD == 4
  return clamp((24. - p.y) / 12.5, 0., 1.);
#elif BEARD == 5
  return clamp((21.5 - p.y) / 10.5, 0., 1.);
#elif BEARD == 2
  return clamp((24.4 - p.y) / 7., 0., 1.);
#elif BEARD == 3
  return clamp((25. - p.y) / 6., 0., 1.);
#else
  return clamp((abs(p.x) - 3.4) / 4.4, 0., 1.);
#endif
}
float bush(vec3 p, out float knob) {
  knob = 1e4; vec3 q = flip(p), k = sway(p, 25.), m = flip(k); float d;
  // bigode
#if BEARD == 1
  d = cap(q, vec3(.2, 28.1, 12.), vec3(4., 27., 11.4), 1.7, 1.7); d = smin(d, cap(q, vec3(4., 27., 11.4), vec3(8.6, 29.4, 9.2), 1.7, .4), .8);
#else
  d = cap(q, vec3(.3, 28., 11.6), vec3(5.4, 25.6, 9.9), 1.6, .8);
#endif
#if BEARD == 2
  d = min(d, smin(cap(k, vec3(0., 23.4, 10.4), vec3(0., 16.4, 12.4), 2.9, .4), ell(p - vec3(0., 23.6, 9.4), vec3(4.2, 2.4, 2.8)), 1.));
#elif BEARD >= 3
  // costeletas e queixo: uma casca em volta do rosto, com a boca e as bochechas livres
  float j = ell(p - vec3(0., 27.2, .8), vec3(11.6, 8.8, 11.)); j = smax(j, -ell(p - vec3(0., 31.6, 13.2), vec3(9.4, 6.4, 10.4)), 1.); j = smax(smax(j, p.y - 32.4, 1.), -p.z - 1., 1.);
  j -= .22 * sin(p.x * 1.5) * sin(p.y * 1.3 + 1.); d = smin(d, j * .9, .5);
#endif
#if BEARD == 4
  vec3 w = k; w.x += .7 * sin(w.y * .55); float g = smin(ell(w - vec3(0., 21.4, 9.), vec3(7.6, 7.6, 4.6)), cap(w, vec3(0., 18., 10.), vec3(0., 9.6, 13.4), 4.8, .5), 2.6); g -= .3 * sin(w.x * 1.5) * smoothstep(1., 0., g); d = smin(d, g * .9, .8);
#elif BEARD == 5
  vec3 A = vec3(0., 21.4, 10.8), B = vec3(0., 11., 13.6), D = B - A; float t = clamp(dot(k - A, D) / dot(D, D), 0., 1.); vec3 c = k - A - D * t; float s = t * 3.5; c.x += .5 * sin(s * 2. * PI);
  d = smin(d, (length(c * vec3(1., .8, 1.1)) - (3.5 - 1.1 * t) * (.8 + .28 * abs(sin(s * PI)))) * .8, .6); knob = length((k - B) * vec3(1., .75, 1.)) - 1.8; d = min(d, cap(k, B, B + vec3(0., -3.4, .6), 1., 1.6));
#endif
  return d;
}
#endif
`;

// Chapéu, capa e ponta do cajado de cada casa.
const HOUSE = {
  0: `
vec2 own(vec3 p, vec3 h) {
  vec2 r = vec2(brim(h - vec3(0., 38.4, 0.), 16.4, .008), BRIM);
  float w = sin(gT) * .8, u = clamp((h.y - 38.) / 24., 0., 1.); vec3 q = h; q.x -= (3.4 + w * 1.6) * u * u * u; q.z += 8.5 * u * u; float d = smax((length(q.xz) - 10.8 * pow(1. - u, .86) - .9) * .72, max(37.6 - q.y, q.y - 61.6), 1.2);
  r = U(r, vec2(d, HAT));
  r = U(r, vec2(length(p - gTip) - 3.1, ORB));
  return r;
}`,
  1: `
vec2 own(vec3 p, vec3 h) {
  vec2 r = vec2(brim(h - vec3(0., 38.6, 0.), 16.8, .004), BRIM);
  vec3 q = h; float up = smoothstep(43., 66., q.y); q.x += sin(q.y * .23 - gT) * 2.6 * up; q.z += cos(q.y * .2 - gT) * 1.4 * up;
  float s = sin(gT), c = cos(gT), d = cap(q, vec3(0., 41., 0.), vec3(0., 50., -.5), 9.4, 8.);
  d = smin(d, cap(q, vec3(0., 50., -.5), vec3(.5, 65.6, -2.5), 7.8, .5), 3.);
  d = smin(d, cap(q, vec3(-6., 42., 0.), vec3(-11., 56. + s * 1.6, -1.), 5.4, .4), 2.4);
  d = smin(d, cap(q, vec3(6., 42., 1.), vec3(11., 53.5 + c * 1.6, 0.), 5.2, .4), 2.4);
  d = smin(d, cap(q, vec3(0., 42., -6.), vec3(1., 54. - s * 1.4, -11.), 5., .4), 2.4);
  d = smin(d, cap(q, vec3(1., 41.5, 6.5), vec3(-2.4, 52. - c * 1.4, 9.4), 4.4, .4), 2.);
  r = U(r, vec2(d * .85, FIRE));
  // cajado: braseiro
  vec3 g = p - gTip; r = U(r, vec2(max(abs(length(g) - 3.2) - .7, g.y - .6), BRASS));
  r = U(r, vec2(smin(length(g - vec3(0., .4, 0.)) - 2.6, cap(g, vec3(0., 1., 0.), vec3(s * .8, 8., 0.), 2.4, .3), 1.4) * .9, FIRE));
  return r;
}`,
  2: `
vec2 own(vec3 p, vec3 h) {
  vec3 q = h - vec3(0., 38.4, 0.); float a = atan(q.x, q.z); q.y -= sin(a * 5. + .6) * 1.3 * smoothstep(9., 16., length(q.xz));
  vec2 r = vec2(brim(q, 16.6, .006), BRIM);
  // concha em espiral
  q = h - vec3(0., 38., 0.); float u = clamp(q.y / 27., 0., 1.); q.x -= 6. * u * u; q.z += 5. * u * u; a = atan(q.x, q.z);
  float f = fract(a / (2. * PI) + u * 3.3 + .12), R = 13.4 * pow(1. - u, .82) + .5; R *= .8 + .27 * sin(PI * f);
  r = U(r, vec2(smax((length(q.xz) - R) * .55, max(-q.y - .5, q.y - 27.2), 1.), HAT));
  // cajado: gota numa meia-lua
  vec3 g = p - gTip; r = U(r, vec2(smin(length(g) - 3.1, cap(g, vec3(0.), vec3(0., 6.2, 0.), 2., .2), 2.2), ORB));
  vec3 w = world(g); r = U(r, vec2(max(length(vec2(length(w.xy) - 4.7, w.z)) - .8, w.y - 1.), BRASS));
  return r;
}`,
  3: `
vec2 own(vec3 p, vec3 h) {
  vec3 q = h - vec3(0., 37.2, 0.); vec2 r = vec2(smax(ell(q, vec3(19.6, 15.4, 19.)), -q.y - .4, 2.6), HAT);
  // broto
  vec3 s = h - vec3(0., 51.6, 0.); s.xy = rot(sin(gT) * .12) * s.xy; float d = cap(s, vec3(0., -1., 0.), vec3(.4, 6., 0.), 1., .8);
  vec3 a = s - vec3(5., 8., 0.); a.xy = rot(-.5) * a.xy; vec3 b = s - vec3(-4., 7.4, .6); b.xy = rot(.62) * b.xy;
  r = U(r, vec2(min(d, min(ell(a, vec3(5., 1.2, 2.8)), ell(b, vec3(4.2, 1.1, 2.4))) * .8), LEAF));
  // gola de folhas
  vec3 g = trunk(p); float w = PI / 4.5, t = atan(g.x, g.z), z = mod(t + w * .5, w) - w * .5, l = length(g.xz); vec3 f = vec3(l * sin(z), p.y - 20.8, l * cos(z) - 8.6); f.yz = rot(.62) * f.yz;
  r = U(r, vec2(ell(f, vec3(3., .9, 5.)) * .75, LEAF));
  // cajado: raiz enrolada com folha
  g = p - gTip; vec3 e = world(g); float c = length(vec2(length(e.xy - vec2(0., 1.6)) - 3.1, e.z)) - 1.05; r = U(r, vec2(c, WOOD)); r = U(r, vec2(length(e - vec3(0., 1.6, 0.)) - 1.9, ORB));
  a = e - vec3(4.6, 5.4, 0.); a.xy = rot(-.8) * a.xy; r = U(r, vec2(ell(a, vec3(3.6, 1., 2.)) * .8, LEAF));
  return r;
}`,
  4: `
vec2 own(vec3 p, vec3 h) {
  vec3 q = h - vec3(0., 36.6, 0.); vec2 r = vec2(smax(ell(q, vec3(12.6, 8.6, 12.)), -q.y, 1.8), HAT);
  r = U(r, vec2(tor(q - vec3(0., .6, 0.), 11.8, 1.5), BRIM));
  // cata-vento, sempre meio virado para quem olha
  vec3 c = vec3(0., 52.2, 0.); r = U(r, vec2(cap(h, vec3(0., 43., 0.), c, 1.2, .9), WOOD));
  vec3 w = world(h - c), n = normalize(gF * .35 + vec3(0., .34, .8)), x = normalize(cross(vec3(0., 1., 0.), n)), y = cross(n, x);
  w = vec3(dot(w, x), dot(w, y), dot(w, n) - 1.6); w.xy = rot(-gT * .5) * w.xy; r = U(r, vec2(length(w) - 2.3, BRASS));
  float k = floor(atan(w.y, w.x) / (PI * .5)); vec2 b = rot(-k * PI * .5) * w.xy; float m = w.z + .5 - .26 * b.y;
  b = rot(-.42) * (b - vec2(6.6, 3.8)); float d = (length(b / vec2(7.2, 3.9)) - 1.) * 3.7; r = U(r, vec2(length(max(vec2(d, abs(m) - .35), 0.)) + min(max(d, abs(m) - .35), 0.) - .5, VANE + .1 * mod(k + 4., 2.)));
  // cachecol no pescoço, com duas pontas ao vento
  q = p - vec3(0., 21.9 + .1 * p.z, .4); r = U(r, vec2(length(vec2(length(q.xz) - 7.7, q.y * .86)) - 2.7, CLOTH));
  float s = clamp(-(p.z + 6.) / 19., 0., 1.), fall = mix(9., 1.5, uStep) * s * s;
  for (int i = 0; i < 2; i++) { float e = float(i) * 2. - 1.; vec3 o = p - vec3(e * 2.6 + e * 2.2 * s + 1.6 * s * sin(s * 5. - gT + e), 21.4 - fall + 1.7 * s * sin(s * 6. - gT + e * 1.2), 0.); float z = max(-p.z - 6. - 19. + float(i) * 5., p.z + 5.);
    r = U(r, vec2((length(max(vec3(abs(o.x) - 2.1, abs(o.y) - .3, z), 0.)) - .7) * .7, CLOTH)); }
  // cajado: argola de vento
  vec3 g = world(p - gTip); r = U(r, vec2(length(vec2(length(g.xy) - 3.6, g.z)) - .8, BRASS)); r = U(r, vec2(length(g) - 2.1, ORB));
  return r;
}`,
  5: `
vec2 own(vec3 p, vec3 h) {
  // capuz aberto na frente, para o rosto e o cabelo aparecerem
  float o = hoodEdge(p), d = ell(p - vec3(0., 32.4, -1.4), vec3(13.8, 13.2, 13.)); d = smin(d, cap(p, vec3(0., 25., -3.), vec3(0., 21., -2.4), 9.6, 9.8), 3.); vec2 r = vec2(smax(d, o, 1.8) * .9, HAT);
  // coroa de cristais
  d = gem(lay(h, vec3(0., 41.5, -1.), vec3(0., 1., -.06)), 23.4, 5.);
  for (int i = 0; i < 2; i++) { float s = float(i) * 2. - 1.; d = min(d, gem(lay(h, vec3(s * 6.6, 40.6, -1.), vec3(s * .42, .9, 0.)), 17. - float(i) * 2., 3.9)); d = min(d, gem(lay(h, vec3(s * 11., 36.8, -2.), vec3(s * .86, .56, -.1)), 10.5, 2.9));
    d = min(d, gem(lay(p, vec3(s * 9.8, 20.4, -2.6), vec3(s * .8, .62, -.15)), 8.6, 2.5)); }
  d = min(d, gem(lay(h, vec3(0., 41., -6.8), vec3(0., .84, -.55)), 14.5, 3.7)); d = min(d, gem(lay(h, vec3(.6, 41.6, 4.6), vec3(.08, .9, .42)), 9.5, 2.7));
  r = U(r, vec2(d, GEM));
  // cajado: lasca de cristal
  vec3 a = normalize(gTip - gBut); r = U(r, vec2(gem(lay(p, gTip - a * 1.4, a), 11., 3.1), GEM)); r = U(r, vec2(length(p - gTip + a * 1.8) - 2.1, BRASS));
  return r;
}`,
  6: `
vec2 own(vec3 p, vec3 h) {
  vec2 r = vec2(brim(h - vec3(0., 38.4, 0.), 18.2, .007), BRIM); r = U(r, vec2(ell(h - vec3(0., 40., 0.), vec3(10.6, 7.4, 10.4)), HAT));
  // lua crescente de pontas para cima, sempre de frente para quem olha
  vec3 w = world(h - vec3(0., 55. + sin(gT) * .5, -.5)); w.xy = rot(.16) * w.xy; float d = smax(length(w.xy) - 12.6, 10.2 - length(w.xy - vec2(0., 5.4)), .8);
  r = U(r, vec2(length(max(vec2(d + 1.2, abs(w.z) - 1.1), 0.)) + min(max(d + 1.2, abs(w.z) - 1.1), 0.) - 1.2, MOON));
  r = U(r, vec2(length(w - vec3(0., 4.4, 0.)) - 2.7, ORB));
  // capa estrelada com gola alta
#if FEM
  const float wide = 0.;
#else
  const float wide = 2.6;
#endif
  float a = atan(p.x, p.z), u = clamp((24. - p.y) / 21., 0., 1.), R = 9. + 7.6 * u + wide * smoothstep(0., .22, u) * (1. - .6 * u) + .7 * u * cos(a * 7. + gT) , back = p.z - 1.6 - 1.5 * u; vec3 q = p; q.z += uStep * 3. * u * u;
  d = smax(smax(abs(length(q.xz) - R) - .6, abs(p.y - 13.4) - 10.4, 1.), back, 1.6); r = U(r, vec2(d * .8, CLOTH));
  d = smax(smax(abs(length(p.xz) - 7.6 - (p.y - 22.) * .62) - .6, abs(p.y - 24.8) - 3.4, .8), p.z - 3. , 1.4); r = U(r, vec2(d * .75, CLOTH));
  // cajado: anel do eclipse
  vec3 g = world(p - gTip); r = U(r, vec2(length(vec2(length(g.xy) - 4., g.z)) - 1., MOON)); r = U(r, vec2(ell(g, vec3(3.3, 3.3, 1.2)), DARK));
  return r;
}`,
};

const SCENE = `
vec3 lean(vec3 P) { P.y -= gBob; P.yz = rot(-gLean) * (P.yz - vec2(4., 0.)) + vec2(4., 0.); return P; }
// O chapéu fica um pouco inclinado para trás, para o rosto e o cabelo aparecerem.
vec3 hatSpace(vec3 p) { vec3 h = p; h.yz = rot(.2) * (h.yz - vec2(37., 0.)) + vec2(37., 0.); h.y -= 1.; h.x += uStep * cos(uWalk) * .03 * (h.y - 37.); return h; }

// O rosto, com f a partir do centro da cabeça.
vec2 face(vec3 f) {
  vec3 e = vec3(abs(f.x) - 4.2, f.y - .4, f.z - 9.1), q; float d;
  if (uEyes == 0) d = ell(e, vec3(1.9, 2.9, 1.3));
  else if (uEyes == 1) { q = e; q.xy = rot(-.32) * q.xy; d = smax(ell(q + vec3(0., 1.1, 0.), vec3(2.9, 3.2, 1.35)), ell(q - vec3(0., 1.1, 0.), vec3(2.9, 3.2, 1.35)), .5); }
  else if (uEyes == 2) d = smax(ell(e, vec3(2.1, 2.8, 1.35)), e.y - .3, .3);
  else { q = e + vec3(0., 1.1, -.35); q.y += .16 * q.x; d = q.y > -.2 ? length(vec2(length(q.xy) - 2.3, q.z + .12 * q.x)) - .72 : length(vec3(abs(q.x) - 2.3, q.y + .2, q.z)) - .72; }
  vec2 r = vec2(d, EYE);
  // A câmera olha de cima: o canto de fora do olho parece mais alto. Por isso ele é desenhado mais baixo.
  if (uEyes == 2) r = U(r, vec2(cap(e, vec3(-2.3, .8, .4), vec3(2.7, -.5, -.6), .62, .55), LASH));
#if FEM
  // cílios: só no canto de fora, curtos e virados para cima
  q = e - (uEyes == 0 ? vec3(1.5, 1.1, .2) : uEyes == 1 ? vec3(2.3, .6, -.3) : uEyes == 2 ? vec3(2.4, -.4, -.4) : vec3(2.4, -1., .1));
  r = U(r, vec2(min(cap(q, vec3(0., .1, 0.), vec3(1.9, .5, -1.1), .5, .24), cap(q, vec3(-.5, .8, .1), vec3(1.2, 1.9, -.7), .5, .24)), LASH));
  if (uEyes == 0) r = U(r, vec2(length(vec2(length((e.xy - vec2(0., -.1)) * vec2(1.25, 1.)) - 2.75, e.z - .1)) - .42 + 9. * step(e.y, 1.1), LASH));
  // sobrancelha fina, em arco
  r = U(r, vec2(min(cap(flip(f), vec3(2.2, 4.7, 9.6), vec3(4.8, 5.1, 9.), .5, .55), cap(flip(f), vec3(4.8, 5.1, 9.), vec3(7.4, 3.7, 7.6), .55, .3)), BROW));
#else
  r = U(r, vec2(cap(flip(f), vec3(1.9, 4.6, 9.6), vec3(7.2, 4.3, 7.6), 1.25, .75), BROW));
#endif
  return r;
}
vec2 glasses(vec3 f) {
  vec3 q = flip(f); float d;
  if (uGlass == 4) {   // tapa-olho, com a fita em volta da cabeça
    d = ell(f - vec3(-4.4, .5, 9.2), vec3(3.5, 3.8, 2.)); vec3 n = normalize(vec3(-.34, 1., .1)); return vec2(min(d, smax(abs(ell(f, vec3(11.2, 10.4, 10.6))) - .3, abs(dot(f, n) - 2.6) - .7, .3)), PATCH);
  }
  vec3 c = vec3(4.5, 1.2, 10.3), e = q - c; e.xz = rot(.36) * e.xz;
  if (uGlass == 2) { vec2 b = abs(e.xy) - vec2(3.1, 2.4); d = length(max(b, 0.)) + min(max(b.x, b.y), 0.) - .8; d = length(vec2(d, e.z)) - .62; }
  else d = length(vec2(length(e.xy) - 3.7, e.z)) - .58;
  if (uGlass == 3) {   // monóculo com correntinha
    d = f.x < 0. ? d : 1e4; return vec2(min(d, min(cap(f, vec3(-7.6, -.6, 8.6), vec3(-9.6, -6.2, 7.8), .42, .42), cap(f, vec3(-9.6, -6.2, 7.8), vec3(-7.4, -11., 7.6), .42, .42))), FRAME);
  }
  d = min(d, cap(q, vec3(0., 1.8, 11.6), vec3(1., 1.6, 11.4), .55, .55));
  return vec2(min(d, cap(q, vec3(8.1, 1.8, 8.7), vec3(11.6, 1.2, -.6), .5, .5)), FRAME);
}
float jewel(vec3 f) {
  vec3 q = flip(f) - vec3(11.6, -4.4, -.2); if (uEar == 1) { q.xz = rot(.7) * q.xz; return length(vec2(length(q.yz + vec2(.8, 0.)) - 2.2, q.x)) - .62; }
  return min(length(q - vec3(0., .9, 0.)) - .8, smin(length(q + vec3(0., 2.5, 0.)) - 1.5, cap(q, vec3(0., -2., 0.), vec3(0., .3, 0.), 1., .2), .8));
}

vec2 map(vec3 P) {
  vec2 r = vec2(1e4, 0.); vec3 p = lean(P);
  for (int i = uZero; i < 2; i++) { float s = float(i) * 2. - 1., ph = uWalk + float(i) * PI, lift = uStep * max(0., -sin(ph)) * 3.6, go = uStep * cos(ph) * 6.4; r = U(r, vec2(ell(P - vec3(s * 5.2, 2.5 + lift, 3. + go), vec3(3.5, 2.7, 5.)), BOOT));
#if !FEM
    r = U(r, vec2(smin(cap(P, vec3(s * 5.1, 3.4 + lift, 1.2 + go), vec3(s * 5., 5.4 + lift, .8 + go * .8), 2.9, 3.1), 1e3, 1.), BOOT)); r = U(r, vec2(cap(P, vec3(s * 4.9, 5.6 + lift, .7 + go * .8), vec3(s * 4.2, 11., 0.), 2.7, 3.4), LEG));
#endif
  }
  float d = robe(p); r = U(r, vec2(d, ROBE)); vec3 b = trunk(p);
#if FEM
  // faixa na cintura, com um laço atrás
  r = U(r, vec2(length(vec2(length(p.xz) - 6.2, (p.y - 15.2) * .62)) - 1.05, SASH));
#if H != 6
  vec3 k = flip(p) - vec3(3.4, 16.4, -7.8); k.xy = rot(-.42) * k.xy; d = max(ell(k, vec3(3.9, 2.6, 1.7)), .9 - length(k.xy * vec2(.8, 1.2) - vec2(.4, 0.))); d = min(d, length(p - vec3(0., 15.6, -8.)) - 1.7);
  k = flip(p); d = min(d, cap(k, vec3(.7, 15., -8.4), vec3(4.2, 5.4, -15.2), .9, 1.7)); r = U(r, vec2(d * .85, SASH));
#endif
  vec3 sr = vec3(-6.4, 20.2, .4), sl = vec3(6.4, 20.2, .4), a = normalize(gHR - sr), c = normalize(gHL - sl);
  d = min(cap(p, sr, gHR - a * 2.6, 2.4, 3.7), cap(p, sl, gHL - c * 2.6, 2.4, 3.7)); d = smin(d, length(flip(p) - vec3(7.3, 20.2, .3)) - 3.9, 1.);
#else
  // cinto largo com fivela
  r = U(r, vec2(length(vec2(length(b.xz) - robeR(12.6) - .1, (p.y - 12.6) * .62)) - 1.05, BRASS));
  vec3 k = abs(p - vec3(0., 12.6, robeR(12.6) + .5)) - vec3(1.9, 1.5, .4); r = U(r, vec2(length(max(k, 0.)) + min(max(k.x, max(k.y, k.z)), 0.) - .5, BRASS));
  vec3 sr = vec3(-9.2, 20., .2), sl = vec3(9.2, 20., .2), a = normalize(gHR - sr), c = normalize(gHL - sl);
  d = min(cap(p, sr, gHR - a * 2.6, 4.2, 4.3), cap(p, sl, gHL - c * 2.6, 4.2, 4.3));
#endif
  r = U(r, vec2(d, SLEEVE));
  r = U(r, vec2(min(length(p - gHR), length(p - gHL)) - 2.9, SKIN));
  r = U(r, vec2(cap(p, gBut, gTip, 1.15, 1.35), WOOD));
  // cabeça, nariz e orelhas
  vec3 f = p - vec3(0., 31.2, .6); d = min(ell(f, vec3(10.8, 10., 10.2)), length(f - vec3(0., -1.4, 10.4)) - 1.6); r = U(r, vec2(min(d, ell(flip(f) - vec3(10.9, -1.2, -.4), vec3(1.5, 2.5, 1.9))), SKIN));
  if (uEyes >= 0) r = U(r, face(f));
  if (uGlass > 0) r = U(r, glasses(f));
  if (uEar > 0) r = U(r, vec2(jewel(f), JEWEL));
  vec3 h = hatSpace(p);
#if HAIR > 0
  float knot, l = locks(p, knot); l = smax(l, h.y - hatFloor(h), .6);
#if H == 5
  l = smax(l, -hoodEdge(p) - 2.6, 1.); knot = max(knot, -hoodEdge(p) - 2.6);
#endif
  r = U(r, vec2(l * .92, LOCKS)); r = U(r, vec2(knot, KNOT));
#endif
#if BEARD > 0
  float knob, y = bush(p, knob); r = U(r, vec2(y * .92, BUSH)); r = U(r, vec2(knob, KNOB));
#endif
  return U(r, own(p, h));
}

vec3 lin(vec3 c) { return pow(c, vec3(2.2)); }
float star(vec2 p, float r) { float a = atan(p.x, p.y), w = 2. * PI / 5.; a = abs(mod(a + w * .5, w) - w * .5); vec2 q = length(p) * vec2(sin(a), cos(a)); vec2 A = vec2(0., r), B = r * .45 * vec2(sin(w * .5), cos(w * .5)), d = B - A, k = q - A; return (d.x * k.y - d.y * k.x) / length(d); }

// A pintura do rosto, na cor da casa. f: ponto na pele, a partir do centro da cabeça.
vec4 makeup(vec3 f) {
  if (f.z < 2. || uPaint == 0) return vec4(0.);
  vec3 q = flip(f), c = mix(cTrim, vec3(1.), .25);
  if (uPaint == 1) return vec4(c, q.x > 4.4 && q.x < 9.9 && min(abs(q.y + 2.2 + .16 * (q.x - 4.)), abs(q.y + 4.4 + .16 * (q.x - 4.))) < .72 ? 1. : 0.);
  if (uPaint == 2) return vec4(c, min(length(q.xy - vec2(2.8, -3.9)), min(length(q.xy - vec2(5.4, -3.7)), length(vec2(q.x - 7.7, q.y + 2.5)))) < .85 ? 1. : 0.);
  if (uPaint == 3) return vec4(c, star(vec2(f.x + 4.5, f.y - .1), 6.8) < 0. ? 1. : 0.);
  float d = 9.; const vec2 s[6] = vec2[6](vec2(2.6, -2.5), vec2(4.4, -3.2), vec2(6.2, -2.4), vec2(3.5, -4.4), vec2(5.6, -4.5), vec2(7.6, -3.5)); for (int i = uZero; i < 6; i++) d = min(d, length(q.xy - s[i]));
  return vec4(cSkin * vec3(.6, .42, .38), d < .5 ? .8 : 0.);
}

// O toque da casa no cabelo e na barba. e: 0 na raiz, 1 na ponta. Devolve a cor e quanto ela cobre; lit é a luz própria.
vec4 touch(vec3 p, float e, out float lit) {
  float a = atan(p.x, p.z); lit = 0.;
#if H == 1
  // pontas em brasa
  float k = e + .13 * sin(a * 9. + p.y * .7) + .05 * sin(a * 23.); lit = .85; if (k > .86) return vec4(1., .84, .4, 1.); if (k > .66) return vec4(1., .56, .18, 1.); if (k > .52) return vec4(.86, .27, .12, 1.);
#elif H == 2
  // pontas em espuma do mar, com um risco de água
  float k = e + .1 * sin(a * 6. + 1.) + .05 * sin(a * 13. + p.y); lit = .25; if (k > .82) return vec4(.93, .99, 1., 1.); if (k > .67) return vec4(.42, .78, .96, 1.); if (k > .52 && k < .59) return vec4(.42, .78, .96, 1.);
#elif H == 3
  // folhas e florzinhas presas nos fios
  vec2 g = vec2(a * 2.7, p.y * .235), i = floor(g), f = fract(g) - .5; float h = hash(i + 3.); { f += (vec2(hash(i + 7.), hash(i + 11.)) - .5) * .16;
    if (h > .62) { f = rot(h * 40.) * f; float d = length(vec2(f.x, abs(f.y) + .26)); if (d < .46) return vec4(abs(f.y) < .03 ? vec3(.3, .52, .16) : vec3(.56, .8, .3), 1.); }
    else if (h < .24) { float r = length(f), t = atan(f.y, f.x); if (r < .1) return vec4(1., .82, .32, 1.); if (r < .22 + .1 * cos(t * 5.)) return vec4(1., .97, .93, 1.); } }
#elif H == 4
  // pontas claras como nuvem
  float k = e + .09 * sin(a * 7. + p.y * .5 + gT); lit = .2; if (k > .8) return vec4(.97, .98, 1., 1.); if (k > .62) return vec4(.74, .84, .98, 1.);
#elif H == 5
  // pontas que viram cristal
  vec2 g = vec2(a * 4.6 + p.y * .13, p.y * .32 - a * .8), i = floor(g); float h = hash(i + 5.), k = e + .3 * (h - .5); lit = .3; if (k > .62) return vec4(h > .66 ? vec3(1., .9, .96) : h > .33 ? vec3(1., .77, .88) : vec3(.95, .55, .75), 1.);
#elif H == 6
  // pontas violeta e um céu de estrelas
  vec2 g = vec2(a * 4.2, p.y * .34), i = floor(g), f = fract(g) - .5; float h = hash(i + 2.); if (h > .56 && length(f - (vec2(h, hash(i + 9.)) - .7) * .5) < .17) { lit = .9; return vec4(1., .93, .66, 1.); }
  float k = e + .1 * sin(a * 8. + p.y * .6); lit = .15; if (k > .82) return vec4(.8, .6, .98, 1.); if (k > .62) return vec4(.55, .34, .84, 1.);
#endif
  return vec4(0.);
}

// Cor, brilho e luz própria de cada material. cover: quanto a peça cobre o que está embaixo dela.
vec3 paint(float id, vec3 P, vec3 n, float nv, out float gloss, out float glow, out float cover) {
  gloss = 0.; glow = 0.; cover = 1.; vec3 p = lean(P), c = cMain; float a = atan(p.x, p.z), vane = fract(id) * 10.; id = floor(id);
  if (id == ROBE) {
    float hem = LOW + 3.3;
#if H == 1
    hem = LOW + 2.8 + 2.2 * abs(fract(a * 7. / PI) * 2. - 1.);
#elif H == 2
    hem = LOW + 3.4 + 1.1 * sin(a * 7.);
#endif
#if FEM
    float w = p.y < 15. ? .2 + .5 * smoothstep(15., 1., p.y) : .34 * smoothstep(23., 15., p.y) + .1;
#else
    float w = .34;
#endif
    c = p.y < hem ? cTrim : cMain; if (abs(a) < w && p.y > hem) c = mix(cMain, cTrim, .62); if (abs(abs(a) - w) < .05 && p.y > hem) c = cMain * .6;
  } else if (id == SLEEVE) { float e = min(length(p - gHR), length(p - gHL)); c = e < 5.4 ? cTrim : cMain * 1.12; }
  else if (id == SASH) { c = mix(cTrim, vec3(1.), .12); gloss = .15; }
  else if (id == LEG) c = mix(cMain * .5, vec3(.2, .16, .26), .45);
  else if (id == SKIN) { c = cSkin; vec3 f = p - vec3(0., 31.2, .6); c = mix(c, c * vec3(1.1, .76, .73), .55 * smoothstep(3.2, 1., length(vec3(abs(f.x) - 7., f.y + 3.1, (f.z - 7.6) * .5))));
    if (length(f) < 13.) { vec4 m = makeup(f); if (uShow == 11) { c = m.rgb; cover = m.a; } else if (uShow == 0) c = mix(c, m.rgb, m.a); } else if (uShow == 11) cover = 0.; }
  else if (id == EYE) { vec3 f = p - vec3(0., 31.6, 9.7); c = vec3(.09, .06, .15); gloss = .3; bool shine = uEyes != 3 && length(vec2(abs(f.x) - 4.2 + (f.x > 0. ? -.6 : .6), f.y - (uEyes == 2 ? -.6 : .5))) < .85;
#if H == 6
    // olhos acesos
    vec2 q = vec2(abs(f.x) - 4.2, f.y); if (uEyes == 3) { c = vec3(1., .84, .36); glow = 1.; } else if (length(q / (uEyes == 1 ? vec2(2., 1.5) : vec2(1.35, 2.2))) < 1.) { c = mix(vec3(1., .95, .62), vec3(1., .72, .2), smoothstep(.8, -1.6, f.y)); glow = 1.; }
#endif
    if (shine) { c = vec3(1.); glow = 1.; }
  } else if (id == LASH) { c = vec3(.09, .06, .15); }
  else if (id == BROW) c = cHair * .86;
  else if (id == LOCKS) { float strand = sin(a * 17. + p.y * .35); c = cHair * (.96 + .05 * strand); gloss = .16;
#if HAIR == 6 || HAIR == 5
    c = cHair; gloss = .04;
#endif
#if HAIR > 0
    float lit; vec4 m = touch(p, tipOf(p), lit); if (uShow == 6) { c = m.rgb; cover = m.a; glow = lit; } else if (uShow == 0 && m.a > 0.) { c = m.rgb; glow = lit; }
#endif
  } else if (id == BUSH) { c = cHair * (.97 + .05 * sin(p.x * 2.6 + sin(p.y * .8))); gloss = .06;
#if BEARD > 0
    float lit; vec4 m = touch(p, stubOf(p), lit); if (uShow == 8) { c = m.rgb; cover = m.a; glow = lit; } else if (uShow == 0 && m.a > 0.) { c = m.rgb; glow = lit; }
#endif
  } else if (id == KNOT || id == KNOB) { c = vec3(.93, .72, .3); gloss = .7;
#if H > 0
    c = mix(cTrim, vec3(1.), .1); gloss = .4;
#endif
  } else if (id == FRAME) { c = uGlass == 2 ? vec3(.2, .15, .3) : vec3(.9, .68, .27); gloss = .7; }
  else if (id == PATCH) { c = vec3(.15, .11, .22); gloss = .25; }
  else if (id == JEWEL) { vec3 f = p - vec3(0., 31.2, .6); c = vec3(.95, .74, .3); gloss = .9; if (uEar == 2 && f.y < -5.) { c = mix(cOrb, vec3(1.), .2); glow = .25; } }
  else if (id == HAT) { c = cHat; vec3 h = hatSpace(p);
#if H == 0
    if (h.y > 38. && h.y < 43.6) c = cMain * .8;
#elif H == 2
    vec3 q = h - vec3(0., 38., 0.); float u = clamp(q.y / 27., 0., 1.); q.x -= 6. * u * u; q.z += 5. * u * u; float A = atan(q.x, q.z), f = fract(A / (2. * PI) + u * 3.3 + .12), rib = smoothstep(-.1, .3, sin(A * 8. - f * 2.4)) * smoothstep(.12, .3, f) * smoothstep(.97, .7, f); c = mix(cHat, cBand, .72 * rib); c = mix(cMain * .82, c, smoothstep(.04, .13, f) * smoothstep(1., .95, f)); gloss = .5;
#elif H == 3
    vec3 q = normalize((h - vec3(0., 37.2, 0.)) / vec3(19.6, 15.4, 19.)); gloss = .18; if (n.y < -.35) c = cBand * .92;
    else { const vec3 dots[10] = vec3[10](vec3(-.5, .72, .5), vec3(.42, .8, .45), vec3(.05, .3, 1.), vec3(-.95, .3, .3), vec3(.92, .3, .36), vec3(.6, .72, -.42), vec3(-.4, .8, -.5), vec3(0., .32, -1.), vec3(-.86, .32, -.62), vec3(.84, .28, -.66)); for (int i = uZero; i < 10; i++) if (dot(q, normalize(dots[i])) > .972 - .012 * float(i % 3)) c = cBand; }
#elif H == 5
    if (hoodEdge(p) > -1.5) c = cBand;
#elif H == 6
    if (h.y < 41.6) c = cBand;
#endif
  } else if (id == BRIM) { c = cHat; float l = length(hatSpace(p).xz);
#if H == 1
    if (l > 14.7) { c = cBand; glow = .55; } else if (l < 11.4) { c = cBand * vec3(1., .8, .7); glow = .3; }
#elif H == 2
    c = l > 14.2 ? cBand : cHat; gloss = .3;
#elif H == 4
    c = cBand; gloss = .7;
#elif H == 6
    if (l > 16.4) c = cBand;
#elif H == 0
    c = cHat * .86;
#endif
  } else if (id == WOOD) { c = vec3(.55, .37, .24);
#if H == 1
    c = vec3(.27, .22, .29); gloss = .4;
#elif H == 2
    c = vec3(.95, .82, .74);
#elif H == 4 || H == 5
    c = vec3(.86, .85, .9);
#elif H == 6
    c = vec3(.2, .13, .32);
#endif
  } else if (id == ORB) { c = cOrb; gloss = .9; glow = .45;
#if H == 0
    glow = .1;
#endif
  } else if (id == DARK) { c = vec3(.09, .05, .16); gloss = .5; }
  else if (id == BRASS) { c = vec3(.85, .64, .25); gloss = .8; }
  else if (id == BOOT) { c = vec3(.29, .19, .2); gloss = .15; }
  else if (id == FIRE) { float k = smoothstep(.35, .95, nv) * smoothstep(64., 46., p.y); if (length(P - gTip) < 13.) k = smoothstep(.3, .9, nv); c = mix(vec3(.93, .3, .14), vec3(1., .6, .2), smoothstep(0., .55, k)); c = mix(c, vec3(1., .88, .5), smoothstep(.5, 1., k)); glow = .8; }
  else if (id == GEM) { float t = .5 + .5 * dot(n, normalize(vec3(-.5, .4, .7))); c = mix(cTrim * vec3(.72, .5, .74), cBand, t); c = mix(c, vec3(1.), .45 * smoothstep(.72, 1., t)); gloss = 1.; glow = .28; }
  else if (id == LEAF) { c = mix(cTrim, vec3(.42, .66, .25), .5 + .5 * sin(a * 9.)); gloss = .1; }
  else if (id == CLOTH) { c = cTrim;
#if H == 4
    c = vec3(.36, .55, .78); if (p.z < -20.) c = cTrim;
#elif H == 6
    c = cMain * 1.1; vec2 g = vec2(a * 5., p.y * .36), k = floor(g); if (hash(k) > .7 && length(fract(g) - .5) < .2) { c = cOrb; glow = .7; } if (p.y < 4.6 || p.y > 26.8) c = cBand;
#endif
  } else if (id == MOON) { c = vec3(1., .91, .64); glow = .5; gloss = .2; }
  else if (id == VANE) { c = vane > .5 ? cTrim : vec3(.53, .66, .87); gloss = .1; }
  return lin(c);
}

// Este material é da peça que está sendo fotografada?
bool mine(float id) {
  id = floor(id);
  if (uShow == 1) return id != SKIN && (id < 21. && id != EYE && id != LOCKS);
  if (uShow == 2 || uShow == 11) return id == SKIN;
  if (uShow == 3) return id == EYE || id == LASH;
  if (uShow == 4) return id == BROW;
  if (uShow == 5) return id == LOCKS;
  if (uShow == 6) return id == LOCKS || id == KNOT;
  if (uShow == 7) return id == BUSH;
  if (uShow == 8) return id == BUSH || id == KNOB;
  if (uShow == 9) return id == FRAME || id == PATCH;
  return id == JEWEL;
}

float shadow(vec3 p, vec3 l) { float s = 1., t = 1.2; for (int i = uZero; i < 26; i++) { float d = map(p + l * t).x; s = min(s, 7. * d / t); t += clamp(d, .5, 3.); if (s < .02 || t > 42.) break; } return clamp(s, 0., 1.); }

vec4 look(vec2 at) {
  // Raios paralelos, vistos de cima para baixo, no referencial do mago.
  float sp = sin(uPitch), cp = cos(uPitch); vec3 back = vec3(0., sp, cp), up = vec3(0., cp, -sp), wo = vec3(at.x, 0., 0.) + up * at.y + back * 90.;
  #define LOCAL(v) vec3(dot(v, gX), v.y, dot(v, gF))
  vec3 ro = LOCAL(wo), rd = -LOCAL(back), sun = normalize(vec3(-.46, .78, .52)), l = LOCAL(sun);
  float t = 30., prev = 1e4, pass = 1e4, tp = 0., was = 0.; vec2 m = vec2(1.); bool hit = false;
  for (int i = uZero; i < 170; i++) {
    m = map(ro + rd * t); if (m.x < .015) { hit = true; break; }
    if (m.x > prev && prev < 1.) { if (prev < pass) { pass = prev; tp = t; was = m.y; } } prev = m.x; t += m.x * .82; if (t > 165.) break;
  }
  const vec3 INK = vec3(.09, .063, .169);
  if (!hit) return vec4(0.);
  // contorno interno: onde uma parte passa na frente de outra bem mais atrás
  float ink = t - tp > 3.4 && !(m.y == FIRE && was == FIRE) ? .85 * smoothstep(.95, .45, pass) : 0.;
  if (uShow > 0 && !mine(m.y)) return uShow > 2 && uShow < 11 && uShow != 9 && mine(was) && !(uShow == 6 && was == LOCKS) && !(uShow == 8 && was == BUSH) ? vec4(INK, 1.) * ink : vec4(0.);
  vec3 p = ro + rd * t, n = vec3(0.); for (int i = uZero; i < 4; i++) { vec3 e = .5773 * (2. * vec3(float(((i + 3) >> 1) & 1), float((i >> 1) & 1), float(i & 1)) - 1.); n += e * map(p + e * .04).x; } n = normalize(n);
  vec3 v = -rd; float nv = max(dot(n, v), 0.), gloss, glow, cover; vec3 c = paint(m.y, p, n, nv, gloss, glow, cover); if (cover <= 0.) return vec4(0.);
  float ao = 0., k = 1.; for (int i = uZero; i < 5; i++) { float h = .4 + 1.5 * float(i); ao += (h - map(p + n * h).x) * k; k *= .72; } ao = clamp(1. - ao * .085, 0., 1.);
  vec3 wn = world(n); float nl = dot(n, l), sh = nl > -.2 ? shadow(p + n * .3, l) : 0.;
  vec3 sky = mix(vec3(.30, .24, .46), vec3(.62, .68, .92), wn.y * .5 + .5), sunny = vec3(1.28, 1.14, .98);
  // As fotos em cinza guardam só a claridade: a cor da luz entra junto com a da pessoa, no aparelho.
  if (uShow == 2 || uShow == 4 || uShow == 5 || uShow == 7) { sky = vec3(dot(sky, vec3(.3, .55, .15))); sunny = vec3(1.16); }
  vec3 col = c * (sky * ao * .8 + sunny * smoothstep(-.18, .85, nl) * mix(.12, 1., sh));
  vec3 edge = vec3(.55, .5, .95); if (uShow == 2 || uShow == 4 || uShow == 5 || uShow == 7) edge = vec3(.58);
  col += edge * pow(1. - nv, 3.) * .22 * ao * (.4 + .6 * max(wn.y, 0.)); col += gloss * pow(max(dot(n, normalize(l + v)), 0.), 42.) * .85 * (.25 + .75 * sh);
  col = mix(col, c * (.82 + .35 * nv), glow); col = pow(clamp(col, 0., 1.), vec3(1. / 2.2));
  return vec4(mix(col, INK, ink), 1.) * cover;
}

void main() {
  pose(); vec2 px = gl_FragCoord.xy - uAt; vec4 sum = vec4(0.);
  for (int j = uZero; j < uAA; j++) for (int i = uZero; i < uAA; i++) { vec2 q = (px + (vec2(float(i), float(j)) + .5) / float(uAA) - .5) / uSize; sum += look(vec2(uBox.x + q.x * uBox.z, -(uBox.y + (1. - q.y) * uBox.w))); }
  frag = sum / float(uAA * uAA);
}
`;

const rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255);
const INTS = ['uAA', 'uZero', 'uShow', 'uEyes', 'uGlass', 'uEar', 'uPaint'], NUMS = ['uDir', 'uWalk', 'uStep', 'uIdle', 'uCast', 'uPitch'], TONES = ['cMain', 'cTrim', 'cHat', 'cBand', 'cHair', 'cOrb', 'cSkin'];
export class Studio {
  constructor(w, h) {
    this.canvas = document.createElement('canvas'); this.canvas.width = w; this.canvas.height = h;
    const gl = this.gl = this.canvas.getContext('webgl2', { alpha: true, premultipliedAlpha: true, preserveDrawingBuffer: true, antialias: false }); this.progs = {};
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0); gl.enable(gl.SCISSOR_TEST); this.clear();
  }
  clear() { const gl = this.gl; gl.disable(gl.SCISSOR_TEST); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); gl.enable(gl.SCISSOR_TEST); }
  prog(n, sex, hair, beard) {
    const key = [n, sex, hair, beard].join(); if (this.progs[key]) return this.progs[key];
    const gl = this.gl, p = gl.createProgram(), add = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); gl.attachShader(p, s); return s; };
    add(gl.VERTEX_SHADER, '#version 300 es\nlayout(location=0) in vec2 v; void main() { gl_Position = vec4(v, 0., 1.); }');
    const f = add(gl.FRAGMENT_SHADER, `#version 300 es\nprecision highp float; precision highp int;\n#define H ${n}\n#define FEM ${sex}\n#define HAIR ${hair}\n#define BEARD ${beard}\n` + COMMON + HEAD + HOUSE[n] + SCENE); gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(`peça ${key}: ` + (gl.getShaderInfoLog(f) || gl.getProgramInfoLog(p)));
    return this.progs[key] = { p, u: Object.fromEntries(['uBox', 'uAt', 'uSize', ...INTS, ...NUMS, ...TONES].map(k => [k, gl.getUniformLocation(p, k)])) };
  }
  // Desenha um mago no retângulo (x, y, w, h) da tela do estúdio, com y para baixo. area: só este pedaço do quadro, em unidades.
  draw(look, { x = 0, y = 0, w, h, box = BOX, area = box, show = 0, sex = 0, hair = 0, beard = 0, eyes = -1, glass = 0, ear = 0, paint = 0, tint = GREY, skin = GREY, dir = Math.PI / 2, walk = 0, step = 0, idle = 0, cast = 0, aa = 3 }) {
    const gl = this.gl, L = LOOKS[look], { p, u } = this.prog(L.n, sex, hair, beard), Y = this.canvas.height - y - h, k = w / box.w; gl.useProgram(p); gl.viewport(0, 0, this.canvas.width, this.canvas.height);
    gl.scissor(Math.floor(x + (area.x - box.x) * k), Math.floor(Y + h - (area.y + area.h - box.y) * k), Math.ceil(area.w * k), Math.ceil(area.h * k));
    gl.uniform4f(u.uBox, box.x, box.y, box.w, box.h); gl.uniform2f(u.uAt, x, Y); gl.uniform2f(u.uSize, w, h);
    [aa, 0, show, eyes, glass, ear, paint].forEach((v, i) => gl.uniform1i(u[INTS[i]], v)); [dir, walk, step, idle, cast, PITCH].forEach((v, i) => gl.uniform1f(u[NUMS[i]], v)); [L.main, L.trim, L.hat, L.band, tint, L.orb, skin].forEach((v, i) => gl.uniform3f(u[TONES[i]], ...rgb(v)));
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }
  // Uma foto w × h, sem contorno: ele é feito no aparelho, em volta do mago já montado. crop: só este pedaço dela, em pontos.
  shot(look, { w: W, h: H, box = BOX, crop: [cx, cy, w, h] = [0, 0, W, H], ...rest }) {
    const gl = this.gl, raw = new Uint8Array(w * h * 4);
    gl.scissor(0, this.canvas.height - H, W, H); gl.clear(gl.COLOR_BUFFER_BIT); this.draw(look, { w: W, h: H, box, ...rest }); gl.readPixels(cx, this.canvas.height - cy - h, w, h, gl.RGBA, gl.UNSIGNED_BYTE, raw);
    // A placa devolve as linhas de baixo para cima e a cor já multiplicada pela transparência.
    const im = new ImageData(w, h), d = im.data; for (let y = 0; y < h; y++) for (let x = 0, i = y * w * 4, j = (h - 1 - y) * w * 4; x < w; x++, i += 4, j += 4) { const a = d[i + 3] = raw[j + 3]; if (a) for (let k = 0; k < 3; k++) d[i + k] = raw[j + k] * 255 / a; }
    return im;
  }
  // O mago inteiro de uma vez, com contorno, para conferir o modelo.
  sprite(look, { w, h, box = BOX, ...rest }) {
    const make = () => { const e = document.createElement('canvas'); e.width = w; e.height = h; return e; }, r = 1.35 * w / box.w, out = make(), c = out.getContext('2d'), raw = make(); raw.getContext('2d').putImageData(this.shot(look, { w, h, box, ...rest }), 0, 0);
    for (let i = 0; i < 28; i++) { const a = i / 28 * Math.PI * 2; c.drawImage(raw, Math.cos(a) * r, Math.sin(a) * r); }
    c.globalCompositeOperation = 'source-in'; c.fillStyle = '#17102b'; c.fillRect(0, 0, w, h); c.globalCompositeOperation = 'source-over'; c.drawImage(raw, 0, 0); return out;
  }
}
