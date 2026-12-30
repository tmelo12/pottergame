// Os magos em 3D: cada casa é uma forma matemática (distância até a superfície), iluminada pela placa de vídeo.
// Daqui saem as folhas de sprites que o jogo usa. Unidades iguais às do jogo; y para cima e o mago olha para +z.
export const PITCH = 27 * Math.PI / 180;            // inclinação da câmera
export const BOX = { x: -47, y: -72, w: 94, h: 86 }; // quadro de cada sprite, em unidades do jogo; (0,0) é o chão sob o mago
export const LOOKS = {
  aprendiz: { n: 0, main: '#4b4f82', trim: '#8a8ec0', hat: '#5a5f98', band: '#d9a441', hair: '#3a2c4a', orb: '#b9c1ea', skin: '#e0a878' },
  brasa: { n: 1, main: '#7d2a20', trim: '#f0683c', hat: '#3b1c1f', band: '#f0683c', hair: '#ff8a3a', orb: '#ffb04a', skin: '#e2a276' },
  mare: { n: 2, main: '#1f5a92', trim: '#7fd0f5', hat: '#41b0ea', band: '#eafaff', hair: '#d8f1fb', orb: '#7fe0ff', skin: '#9a6344' },
  raiz: { n: 3, main: '#3f6a2c', trim: '#93c94f', hat: '#7fb63f', band: '#f3eed0', hair: '#e6e3bb', orb: '#c9ef7a', skin: '#f0c8a0' },
  vento: { n: 4, main: '#66779a', trim: '#e9eef5', hat: '#4f5f82', band: '#d9a441', hair: '#f4f7fb', orb: '#f2f7ff', skin: '#7a4d36' },
  quartzo: { n: 5, main: '#97406b', trim: '#f591bd', hat: '#8a3862', band: '#ffc4dc', hair: '#5b2946', orb: '#ffb3d3', skin: '#c98a5e' },
  eclipse: { n: 6, main: '#3b2168', trim: '#b57bea', hat: '#47287a', band: '#b57bea', hair: '#2a1745', orb: '#ffe9a8', skin: '#24123f' },
};

const COMMON = `
const float PI = 3.14159265;
uniform vec4 uBox; uniform vec2 uAt, uSize; uniform float uDir, uWalk, uStep, uIdle, uCast, uPitch; uniform int uAA, uZero;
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
  gF = vec3(cos(uDir), 0., sin(uDir)); gX = vec3(gF.z, 0., -gF.x);
}

// Materiais
#define ROBE 1.
#define SKIN 2.
#define EYE 3.
#define HAT 4.
#define BRIM 5.
#define HAIR 6.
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

float robeR(float y) { float u = clamp((y - 1.6) / 22.4, 0., 1.); return 12.9 - 5.2 * smoothstep(0., .62, u) + .9 * smoothstep(.55, .8, u) - 3.4 * smoothstep(.8, 1., u); }
float robe(vec3 p) {
  float u = clamp((p.y - 1.6) / 22.4, 0., 1.), k = (1. - u) * (1. - u); p.x -= uStep * cos(uWalk) * 2. * k; p.z += uStep * 1.6 * k;
  float a = atan(p.x, p.z), r = robeR(p.y) + .6 * k * cos(a * 9. + gT * uStep), l = length(p.xz);
#if H == 5
  float w = PI / 4.; l *= cos(mod(a + w * .5, w) - w * .5) * 1.03;
#endif
  return smax((l - r) * .85, abs(p.y - 12.6) - 11., 2.4);
}
float brim(vec3 p, float R, float droop) { p.y += droop * dot(p.xz, p.xz); return ell(p, vec3(R, 1.5, R * .96)) * .8; }
`;

// Chapéu, cabelo, capa e ponta do cajado de cada casa.
const HOUSE = {
  0: `
vec2 own(vec3 p, vec3 h) {
  vec2 r = vec2(brim(h - vec3(0., 38.4, 0.), 16.4, .008), BRIM);
  float w = sin(gT) * .8, u = clamp((h.y - 38.) / 24., 0., 1.); vec3 q = h; q.x -= (3.4 + w * 1.6) * u * u * u; q.z += 8.5 * u * u; float d = smax((length(q.xz) - 10.8 * pow(1. - u, .86) - .9) * .72, max(37.6 - q.y, q.y - 61.6), 1.2);
  r = U(r, vec2(d, HAT));
  r = U(r, vec2(ell(p - vec3(0., 30.5, -3.6), vec3(11.6, 9.6, 9.)), HAIR));
  r = U(r, vec2(length(p - gTip) - 3.1, ORB));
  return r;
}`,
  1: `
vec2 own(vec3 p, vec3 h) {
  vec2 r = vec2(brim(h - vec3(0., 38.6, 0.), 16.8, .004), BRIM);
  vec3 q = h; float up = smoothstep(43., 66., q.y); q.x += sin(q.y * .23 - gT) * 2.6 * up; q.z += cos(q.y * .2 - gT) * 1.4 * up;
  float s = sin(gT), c = cos(gT), d = cap(q, vec3(0., 41., 0.), vec3(0., 50., -.5), 9.4, 8.);
  d = smin(d, cap(q, vec3(0., 50., -.5), vec3(.5, 67., -2.5), 7.8, .5), 3.);
  d = smin(d, cap(q, vec3(-6., 42., 0.), vec3(-11., 56. + s * 1.6, -1.), 5.4, .4), 2.4);
  d = smin(d, cap(q, vec3(6., 42., 1.), vec3(11., 53.5 + c * 1.6, 0.), 5.2, .4), 2.4);
  d = smin(d, cap(q, vec3(0., 42., -6.), vec3(1., 54. - s * 1.4, -11.), 5., .4), 2.4);
  d = smin(d, cap(q, vec3(1., 41.5, 6.5), vec3(-2.4, 52. - c * 1.4, 9.4), 4.4, .4), 2.);
  r = U(r, vec2(d * .85, FIRE));
  // barba em chamas
  float b = cap(p, vec3(0., 27.2, 7.4), vec3(0., 13.6 + s * .6, 12.8), 5.8, .5);
  b = smin(b, cap(p, vec3(-5.4, 27.6, 5.8), vec3(-7.4, 18. - s * .5, 9.8), 4., .4), 1.6);
  b = smin(b, cap(p, vec3(5.4, 27.6, 5.8), vec3(7.4, 17.4 + s * .5, 9.8), 4., .4), 1.6);
  r = U(r, vec2(b, HAIR));
  r = U(r, vec2(ell(p - vec3(0., 30.5, -4.2), vec3(11.3, 8.6, 8.2)), HAIR));
  // cajado: braseiro
  vec3 g = p - gTip; r = U(r, vec2(max(abs(length(g) - 3.2) - .7, g.y - .6), BRASS));
  r = U(r, vec2(smin(length(g - vec3(0., .4, 0.)) - 2.6, cap(g, vec3(0., 1., 0.), vec3(s * .8, 8., 0.), 2.4, .3), 1.4) * .9, FIRE));
  return r;
}`,
  2: `
vec2 own(vec3 p, vec3 h) {
  vec3 q = h - vec3(0., 38.4, 0.); float a = atan(q.x, q.z); q.y -= sin(a * 5. + gT) * 1.3 * smoothstep(9., 16., length(q.xz));
  vec2 r = vec2(brim(q, 16.6, .006), BRIM);
  // concha em espiral
  q = h - vec3(0., 38., 0.); float u = clamp(q.y / 27., 0., 1.); q.x -= 6. * u * u; q.z += 5. * u * u; a = atan(q.x, q.z);
  float f = fract(a / (2. * PI) + u * 3.3 + .12), R = 13.4 * pow(1. - u, .82) + .5; R *= .8 + .27 * sin(PI * f);
  r = U(r, vec2(smax((length(q.xz) - R) * .55, max(-q.y - .5, q.y - 27.2), 1.), HAT));
  // cabelo comprido
  vec3 k = p; k.x += sin(k.y * .42 + gT) * .9 * smoothstep(30., 12., k.y);
  float d = ell(k - vec3(0., 27., -5.4), vec3(11.4, 12.6, 7.2));
  d = smin(d, cap(k, vec3(10., 34., 2.4), vec3(11.4, 14.6, 4.6), 3.4, 1.), 2.); d = smin(d, cap(k, vec3(-10., 34., 2.4), vec3(-11.4, 15.6, 3.6), 3.4, 1.), 2.);
  r = U(r, vec2(d * .9, HAIR));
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
  // barba de musgo
  float m = ell(p - vec3(0., 22.6, 8.4), vec3(8., 9.8, 5.2)); m = smin(m, cap(p, vec3(0., 18., 10.), vec3(0., 11.2, 11.6), 3.6, 1.), 2.4);
  m -= .5 * sin(p.x * 1.15) * sin(p.y * 1.05 + 1.) * smoothstep(2., 0., m);
  m = min(m, min(ell(p - vec3(3.4, 28.4, 10.4), vec3(3.6, 1.7, 2.2)), ell(p - vec3(-3.4, 28.4, 10.4), vec3(3.6, 1.7, 2.2))));
  r = U(r, vec2(m * .85, HAIR)); r = U(r, vec2(ell(p - vec3(0., 30.4, -4.), vec3(11.4, 9., 8.4)), HAIR));
  // gola de folhas
  float w = PI / 4.5, t = atan(p.x, p.z), z = mod(t + w * .5, w) - w * .5, l = length(p.xz); vec3 f = vec3(l * sin(z), p.y - 20.8, l * cos(z) - 8.6); f.yz = rot(.62) * f.yz;
  r = U(r, vec2(ell(f, vec3(3., .9, 5.)) * .75, LEAF));
  // cajado: raiz enrolada com folha
  vec3 g = p - gTip, e = world(g); float c = length(vec2(length(e.xy - vec2(0., 1.6)) - 3.1, e.z)) - 1.05; r = U(r, vec2(c, WOOD)); r = U(r, vec2(length(e - vec3(0., 1.6, 0.)) - 1.9, ORB));
  a = e - vec3(4.6, 5.4, 0.); a.xy = rot(-.8) * a.xy; r = U(r, vec2(ell(a, vec3(3.6, 1., 2.)) * .8, LEAF));
  return r;
}`,
  4: `
vec2 own(vec3 p, vec3 h) {
  vec3 q = h - vec3(0., 36.6, 0.); vec2 r = vec2(smax(ell(q, vec3(12.4, 8.6, 11.8)), -q.y, 1.8), HAT);
  r = U(r, vec2(tor(q - vec3(0., .6, 0.), 11.6, 1.5), BRIM));
  // cata-vento, sempre meio virado para quem olha
  vec3 c = vec3(0., 53., 0.); r = U(r, vec2(cap(h, vec3(0., 43., 0.), c, 1.2, .9), WOOD));
  vec3 w = world(h - c), n = normalize(gF * .35 + vec3(0., .34, .8)), x = normalize(cross(vec3(0., 1., 0.), n)), y = cross(n, x);
  w = vec3(dot(w, x), dot(w, y), dot(w, n) - 1.6); w.xy = rot(-gT * .5) * w.xy; r = U(r, vec2(length(w) - 2.3, BRASS));
  float k = floor(atan(w.y, w.x) / (PI * .5)); vec2 b = rot(-k * PI * .5) * w.xy; float m = w.z + .5 - .26 * b.y;
  b = rot(-.42) * (b - vec2(6.6, 3.8)); float d = (length(b / vec2(7.2, 3.9)) - 1.) * 3.7; r = U(r, vec2(length(max(vec2(d, abs(m) - .35), 0.)) + min(max(d, abs(m) - .35), 0.) - .5, VANE + .1 * mod(k + 4., 2.)));
  // cachecol cobrindo a boca, com duas pontas ao vento
  q = p - vec3(0., 24.8 + .16 * p.z, .6); r = U(r, vec2(length(vec2(length(q.xz) - 7.8, q.y * .8)) - 3.1, CLOTH));
  float s = clamp(-(p.z + 6.) / 19., 0., 1.), fall = mix(9., 1.5, uStep) * s * s;
  for (int i = 0; i < 2; i++) { float e = float(i) * 2. - 1.; vec3 o = p - vec3(e * 2.6 + e * 2.2 * s + 1.6 * s * sin(s * 5. - gT + e), 23.6 - fall + 1.7 * s * sin(s * 6. - gT + e * 1.2), 0.); float z = max(-p.z - 6. - 19. + float(i) * 5., p.z + 5.);
    r = U(r, vec2((length(max(vec3(abs(o.x) - 2.1, abs(o.y) - .3, z), 0.)) - .7) * .7, CLOTH)); }
  r = U(r, vec2(min(ell(p - vec3(0., 31., -4.), vec3(11.5, 8.4, 8.4)), ell(p - vec3(-3.6, 37., 8.2), vec3(4.6, 2.4, 2.8))), HAIR));
  // cajado: argola de vento
  vec3 g = world(p - gTip); r = U(r, vec2(length(vec2(length(g.xy) - 3.6, g.z)) - .8, BRASS)); r = U(r, vec2(length(g) - 2.1, ORB));
  return r;
}`,
  5: `
vec2 own(vec3 p, vec3 h) {
  // capuz com abertura para o rosto
  float o = ell(p - vec3(0., 30.4, 12.4), vec3(9., 8.8, 10.)), d = smax(ell(p - vec3(0., 32.6, -.8), vec3(13., 12.6, 12.4)), -o, 1.6);
  d = smin(d, cap(p, vec3(0., 24., -2.), vec3(0., 21., -2.), 9., 9.6), 3.); vec2 r = vec2(smax(d, -o, 1.6) * .9, HAT);
  // coroa de cristais
  d = gem(lay(h, vec3(0., 42.5, -1.), vec3(0., 1., -.06)), 24., 5.);
  for (int i = 0; i < 2; i++) { float s = float(i) * 2. - 1.; d = min(d, gem(lay(h, vec3(s * 6.6, 41.4, -1.), vec3(s * .42, .9, 0.)), 17. - float(i) * 2., 3.9)); d = min(d, gem(lay(h, vec3(s * 10.6, 37.6, -1.6), vec3(s * .86, .56, -.1)), 10.5, 2.9));
    d = min(d, gem(lay(p, vec3(s * 9.2, 20.4, -1.), vec3(s * .8, .62, -.15)), 8.6, 2.5)); }
  d = min(d, gem(lay(h, vec3(0., 41.6, -6.8), vec3(0., .84, -.55)), 14.5, 3.7)); d = min(d, gem(lay(h, vec3(.6, 43.4, 5.6), vec3(.08, .9, .42)), 9.5, 2.7));
  r = U(r, vec2(d, GEM));
  r = U(r, vec2(ell(p - vec3(0., 38., 5.8), vec3(7.4, 3.6, 4.4)), HAIR));
  // cajado: lasca de cristal
  vec3 a = normalize(gTip - gBut); r = U(r, vec2(gem(lay(p, gTip - a * 1.4, a), 11., 3.1), GEM)); r = U(r, vec2(length(p - gTip + a * 1.8) - 2.1, BRASS));
  return r;
}`,
  6: `
vec2 own(vec3 p, vec3 h) {
  vec2 r = vec2(brim(h - vec3(0., 38.4, 0.), 18.2, .007), BRIM); r = U(r, vec2(ell(h - vec3(0., 40., 0.), vec3(10.2, 7.4, 10.)), HAT));
  // lua crescente de pontas para cima, sempre de frente para quem olha
  vec3 w = world(h - vec3(0., 55.6 + sin(gT) * .5, -.5)); w.xy = rot(.16) * w.xy; float d = smax(length(w.xy) - 12.6, 10.2 - length(w.xy - vec2(0., 5.4)), .8);
  r = U(r, vec2(length(max(vec2(d + 1.2, abs(w.z) - 1.1), 0.)) + min(max(d + 1.2, abs(w.z) - 1.1), 0.) - 1.2, MOON));
  r = U(r, vec2(length(w - vec3(0., 4.4, 0.)) - 2.7, ORB));
  // capa estrelada com gola alta
  float a = atan(p.x, p.z), u = clamp((24. - p.y) / 21., 0., 1.), R = 9. + 6.8 * u + .7 * u * cos(a * 7. + gT) , back = p.z - 1.6 - 1.5 * u; vec3 q = p; q.z += uStep * 3. * u * u;
  d = smax(smax(abs(length(q.xz) - R) - .6, abs(p.y - 13.4) - 10.4, 1.), back, 1.6); r = U(r, vec2(d * .8, CLOTH));
  d = smax(smax(abs(length(p.xz) - 7.6 - (p.y - 22.) * .62) - .6, abs(p.y - 25.6) - 4., .8), p.z - 3. , 1.4); r = U(r, vec2(d * .75, CLOTH));
  // cajado: anel do eclipse
  vec3 g = world(p - gTip); r = U(r, vec2(length(vec2(length(g.xy) - 4., g.z)) - 1., MOON)); r = U(r, vec2(ell(g, vec3(3.3, 3.3, 1.2)), EYE));
  return r;
}`,
};

const SCENE = `
vec2 map(vec3 P) {
  // bota
  vec2 r = vec2(1e4, 0.);
  for (int i = uZero; i < 2; i++) { float s = float(i) * 2. - 1., ph = uWalk + float(i) * PI; r = U(r, vec2(ell(P - vec3(s * 5.2, 2.5 + uStep * max(0., -sin(ph)) * 3.6, 3. + uStep * cos(ph) * 6.4), vec3(3.5, 2.7, 5.)), BOOT)); }
  vec3 p = P; p.y -= gBob; p.yz = rot(-gLean) * (p.yz - vec2(4., 0.)) + vec2(4., 0.);
  float d = robe(p); r = U(r, vec2(d, ROBE));
  r = U(r, vec2(length(vec2(length(p.xz) - robeR(13.) - .1, (p.y - 13.) * .8)) - 1.1, BRASS));
  // braços: manga larga e mão
  vec3 sr = vec3(-7., 20.4, .4), sl = vec3(7., 20.4, .4), a = normalize(gHR - sr), b = normalize(gHL - sl);
  r = U(r, vec2(min(cap(p, sr, gHR - a * 2.6, 3.1, 4.1), cap(p, sl, gHL - b * 2.6, 3.1, 4.1)), SLEEVE));
  r = U(r, vec2(min(length(p - gHR), length(p - gHL)) - 2.9, SKIN));
  r = U(r, vec2(cap(p, gBut, gTip, 1.15, 1.35), WOOD));
  // cabeça
  vec3 f = p - vec3(0., 31.2, .6); r = U(r, vec2(ell(f, vec3(10.8, 10., 10.2)), SKIN));
#if H != 6 && H != 4
  r = U(r, vec2(length(f - vec3(0., -1.4, 10.4)) - 1.7, SKIN));
#endif
  r = U(r, vec2(ell(vec3(abs(f.x) - 4.2, f.y - .7, f.z - 9.1), vec3(1.8, 2.9, 1.3)), EYE));
#if H == 1 || H == 3 || H == 4
  r = U(r, vec2(cap(vec3(abs(f.x), f.yz), vec3(2., 4.9, 9.4), vec3(6.6, 5.7, 7.8), 1.15, .7), HAIR));
#endif
  // chapéu levemente inclinado para trás, para o rosto aparecer
  vec3 h = p; h.yz = rot(.15) * (h.yz - vec2(37., 0.)) + vec2(37., 0.); h.x += uStep * cos(uWalk) * .03 * (h.y - 37.);
  return U(r, own(p, h));
}

vec3 lin(vec3 c) { return pow(c, vec3(2.2)); }
// Cor, brilho e luz própria de cada material.
vec3 paint(float id, vec3 P, vec3 n, float nv, out float gloss, out float glow) {
  gloss = 0.; glow = 0.; vec3 p = P; p.y -= gBob; p.yz = rot(-gLean) * (p.yz - vec2(4., 0.)) + vec2(4., 0.); vec3 c = cMain; float a = atan(p.x, p.z), vane = fract(id) * 10.; id = floor(id);
  if (id == ROBE) {
    float hem = 4.9;
#if H == 1
    hem = 4.4 + 2.2 * abs(fract(a * 7. / PI) * 2. - 1.);
#elif H == 2
    hem = 5. + 1.1 * sin(a * 7.);
#endif
    c = p.y < hem ? cTrim : cMain; if (abs(a) < .34 && p.y > hem) c = mix(cMain, cTrim, .62); if (abs(abs(a) - .34) < .05 && p.y > hem) c = cMain * .6;
  } else if (id == SLEEVE) { float e = min(length(p - gHR), length(p - gHL)); c = e < 5.4 ? cTrim : cMain * 1.12; }
  else if (id == SKIN) { c = cSkin; vec3 f = p - vec3(0., 31.2, .6); c = mix(c, c * vec3(1.12, .74, .7), .5 * smoothstep(3.4, 1., length(vec3(abs(f.x) - 6.9, f.y + 2.8, (f.z - 7.6) * .5)))); }
  else if (id == EYE) { vec3 f = p - vec3(0., 31.9, 9.7);
#if H == 6
    c = vec3(1., .93, .62); glow = 1.; if (length(P - gTip) < 6.) { c = vec3(.09, .05, .16); glow = 0.; gloss = .5; }
#else
    c = vec3(.09, .06, .15); gloss = .3; if (length(vec2(abs(f.x) - 4.2 + (f.x > 0. ? -.6 : .6), f.y - 1.1)) < .85) { c = vec3(1.); glow = 1.; }
#endif
  } else if (id == HAT) { c = cHat;
#if H == 0
    if (p.y > 38. && p.y < 43.4) c = cMain * .8;
#elif H == 2
    vec3 q = p - vec3(0., 38., 0.); q.yz = rot(.15) * (q.yz + vec2(1., 0.)) - vec2(1., 0.); float u = clamp(q.y / 27., 0., 1.); q.x -= 6. * u * u; q.z += 5. * u * u; float A = atan(q.x, q.z), f = fract(A / (2. * PI) + u * 3.3 + .12), rib = smoothstep(-.1, .3, sin(A * 8. - f * 2.4)) * smoothstep(.12, .3, f) * smoothstep(.97, .7, f); c = mix(cHat, cBand, .72 * rib); c = mix(cMain * .82, c, smoothstep(.04, .13, f) * smoothstep(1., .95, f)); gloss = .5;
#elif H == 3
    vec3 q = p; q.yz = rot(.15) * (q.yz - vec2(37., 0.)); q = normalize(q / vec3(19.6, 15.4, 19.)); gloss = .18; if (n.y < -.35) c = cBand * .92;
    else { const vec3 dots[10] = vec3[10](vec3(-.5, .72, .5), vec3(.42, .8, .45), vec3(.05, .3, 1.), vec3(-.95, .3, .3), vec3(.92, .3, .36), vec3(.6, .72, -.42), vec3(-.4, .8, -.5), vec3(0., .32, -1.), vec3(-.86, .32, -.62), vec3(.84, .28, -.66)); for (int i = uZero; i < 10; i++) if (dot(q, normalize(dots[i])) > .972 - .012 * float(i % 3)) c = cBand; }
#elif H == 5
    float o = ell(p - vec3(0., 30.4, 12.4), vec3(9., 8.8, 10.)); if (o < 1.7) c = cBand;
#elif H == 6
    if (p.y < 41.6) c = cBand;
#endif
  } else if (id == BRIM) { c = cHat; float l = length(p.xz);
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
  } else if (id == HAIR) { c = cHair;
#if H == 1
    c = mix(vec3(.93, .36, .16), vec3(1., .78, .32), smoothstep(26., 13., p.y) * .9); if (p.y > 30.) c = vec3(.8, .3, .15); glow = .25;
#elif H == 2
    c = mix(cHair, cTrim, .5 + .5 * sin(a * 16. + p.y * .5)); gloss = .2;
#elif H == 3
    c = mix(cHair, vec3(.62, .72, .38), .45 * smoothstep(.2, -1., sin(p.x * 1.15) * sin(p.y * 1.05 + 1.)));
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
  } else if (id == BRASS) { c = vec3(.85, .64, .25); gloss = .8; }
  else if (id == BOOT) { c = vec3(.29, .19, .2); gloss = .15; }
  else if (id == FIRE) { float k = smoothstep(.35, .95, nv) * smoothstep(64., 46., p.y); if (length(P - gTip) < 13.) k = smoothstep(.3, .9, nv); c = mix(vec3(.93, .3, .14), vec3(1., .6, .2), smoothstep(0., .55, k)); c = mix(c, vec3(1., .88, .5), smoothstep(.5, 1., k)); glow = .8; }
  else if (id == GEM) { float t = .5 + .5 * dot(n, normalize(vec3(-.5, .4, .7))); c = mix(cTrim * vec3(.72, .5, .74), cBand, t); c = mix(c, vec3(1.), .45 * smoothstep(.72, 1., t)); gloss = 1.; glow = .28; }
  else if (id == LEAF) { c = mix(cTrim, vec3(.42, .66, .25), .5 + .5 * sin(a * 9.)); gloss = .1; }
  else if (id == CLOTH) { c = cTrim;
#if H == 4
    c = vec3(.36, .55, .78); if (p.z < -20.) c = cTrim;
#elif H == 6
    c = cMain * 1.1; vec2 g = vec2(a * 5., p.y * .36), k = floor(g); if (hash(k) > .7 && length(fract(g) - .5) < .2) { c = cOrb; glow = .7; } if (p.y < 4.6 || p.y > 28.2) c = cBand;
#endif
  } else if (id == MOON) { c = vec3(1., .91, .64); glow = .5; gloss = .2; }
  else if (id == VANE) { c = vane > .5 ? cTrim : vec3(.53, .66, .87); gloss = .1; }
  return lin(c);
}

float shadow(vec3 p, vec3 l) { float s = 1., t = 1.2; for (int i = uZero; i < 26; i++) { float d = map(p + l * t).x; s = min(s, 7. * d / t); t += clamp(d, .5, 3.); if (s < .02 || t > 42.) break; } return clamp(s, 0., 1.); }

vec4 look(vec2 at) {
  // Raios paralelos, vistos de cima para baixo, no referencial do mago.
  float sp = sin(uPitch), cp = cos(uPitch); vec3 back = vec3(0., sp, cp), up = vec3(0., cp, -sp), wo = vec3(at.x, 0., 0.) + up * at.y + back * 90.;
  #define LOCAL(v) vec3(dot(v, gX), v.y, dot(v, gF))
  vec3 ro = LOCAL(wo), rd = -LOCAL(back), sun = normalize(vec3(-.46, .78, .52)), l = LOCAL(sun);
  float t = 30., prev = 1e4, pass = 1e4, tp = 0., was = 0.; vec2 m = vec2(1.); bool hit = false;
  for (int i = uZero; i < 150; i++) {
    m = map(ro + rd * t); if (m.x < .015) { hit = true; break; }
    if (m.x > prev && prev < 1.) { if (prev < pass) { pass = prev; tp = t; was = m.y; } } prev = m.x; t += m.x * .82; if (t > 165.) break;
  }
  const vec3 INK = vec3(.09, .063, .169);
  if (!hit) return vec4(0.);
  vec3 p = ro + rd * t, n = vec3(0.); for (int i = uZero; i < 4; i++) { vec3 e = .5773 * (2. * vec3(float(((i + 3) >> 1) & 1), float((i >> 1) & 1), float(i & 1)) - 1.); n += e * map(p + e * .04).x; } n = normalize(n);
  vec3 v = -rd; float nv = max(dot(n, v), 0.), ao = 0., k = 1.; for (int i = uZero; i < 5; i++) { float h = .4 + 1.5 * float(i); ao += (h - map(p + n * h).x) * k; k *= .72; } ao = clamp(1. - ao * .085, 0., 1.);
  float gloss, glow; vec3 c = paint(m.y, p, n, nv, gloss, glow), wn = world(n); float nl = dot(n, l), sh = nl > -.2 ? shadow(p + n * .3, l) : 0.;
  vec3 sky = mix(vec3(.30, .24, .46), vec3(.62, .68, .92), wn.y * .5 + .5), col = c * (sky * ao * .8 + vec3(1.28, 1.14, .98) * smoothstep(-.18, .85, nl) * mix(.12, 1., sh));
  col += vec3(.55, .5, .95) * pow(1. - nv, 3.) * .22 * ao * (.4 + .6 * max(wn.y, 0.)); col += gloss * pow(max(dot(n, normalize(l + v)), 0.), 42.) * .85 * (.25 + .75 * sh);
  col = mix(col, c * (.82 + .35 * nv), glow); col = pow(clamp(col, 0., 1.), vec3(1. / 2.2));
  // contorno interno: onde uma parte passa na frente de outra bem mais atrás
  if (t - tp > 3.4 && !(m.y == FIRE && was == FIRE)) col = mix(col, INK, .85 * smoothstep(.95, .45, pass));
  return vec4(col, 1.);
}

void main() {
  pose(); vec2 px = gl_FragCoord.xy - uAt; vec4 sum = vec4(0.);
  for (int j = uZero; j < uAA; j++) for (int i = uZero; i < uAA; i++) { vec2 q = (px + (vec2(float(i), float(j)) + .5) / float(uAA) - .5) / uSize; sum += look(vec2(uBox.x + q.x * uBox.z, -(uBox.y + (1. - q.y) * uBox.w))); }
  frag = sum / float(uAA * uAA);
}
`;

const rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255);
export class Studio {
  constructor(w, h) {
    this.canvas = document.createElement('canvas'); this.canvas.width = w; this.canvas.height = h;
    const gl = this.gl = this.canvas.getContext('webgl2', { alpha: true, premultipliedAlpha: true, preserveDrawingBuffer: true, antialias: false }); this.progs = {};
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0); gl.enable(gl.SCISSOR_TEST); this.clear();
  }
  clear() { const gl = this.gl; gl.disable(gl.SCISSOR_TEST); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); gl.enable(gl.SCISSOR_TEST); }
  prog(n) {
    if (this.progs[n]) return this.progs[n];
    const gl = this.gl, p = gl.createProgram(), add = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); gl.attachShader(p, s); return s; };
    add(gl.VERTEX_SHADER, '#version 300 es\nlayout(location=0) in vec2 v; void main() { gl_Position = vec4(v, 0., 1.); }');
    const f = add(gl.FRAGMENT_SHADER, `#version 300 es\nprecision highp float; precision highp int;\n#define H ${n}\n` + COMMON + HOUSE[n] + SCENE); gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(`casa ${n}: ` + (gl.getShaderInfoLog(f) || gl.getProgramInfoLog(p)));
    const u = {}; for (const k of ['uBox', 'uAt', 'uSize', 'uDir', 'uWalk', 'uStep', 'uIdle', 'uCast', 'uPitch', 'uAA', 'uZero', 'cMain', 'cTrim', 'cHat', 'cBand', 'cHair', 'cOrb', 'cSkin']) u[k] = gl.getUniformLocation(p, k);
    return this.progs[n] = { p, u };
  }
  // Desenha um mago no retângulo (x, y, w, h) da tela do estúdio, com y para baixo.
  draw(house, { x = 0, y = 0, w, h, dir = Math.PI / 2, walk = 0, step = 0, idle = 0, cast = 0, aa = 3, box = BOX, skin }) {
    const gl = this.gl, L = LOOKS[house], { p, u } = this.prog(L.n), Y = this.canvas.height - y - h; gl.useProgram(p); gl.viewport(0, 0, this.canvas.width, this.canvas.height); gl.scissor(x, Y, w, h);
    gl.uniform4f(u.uBox, box.x, box.y, box.w, box.h); gl.uniform2f(u.uAt, x, Y); gl.uniform2f(u.uSize, w, h); gl.uniform1f(u.uDir, dir); gl.uniform1f(u.uWalk, walk); gl.uniform1f(u.uStep, step); gl.uniform1f(u.uIdle, idle); gl.uniform1f(u.uCast, cast); gl.uniform1f(u.uPitch, PITCH); gl.uniform1i(u.uAA, aa); gl.uniform1i(u.uZero, 0);
    for (const [k, v] of [['cMain', L.main], ['cTrim', L.trim], ['cHat', L.hat], ['cBand', L.band], ['cHair', L.hair], ['cOrb', L.orb], ['cSkin', skin ?? L.skin]]) gl.uniform3f(u[k], ...rgb(v));
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }
  // Um sprite pronto, w × h pontos: o mago com um contorno escuro uniforme em volta.
  sprite(house, { w, h, box = BOX, ...pose }) {
    const make = () => { const e = document.createElement('canvas'); e.width = w; e.height = h; return e; }, r = 1.35 * w / box.w, out = make(), c = out.getContext('2d');
    this.gl.scissor(0, this.canvas.height - h, w, h); this.gl.clear(this.gl.COLOR_BUFFER_BIT); this.draw(house, { w, h, box, ...pose });
    const raw = make(); raw.getContext('2d').drawImage(this.canvas, 0, 0, w, h, 0, 0, w, h);
    for (let i = 0; i < 28; i++) { const a = i / 28 * Math.PI * 2; c.drawImage(raw, Math.cos(a) * r, Math.sin(a) * r); }
    c.globalCompositeOperation = 'source-in'; c.fillStyle = '#17102b'; c.fillRect(0, 0, w, h); c.globalCompositeOperation = 'source-over'; c.drawImage(raw, 0, 0); return out;
  }
}
