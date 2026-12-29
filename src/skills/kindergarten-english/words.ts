/*
 * The words this skill teaches, and what is true about each: how it is
 * spelled, what it rhymes with, how it starts and ends. Every one has a picture.
 */

/** Words whose picture has another name. */
const PICTURE: Record<string, string> = {
  tree: 'tree-middle',
  snake: 'snake-middle',
  pencil: 'pencil-middle',
  carrot: 'carrot-middle',
  ladder: 'ladder-middle',
  door: 'door-middle',
  ten: 'number-10',
  six: 'number-6',
  three: 'number-3',
  bin: 'bin-blue',
  brush: 'toothbrush',
  tent: 'home-tent',
  plant: 'seedling',
  hut: 'home-stilts',
  plane: 'jet',
  bell: 'kit-bell',
  hand: 'kit-hand',
};
export const pictureOf = (word: string) => PICTURE[word] ?? word;

/** Words of three letters a child can sound out, by the vowel in the middle. */
export const SHORT: Record<string, string[]> = {
  a: ['cat', 'hat', 'van', 'fan', 'pan', 'can', 'bag', 'bat', 'cap', 'map', 'ham'],
  e: ['hen', 'net', 'bed', 'web', 'pen', 'jet', 'ten'],
  i: ['pig', 'zip', 'pin', 'bib', 'six', 'bin'],
  o: ['dog', 'fox', 'log', 'box', 'pot', 'mop', 'top'],
  u: ['sun', 'bus', 'cup', 'nut', 'bug', 'rug', 'hut'],
};
export const CVC = Object.values(SHORT).flat();

export const RHYMES = [
  ['cat', 'hat', 'bat'],
  ['dog', 'frog', 'log'],
  ['star', 'car', 'jar'],
  ['bee', 'tree', 'key'],
  ['sock', 'rock', 'lock', 'clock'],
  ['moon', 'spoon'],
  ['goat', 'boat'],
  ['pan', 'fan', 'van', 'can'],
  ['cake', 'snake'],
  ['bell', 'shell'],
  ['map', 'cap'],
  ['hen', 'pen', 'ten'],
  ['jet', 'net'],
  ['mop', 'top'],
  ['bug', 'rug'],
  ['bone', 'phone'],
  ['pin', 'bin'],
];

/** Pictures by the sound they start with. No blends: only one sound at the front. */
export const STARTS: Record<string, string[]> = {
  b: ['ball', 'bus', 'bed', 'boat', 'bag', 'bone'],
  c: ['cat', 'car', 'cup', 'cake', 'cap'],
  d: ['dog', 'duck', 'doll'],
  f: ['fish', 'fox', 'fan'],
  g: ['goat', 'gift', 'gate'],
  h: ['hat', 'hen', 'ham'],
  j: ['jet', 'jar'],
  k: ['key', 'kite'],
  l: ['lamp', 'lion', 'log', 'leaf'],
  m: ['moon', 'milk', 'map', 'mop'],
  n: ['nest', 'net', 'nut'],
  p: ['pig', 'pan', 'pen', 'pot'],
  r: ['rabbit', 'ring', 'rock', 'rug'],
  s: ['sun', 'sock', 'soap'],
  t: ['table', 'top', 'tent'],
  v: ['van'],
  w: ['web', 'water'],
  z: ['zip'],
  sh: ['ship', 'sheep', 'shoe', 'shell'],
  ch: ['chair', 'chick', 'cheese'],
};
/** Two letters, one sound: never both in a question. */
export const sameSound = (a: string, b: string) => a === b || (a + b).match(/^(ck|kc)$/) !== null;

export const ENDS: Record<string, string[]> = {
  t: ['cat', 'net', 'nut', 'goat', 'jet'],
  g: ['pig', 'dog', 'bug', 'bag', 'rug'],
  n: ['sun', 'van', 'hen', 'pin', 'moon'],
  p: ['cup', 'soap', 'map', 'mop', 'ship'],
  k: ['duck', 'sock', 'rock', 'lock', 'cake'],
  sh: ['fish', 'brush'],
};

/** The word each letter is known by, so "b" can be said as "B, as in ball". */
export const KEY_WORD: Record<string, string> = {
  a: 'apple',
  b: 'ball',
  c: 'cat',
  d: 'dog',
  e: 'egg',
  f: 'fish',
  g: 'goat',
  h: 'hat',
  i: 'igloo',
  j: 'jar',
  k: 'key',
  l: 'lion',
  m: 'moon',
  n: 'nest',
  o: 'octopus',
  p: 'pig',
  q: 'queen',
  r: 'ring',
  s: 'sun',
  t: 'table',
  u: 'umbrella',
  v: 'van',
  w: 'web',
  x: 'box',
  y: 'yo-yo',
  z: 'zip',
};
export const ALPHABET = Object.keys(KEY_WORD);
