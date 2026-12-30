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
    icon: 'M12.6 .8C15.8 4.6 21.2 8.4 21.2 15C21.2 19.8 17.4 23 12 23C6.6 23 2.8 19.8 2.8 15C2.8 11.6 4.8 9.8 4.9 6.6C7.4 7.4 8.8 9 8.8 11.4C11.8 8.8 13.6 5 12.6 .8ZM12.2 12L9 16.2L12.2 20.4L15.4 16.2Z' },
  mare: { name: 'Maré', color: '#41b0ea', dark: '#1d5386', passive: 'Recupera vida após 4 segundos sem levar dano.',
    grand: 'Maré Cheia', grandText: 'Uma onda circular fere e arremessa quem alcançar.',
    icon: 'M.9 21.7C.4 9.6 5.8 1 14 1C19.8 1 23.4 4.8 23.4 9.4C23.4 13.2 20.8 15.8 17.6 15.8C14.9 15.8 12.9 14 12.9 11.6C12.9 9.5 14.5 7.9 16.5 7.9C18 7.9 19.2 8.8 19.4 10.2C19.5 11.3 18.7 12.1 17.7 12.2C19.4 12.6 20.4 11.2 20.4 9.4C20.4 6.4 17.8 4.4 14.6 4.4C10.8 4.4 8 7.5 8 11.6C8 16.4 11.7 19.4 16.4 19.4C19 19.4 21.3 18.6 23.2 17.2V21.5C20.4 23.5 17.4 23.3 14.8 22.1C12 20.9 9.4 20.9 6.8 22.1C4.8 22.9 2.8 22.9 .9 21.7Z' },
  raiz: { name: 'Raiz', color: '#93c94f', dark: '#3f6a2c', passive: 'Começa com 15 pontos de vida a mais.',
    grand: 'Jardim Faminto', grandText: 'Raízes prendem os rivais próximos e brotam sob eles.',
    icon: 'M12 .8C18.6 .8 23.5 5 23.5 11C20.4 9.8 17.6 9.3 14.5 9.2C14.4 12.4 15 14.4 17 15.8C19 17.2 21.4 17.6 23.2 20.6C20.8 19.4 18.8 19.2 16.8 19.4C18.2 20.6 19 22 19.2 23.9C17.4 21.6 15.8 20.2 14 19.5C13.8 21.2 13.1 22.8 12 24C10.9 22.8 10.2 21.2 10 19.5C8.2 20.2 6.6 21.6 4.8 23.9C5 22 5.8 20.6 7.2 19.4C5.2 19.2 3.2 19.4 .8 20.6C2.6 17.6 5 17.2 7 15.8C9 14.4 9.6 12.4 9.5 9.2C6.4 9.3 3.6 9.8 .5 11C.5 5 5.4 .8 12 .8Z' },
  vento: { name: 'Vendaval', color: '#e9eef5', dark: '#7887a3', passive: 'O impulso recarrega 35% mais rápido.',
    grand: 'Cinco Ciclones', grandText: 'Cinco ciclones atravessam paredes e caçam rivais.',
    icon: 'M12 9.5L12 .8C16.7 1.4 18.9 4.5 17.4 8.6L14.4 10.7L14.9 11.6L23.1 8.9C24 13.5 21.7 16.6 17.4 16.4L14.4 14.3L13.8 14.9L18.9 22C14.7 24.2 11.1 23 9.9 18.8L11.1 15.4L10.2 14.9L5.1 22C1.7 18.7 1.7 14.9 5.3 12.5L9 12.5L9.1 11.6L.9 8.9C2.9 4.6 6.5 3.5 10 6.2L11.1 9.6Z' },
  eclipse: { name: 'Eclipse', color: '#b57bea', dark: '#55308a', passive: 'Seus feitiços voam 25% mais rápido.',
    grand: 'Noite Súbita', grandText: 'Você some, corre e fere mais. Os rivais ficam no escuro.',
    icon: 'M11.4 1A11 11 0 1 0 23 12.6A8.7 8.7 0 1 1 11.4 1ZM15.1 2.4A6.5 6.5 0 0 1 15.1 15.4A6.5 6.5 0 0 1 15.1 2.4Z' },
  quartzo: { name: 'Quartzo', color: '#f591bd', dark: '#97406b', passive: 'Ganha um escudo novo a cada 20 segundos.',
    grand: 'Prisma Partido', grandText: 'Vinte estilhaços ricocheteiam, e você fica intocável por 2 segundos.',
    icon: 'M13.1 .8L16.7 5.5L16.3 9.3L8.3 13.1L7.9 6.4ZM16 11.5L15 22.8H9.3L8.5 15.1ZM2.1 8.2L6.1 10.4L7.4 22.8H5.4L.8 13ZM22 10.2L23.2 14.5L18.8 22.8H16.9L18.1 12.4Z' },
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
