// Dados usados pelo servidor e pelo navegador.
export const W = 1600, H = 960, CELL = 40, COLS = 40, ROWS = 24, MAX_PLAYERS = 6;

// Feitiço comum: velocidade em pixels por segundo e tempo de voo. O alcance (speed * life) é o mesmo de antes
// da mudança de velocidade, e a linha de mira mostra exatamente esse alcance. A casa Eclipse voa fast vezes mais rápido.
export const BOLT = { speed: 680, life: 1.07, fast: 1.25, every: .4 };
export const boltRange = house => BOLT.speed * BOLT.life * (house === 'eclipse' ? BOLT.fast : 1);
// Até onde vai um feitiço comum lançado pelo mago p ({ x, y, h }) na direção a, no salão grid:
// o alcance da casa, ou a primeira parede ou estante, onde o feitiço some. É o tamanho da linha de mira.
export function aimReach(grid, p, a) {
  const len = boltRange(p.h), cos = Math.cos(a), sin = Math.sin(a);
  for (let d = 14; d < len; d += 5) {
    const x = p.x + cos * d, y = p.y + sin * d;
    if (x < 0 || y < 0 || x >= W || y >= H || grid[Math.floor(y / CELL) * COLS + Math.floor(x / CELL)]) return d;
  }
  return len;
}

export const HOUSES = {
  brasa: { name: 'Brasa', color: '#f0683c', dark: '#8c2f22', passive: 'Suas runas explodem numa área 25% maior.',
    grand: 'Chuva de Cinzas', grandText: 'Brasas caem do céu sobre os rivais.',
    icon: 'M12 1c1 5 8 7 8 14a8 8 0 0 1-16 0c0-3 2-5 3-8 2 1 3 2 3 4 1-3 3-6 2-10z' },
  mare: { name: 'Maré', color: '#41b0ea', dark: '#1d5386', passive: 'Recupera vida após 4 segundos sem levar dano.',
    grand: 'Maré Cheia', grandText: 'Uma onda circular fere e arremessa quem alcançar.',
    icon: 'M2 9q5-8 10 0t10 0v6q-5 8-10 0t-10 0z' },
  raiz: { name: 'Raiz', color: '#93c94f', dark: '#3f6a2c', passive: 'Começa com 15 pontos de vida a mais.',
    grand: 'Jardim Faminto', grandText: 'Raízes prendem os rivais próximos e brotam sob eles.',
    icon: 'M3 21C1 9 8 2 22 2c0 13-7 20-15 17l8-10z' },
  vento: { name: 'Vendaval', color: '#e9eef5', dark: '#7887a3', passive: 'O impulso recarrega 35% mais rápido.',
    grand: 'Cinco Ciclones', grandText: 'Cinco ciclones atravessam paredes e caçam rivais.',
    icon: 'M12 12V1q10 2 0 11h11q-2 10-11 0v11q-10-2 0-11H1q2-10 11 0z' },
  eclipse: { name: 'Eclipse', color: '#b57bea', dark: '#55308a', passive: 'Seus feitiços voam 25% mais rápido.',
    grand: 'Noite Súbita', grandText: 'Você some, corre e fere mais. Os rivais ficam no escuro.',
    icon: 'M16 1a11 11 0 1 0 7 15A10 10 0 0 1 16 1z' },
  quartzo: { name: 'Quartzo', color: '#f591bd', dark: '#97406b', passive: 'Ganha um escudo novo a cada 20 segundos.',
    grand: 'Prisma Partido', grandText: 'Vinte estilhaços ricocheteiam, e você fica intocável por 2 segundos.',
    icon: 'M12 1l7 7-3 15H8L5 8z' },
};

export const PETS = {
  coruja: { name: 'Coruja', text: 'cura você aos poucos' },
  dragao: { name: 'Dragãozinho', text: 'aumenta seu dano em 40%' },
  sapo: { name: 'Sapo', text: 'dá 30 de vida a mais' },
  lesma: { name: 'Lesma lunar', text: 'deixa lento quem chega perto' },
  gralha: { name: 'Gralha', text: 'embaralha os passos do rival mais próximo' },
  raposa: { name: 'Raposa', text: 'deixa você mais rápido' },
};

export const ITEMS = {
  cha: { name: 'Chá fumegante', text: 'recupera 35 de vida', good: true },
  cometa: { name: 'Pena de cometa', text: 'velocidade por 7 segundos', good: true },
  espelho: { name: 'Espelho de bolso', text: 'bloqueia um golpe e devolve feitiços', good: true },
  vela: { name: 'Vela tripla', text: 'três feitiços por disparo', good: true },
  relogio: { name: 'Relógio parado', text: 'todos os rivais ficam lentos', good: true },
  bolo: { name: 'Bolo suspeito', text: 'você encolhe ou vira gigante', good: null },
  tinta: { name: 'Tinta viva', text: 'mancha a sua visão', good: false },
  geleia: { name: 'Geleia sonolenta', text: 'você fica lento', good: false },
};

export const EVENTS = {
  nevoa: { name: 'Névoa no salão', text: 'Ninguém enxerga longe', dur: 10 },
  gelo: { name: 'Chão encerado', text: 'Todos escorregam', dur: 10 },
  ponteiro: { name: 'Ponteiro solto', text: 'Fuja da haste que gira', dur: 11 },
  estrelas: { name: 'Estrelas cadentes', text: 'Saia de baixo e pegue os presentes', dur: 8 },
  troca: { name: 'Troca de lugares', text: 'Todos mudam de posição', dur: 1 },
  cha: { name: 'Hora do chá', text: 'Há chá para quem chegar primeiro', dur: 3 },
};

// Ambientes sorteados a cada partida: cores do piso, do desenho incrustado e das paredes.
export const THEMES = {
  relogio: { name: 'Salão do Relógio', floor: '#3d4168', inlay: '#d9a441', top: '#8b90c4', front: '#5a5f95', trim: '#d9a441' },
  estufa: { name: 'Estufa Noturna', floor: '#2f4a47', inlay: '#a8cfa0', top: '#8fa88c', front: '#56705f', trim: '#c9b36a' },
  adega: { name: 'Adega Funda', floor: '#4b3b4e', inlay: '#d08f5e', top: '#ab9294', front: '#74595f', trim: '#d08f5e' },
  terraco: { name: 'Terraço Gelado', floor: '#546789', inlay: '#e4f0ff', top: '#d3dff2', front: '#8194b8', trim: '#f4faff' },
  cisterna: { name: 'Cisterna Velha', floor: '#2b485c', inlay: '#74c7cc', top: '#86aab3', front: '#4c6d7a', trim: '#74c7cc' },
};

// Times do modo em times, numerados de 1 a 3 (o 0 quer dizer "sem time"). Cada um tem cor e símbolo próprios,
// diferentes das casas, para colegas e rivais se reconhecerem de longe.
const gear = () => {
  let d = 'M';
  for (let i = 0; i < 32; i++) {
    const a = (i - .5) / 32 * Math.PI * 2, r = (i >> 1) & 1 ? 11.4 : 8.4;
    d += `${(12 + Math.cos(a) * r).toFixed(1)} ${(12 + Math.sin(a) * r).toFixed(1)}${i < 31 ? 'L' : 'Z'}`;
  }
  return d + 'M15.4 12a3.4 3.4 0 1 0-6.8 0a3.4 3.4 0 1 0 6.8 0Z';
};
export const TEAMS = [null,
  { name: 'Engrenagem', color: '#ffd23f', icon: gear() },
  { name: 'Ampulheta', color: '#38e0c6', icon: 'M5 2h14v2.5l-5.2 7.5 5.2 7.5V22H5v-2.5l5.2-7.5L5 4.5Z' },
  { name: 'Sino', color: '#ff4f63', icon: 'M12 1.5a2 2 0 0 1 2 2v.8a6.5 6.5 0 0 1 4.5 6.2v5l2.3 3.5H3.2l2.3-3.5v-5A6.5 6.5 0 0 1 10 4.3v-.8a2 2 0 0 1 2-2ZM9.5 20.5h5a2.5 2.5 0 0 1-5 0Z' },
];
