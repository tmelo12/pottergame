// O que atrapalha um mago: o símbolo de cada efeito ruim, quanto ele dura e a mensagem que aparece quando ele pega você.
// Funções puras, sem página: recebem as notícias do servidor (S é a nova, was é a anterior).
import { EVENTS } from './shared.js';

const ring = (x, y, r) => `M${x} ${y - r}a${r} ${r} 0 1 0 0 ${2 * r}a${r} ${r} 0 1 0 0-${2 * r}Z`;
const event = (type, icon) => ({ name: EVENTS[type].name, text: EVENTS[type].text, dur: EVENTS[type].dur, icon });
// dur: segundos que dura, os mesmos de game.js, para o aro do símbolo saber quanto falta. text: o que muda para você, usado
// quando não se sabe quem causou. icon: desenho num quadro de 24 por 24, preenchido com a regra evenodd.
export const CURSES = {
  lento: { name: 'Lentidão', text: 'Você anda mais devagar', dur: 4,
    icon: ring(9.8, 11, 7.2) + ring(9.8, 11, 4.7) + ring(9.8, 11, 2.3) + 'M1 22.2C1 20.3 2.6 19.4 4.6 19.4H15.4C17.3 19.4 18.2 18.4 18.2 16.6V11.2C18.2 9.8 18.7 8.8 19.4 8.3L17.6 4.6L19.4 3.7L21.1 7.4L22.3 3.6L24 4.2L22.8 8.6C23.4 9.2 23.6 10.2 23.6 11.4V16.6C23.6 20.3 21.2 22.2 17.8 22.2Z' },
  confuso: { name: 'Direção invertida', text: 'Você anda para o lado contrário', dur: 4,
    icon: 'M2.5 4.4H13.4V.8L22.6 6.4L13.4 12V8.4H2.5ZM21.5 15.6H10.6V12L1.4 17.6L10.6 23.2V19.6H21.5Z' },
  escuro: { name: 'Escuridão', text: 'Você só enxerga de perto', dur: 6,
    icon: 'M3.4 5.4C5.4 9.2 8.3 11.2 12 11.2S18.6 9.2 20.6 5.4L23.4 6.8C22.7 8.3 21.8 9.6 20.8 10.7L23 14.2L20.4 15.9L18.4 12.7C17.3 13.4 16.1 13.8 14.8 14.1L15.4 18.4L12.4 18.9L11.6 14.4C9.7 14.4 7.5 13.8 5.7 12.7L3.6 15.9L1 14.2L3.2 10.7C2.2 9.6 1.3 8.3 .6 6.8Z' },
  preso: { name: 'Pés presos', text: 'Você não pode andar', dur: 1.6,
    icon: 'M6 10.4V7.2A6 6 0 0 1 18 7.2V10.4H18.8A2 2 0 0 1 20.8 12.4V21.2A2 2 0 0 1 18.8 23.2H5.2A2 2 0 0 1 3.2 21.2V12.4A2 2 0 0 1 5.2 10.4ZM9.2 10.4H14.8V7.2A2.8 2.8 0 0 0 9.2 7.2ZM12 13.6A2 2 0 0 0 10.8 17.2V20.2H13.2V17.2A2 2 0 0 0 12 13.6Z' },
  tinta: { name: 'Visão manchada', text: 'Você pegou a Tinta viva', dur: 6,
    icon: 'M2.4 14.6C.2 7.6 3.4 5 7 5C8.2 .4 12.2-.6 15.2 3.6C21.4 2.6 23.4 6.6 21 10.4C24.6 15 21.6 18.6 16.6 17.6C15.4 21.6 9.4 22.4 7.8 17.6C5.2 19.2 3 17.4 2.4 14.6Z' + 'M8.6 7.6A2 2.7 0 0 0 8.6 13A2 2.7 0 0 0 8.6 7.6ZM14.8 7.6A2 2.7 0 0 0 14.8 13A2 2.7 0 0 0 14.8 7.6Z' + ring(20.4, 20.8, 2) },
  nevoa: event('nevoa', 'M6.4 13.2A4.9 4.9 0 0 1 5.7 3.5A6.6 6.6 0 0 1 17.8 3.6A4.9 4.9 0 0 1 18 13.2ZM1.8 15.4H17.4V18.2H1.8ZM6.6 20.2H22.2V23H6.6Z'),
  gelo: event('gelo', 'M3.4 .8H7.2C7.2 5.8 11.2 7.2 11.2 12S7.2 18.2 7.2 23.2H3.4C3.4 17.2 7.4 15.8 7.4 12S3.4 6.8 3.4 .8ZM12.8 .8H16.6C16.6 5.8 20.6 7.2 20.6 12S16.6 18.2 16.6 23.2H12.8C12.8 17.2 16.8 15.8 16.8 12S12.8 6.8 12.8 .8Z'),
  ponteiro: event('ponteiro', ring(12, 12, 11.2) + ring(12, 12, 8.2) + 'M10.4 14.6L9.4 11.8L18.2 5.8L13.2 15.2Z'),
  estrelas: event('estrelas', 'M15 7.4L17.3 12.6L23 13.2L18.7 17L20 22.6L15 19.7L10 22.6L11.3 17L7 13.2L12.7 12.6ZM.8 2.8L2.8 .8L10.8 8.8L8.8 10.8ZM8.4 1.8L10 .4L14 4.6L12.4 6ZM.4 10L1.8 8.4L6 12.4L4.6 14Z'),
  troca: event('troca', 'M12 1.2A10.8 10.8 0 0 1 21.4 6.6L23.6 5.4L22.8 12.8L16 9.8L18.6 8.2A7.6 7.6 0 0 0 5.4 8.2L2.6 6.6A10.8 10.8 0 0 1 12 1.2ZM12 22.8A10.8 10.8 0 0 1 2.6 17.4L.4 18.6L1.2 11.2L8 14.2L5.4 15.8A7.6 7.6 0 0 0 18.6 15.8L21.4 17.4A10.8 10.8 0 0 1 12 22.8Z'),
  desaba: { name: 'Salão desabando', text: 'Corra para o centro', dur: 0,
    icon: 'M9.8 .6H14.2V4.4H17L12 10L7 4.4H9.8ZM9.8 23.4H14.2V19.6H17L12 14L7 19.6H9.8ZM.6 9.8V14.2H4.4V17L10 12L4.4 7V9.8ZM23.4 9.8V14.2H19.6V17L14 12L19.6 7V9.8Z' },
};

const MINE = ['lento', 'confuso', 'escuro', 'preso', 'tinta'], ROOM = ['nevoa', 'gelo'];
// O que atrapalha o mago p agora: pares [efeito, quanto falta de 1 a 0]. room: conta também o que vale para o salão todo.
// Perto da lesma lunar a lentidão não tem hora para acabar: o servidor repete .1, e o aro fica vazio.
export function woes(S, p, room = false) {
  const list = MINE.filter(k => p.fx[k]).map(k => [k, p.fx[k] <= .1 ? 0 : Math.min(1, p.fx[k] / CURSES[k].dur)]);
  if (room && S.e?.on && ROOM.includes(S.e.type)) list.push([S.e.type, Math.min(1, S.e.left / CURSES[S.e.type].dur)]);
  return list;
}

// Percebe o que acabou de pegar o mago "me" e diz o que mostrar: { kind, name, text, by }. by é o id de quem causou, se alguém causou.
// name(id) devolve o nome da pessoa. Olha o estado do mago, e não só os avisos, porque com a rede ruim um aviso pode não chegar.
export class Herald {
  constructor() { this.slug = -99; }
  read(was, S, me, name) {
    const p = S.p.find(q => q.id === me), old = was?.p.find(q => q.id === me)?.fx ?? {}, out = [];
    if (S.c < this.slug) this.slug = -99;   // começou outra partida
    if (!p?.al) return out;
    const say = (kind, text = CURSES[kind].text, by = 0) => out.push({ kind, name: CURSES[kind].name, text, by });
    const saw = fn => S.ev.find(fn), took = (type, mine) => saw(e => e.k === 'take' && e.type === type && (e.id === me) === mine), cast = h => saw(e => e.k === 'grand' && e.h === h && e.id !== me);
    // O que vale para todos.
    const type = S.e?.on ? S.e.type : '';
    if (type && type !== 'cha' && !(was?.e?.on && was.e.type === type)) say(type);
    if (S.c >= 88 && !(was?.c >= 88)) say('desaba');
    // O que pegou você. Um efeito que já valia e ganhou tempo de novo também conta.
    for (const k of MINE) {
      const now = p.fx[k] ?? 0, before = old[k] ?? 0, slug = k === 'lento' && now <= .1;
      if (slug && now) { if (!before && S.c - this.slug > 8) say(k, 'Saia de perto da Lesma lunar'); this.slug = S.c; }
      if (slug || !now || (before && now < before + .3)) continue;
      if (k === 'lento') {
        const e = took('relogio', false);
        if (took('geleia', true)) say(k, 'Você pegou a Geleia sonolenta'); else if (e) say(k, `${name(e.id)} pegou o Relógio parado`, e.id); else say(k);
      } else if (k === 'confuso') {
        const by = saw(e => e.k === 'hex' && e.id === me)?.by;
        say(k, by ? `Gralha de ${name(by)}` : undefined, by);
      } else if (k === 'escuro') { const e = cast('eclipse'); say(k, e && `${name(e.id)} lançou Noite Súbita`, e?.id); }
      else if (k === 'preso') { const e = cast('raiz'); say(k, e && `${name(e.id)} lançou Jardim Faminto`, e?.id); }
      else say(k);
    }
    return out;
  }
}
