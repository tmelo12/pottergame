// O avatar que cada pessoa monta: gênero, pele, cabelo, barba e rosto. A roupa, o chapéu e o cajado vêm da casa sorteada.
// Usado pelo servidor, pelo navegador e pelo gerador das fotos (arte/). A ordem das listas vai nos nomes das fotos: para
// criar uma opção, acrescente no fim e gere as fotos de novo.
export const SEXES = ['Masculino', 'Feminino'];
export const SKINS = [['Porcelana', '#f8dcc3'], ['Clara', '#f0c39c'], ['Bege', '#e0a878'], ['Dourada', '#c98a5e'], ['Morena', '#a86f4a'], ['Castanha', '#865338'], ['Escura', '#653e2c'], ['Ébano', '#472b21']];
export const TINTS = [['Preto', '#2d2733'], ['Castanho-escuro', '#4e3026'], ['Castanho', '#83502f'], ['Ruivo', '#c4552b'], ['Mel', '#c08c44'], ['Loiro', '#edc866'], ['Grisalho', '#9c9cab'], ['Branco', '#f1eff6'],
  ['Vinho', '#a8325c'], ['Roxo', '#7d50c4'], ['Azul', '#3c7fd0'], ['Verde-água', '#3fb39a']];
export const HAIRS = ['Careca', 'Curto', 'Espetado', 'Chanel', 'Comprido', 'Cacheado', 'Black power', 'Tranças', 'Rabo de cavalo', 'Dreads', 'Maria-chiquinha'];
export const BEARDS = ['Nenhuma', 'Bigode', 'Cavanhaque', 'Curta', 'Longa', 'Trançada'];
export const EYES = ['Redondos', 'Amendoados', 'Serenos', 'Sorridentes'];
export const GLASSES = ['Nenhum', 'Redondos', 'Quadrados', 'Monóculo', 'Tapa-olho'];
export const EARS = ['Nenhum', 'Argola', 'Gota'];
export const PAINTS = ['Nenhuma', 'Listras', 'Pontos', 'Estrela', 'Sardas'];

// O avatar viaja como um texto curto, com um algarismo de 0 a z para cada escolha, nesta ordem.
export const CHOICES = { sex: SEXES, skin: SKINS, hair: HAIRS, tint: TINTS, beard: BEARDS, eyes: EYES, glass: GLASSES, ear: EARS, paint: PAINTS };
const KEYS = Object.keys(CHOICES);
export const FEMALE = 1;
// Cabelos com mechas soltas, que balançam ao andar. Os outros são presos na cabeça e só precisam de poucas fotos.
export const LOOSE = [4, 5, 7, 8, 9, 10];

// Barba e bigode só existem no masculino.
export const fit = a => (a.sex === FEMALE && a.beard ? { ...a, beard: 0 } : a);
export const write = a => KEYS.map(k => fit(a)[k].toString(36)).join('');
// Lê o texto. Devolve null se ele não descreve um avatar que existe.
export function read(code) {
  if (typeof code !== 'string' || code.length !== KEYS.length || !/^[0-9a-z]+$/.test(code)) return null;
  const a = {};
  for (const [i, k] of KEYS.entries()) { a[k] = parseInt(code[i], 36); if (a[k] >= CHOICES[k].length) return null; }
  return fit(a);
}
// O texto já conferido, ou null.
export const clean = code => { const a = read(code); return a && write(a); };
export function random(rng = Math.random) {
  const a = {}, some = (k, odds) => { if (rng() > odds) a[k] = 0; };
  for (const k of KEYS) a[k] = Math.floor(rng() * CHOICES[k].length);
  // Adornos em todo mundo cansam: cada um aparece de vez em quando.
  some('beard', .7); some('glass', .35); some('ear', .4); some('paint', .3);
  return fit(a);
}

const look = (sex, skin, hair, tint, beard = 0, eyes = 0, glass = 0, ear = 0, paint = 0) => write({ sex, skin, hair, tint, beard, eyes, glass, ear, paint });
// Quem não mandou avatar e os magos do tutorial: um rosto para cada casa da lista e alguns aprendizes.
export const HOUSE_LOOK = { brasa: look(0, 2, 2, 3, 3), mare: look(1, 4, 4, 7, 0, 1), raiz: look(0, 1, 9, 6, 4), vento: look(1, 5, 8, 7, 0, 0, 0, 1), quartzo: look(1, 3, 3, 8, 0, 0), eclipse: look(0, 0, 1, 0, 2, 1) };
export const PLAIN = [look(0, 1, 1, 2), look(1, 4, 7, 1, 0, 0, 0, 1), look(0, 5, 9, 0), look(1, 2, 4, 3, 0, 1, 0, 0, 4), look(0, 6, 6, 0, 1), look(1, 0, 10, 5)];
export const plain = id => PLAIN[Math.abs(Math.trunc(id) || 0) % PLAIN.length];
// Cada autômato tem o seu jeito, sempre o mesmo.
export const BOTS = { 'Turíbio': look(0, 1, 0, 6, 4, 0, 3), 'Nêmora': look(1, 6, 6, 9, 0, 1, 0, 2), 'Basílio': look(0, 4, 2, 2, 1, 0, 1), 'Quitéria': look(1, 2, 3, 0, 0, 2, 2), 'Ofélio': look(0, 7, 9, 0, 5, 0, 0, 1), 'Zuleide': look(1, 3, 5, 3, 0, 3, 0, 1, 4) };
