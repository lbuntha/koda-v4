/**
 * What Science Explorers asks, unit by unit: small tables, and the rule that turns
 * a table into a question. The pictures and live tests are in `Tests.tsx`, the words
 * in `locales`. A card is a `word.*` line; `art` names its picture when that differs.
 */
export const units = {
  materials: ['clues', 'made', 'rough', 'balance', 'soak', 'build'],
  matter: ['solid', 'pour', 'thermo', 'melt', 'freeze', 'change'],
  light: ['source', 'dark', 'through', 'beam', 'shadowSize', 'shadowSide'],
  sound: ['shakes', 'ring', 'rice', 'copy', 'send', 'signal'],
  plants: ['alive', 'roots', 'jobs', 'grow', 'cycle', 'adult'],
  animals: ['sense', 'body', 'parent', 'family', 'care', 'acycle'],
  homes: ['needs', 'habitat', 'wetdryPlants', 'chain', 'whodid', 'lose'],
  earth: ['rocks', 'places', 'drain', 'make', 'less', 'bins'],
  weather: ['look', 'falls', 'record', 'week', 'wet', 'news'],
  sky: ['daynight', 'moon', 'sunpath', 'findsun', 'nextsky', 'longer'],
  design: ['goal', 'track', 'ramp', 'cooler', 'drop', 'retest'],
} as const;
export type Topic = (typeof units)[keyof typeof units][number];
export const topics = Object.values(units).flat() as Topic[];

/** Guess, run the test, then guess again with a new one. */
export const tests: ReadonlySet<string> = new Set<Topic>([
  ...(['balance', 'soak', 'pour', 'melt', 'freeze', 'dark', 'through', 'shadowSize', 'shadowSide'] as const),
  ...(['ring', 'rice', 'grow', 'drain', 'ramp', 'cooler', 'drop'] as const),
]);
export interface Sheet {
  /** After `ask.<topic>` and `result.<topic>` in the wording. */
  ask?: string;
  end?: string;
  /** `tray` any order, `order` one order, `repeat` the same card twice is fine, `cell` a square. */
  kind?: 'tray' | 'order' | 'repeat' | 'cell';
  /** What the live picture needs. */
  values?: number[];
  art?: string[];
  /** The card at the start of each row, said with the question. */
  heads?: string[];
  /** Cards to choose from: one list, or one for each row. */
  cards?: string[][];
  choices?: string[];
  target: number[];
  /** Other answers that are right too. */
  accept?: number[][];
}

/** Two different items of a list for each seed, far apart first, never the same two twice in a row. */
function two(size: number, seed: number): [number, number] {
  const a = seed % size;
  const step = 1 + (Math.floor(seed / size) % (size - 1));
  return [a, (a + step) % size];
}
/** `right` among the others, at a place that moves with the seed. */
function mixed(right: string, others: readonly string[], seed: number): [string[], number] {
  const at = seed % (others.length + 1);
  const cards = [...others];
  cards.splice(at, 0, right);
  return [cards, at];
}
/** Every row picks one of the same few choices. */
function sorted(pool: readonly (readonly [string, number])[], choices: string[], seed: number): Sheet {
  const rows = two(pool.length, seed).map((i) => pool[i]);
  return {
    heads: rows.map(([head]) => head),
    choices,
    target: rows.map(([, c]) => c),
  };
}
/** Every row has its own cards: `[head, right, ...wrong]`. */
function matched(pool: readonly (readonly string[])[], seed: number): Sheet {
  const rows = two(pool.length, seed).map((i, row) => {
    const [head, right, ...wrong] = pool[i];
    return { head, choice: mixed(right, wrong, seed + row * 2 + i) };
  });
  return {
    heads: rows.map((r) => r.head),
    cards: rows.map((r) => r.choice[0]),
    target: rows.map((r) => r.choice[1]),
  };
}
const sides = ['left', 'right', 'same'];
/** Two things side by side. `asks` are the names for more and for less. */
function compared([a, b]: number[], asks: [string, string], seed: number, choices = ['top', 'bottom', 'same']): Sheet {
  // The right side moves with the seed, and the question follows from it.
  const more = b > a === [false, true, true, false][seed % 4];
  return {
    ask: asks[Number(!more)],
    end: a === b ? 'Same' : '',
    values: [a, b],
    choices,
    target: [a === b ? 2 : Number(more ? b > a : b < a)],
  };
}
/** Three cards of a chain to put in order, mixed. */
function ordered(chain: readonly string[], seed: number): Sheet {
  const mix = [
    [2, 0, 1],
    [1, 2, 0],
    [1, 0, 2],
    [2, 1, 0],
    [0, 2, 1],
  ][seed % 5];
  return {
    kind: 'order',
    cards: [mix.map((i) => chain[i])],
    target: chain.map((_, i) => mix.indexOf(i)),
  };
}
const cycles = (rings: readonly (readonly string[])[], seed: number): Sheet => {
  const ring = rings[seed % rings.length];
  const from = Math.floor(seed / rings.length) % ring.length;
  const next = [1, 2, 3].map((i) => ring[(from + i) % ring.length]);
  return { ...ordered(next, seed), heads: [ring[from]] };
};
const pairs = (a: number[], b: number[]) => a.map((v, i) => [v, b[i]]);

/* ---------- tables ---------- */

/** Two clues, two things that fit both, then one that misses each clue. */
const clues = [
  ['soft', 'wear', 'sock', 'dress', 'sponge', 'iron-ring'],
  ['hard', 'round', 'iron-ball', 'plate-metal', 'plank', 'balloon'],
  ['hard', 'holds', 'jar', 'bowl', 'rock', 'bag'],
  ['clear', 'hard', 'glass', 'jar', 'sheet', 'rock'],
  ['metal', 'long', 'spoon', 'iron-nail', 'iron-ball', 'stick'],
  ['smooth', 'hard', 'cup-glass', 'plate-metal', 'balloon', 'log'],
  ['rough', 'hard', 'rock', 'log', 'rug', 'spoon'],
  ['metal', 'round', 'iron-ring', 'iron-ball', 'iron-nail', 'orange'],
  ['metal', 'holds', 'cup-metal', 'can', 'iron-nail', 'cup-glass'],
  ['soft', 'wear', 'bib', 'sock', 'cloth', 'iron-ring'],
  ['clear', 'holds', 'cup-glass', 'jar', 'ball-glass', 'bucket'],
  ['wooden', 'long', 'stick', 'plank', 'plate-wood', 'iron-nail'],
  ['smooth', 'round', 'ball-glass', 'balloon', 'spoon', 'wool'],
];
const shapes = ['cup', 'plate', 'ball'];
const stuff = ['wood', 'metal', 'glass'];
/** How big the bumps are. */
const bumps: [string, number][] = [
  ['glass', 0],
  ['log', 4],
  ['paper', 1],
  ['rug', 3],
  ['plate-metal', 0],
  ['cloth', 2],
  ['rock', 4],
  ['plank', 2],
];
const weights: [string, number][] = [
  ['balloon', 1],
  ['rock', 9],
  ['book', 6],
  ['leaf', 1],
  ['iron-ball', 10],
  ['apple', 4],
  ['paper', 1],
  ['mango', 5],
];
/** Drops out of ten that each one soaks up. */
const thirst: [string, number][] = [
  ['sponge', 9],
  ['glass', 0],
  ['cloth', 6],
  ['plank', 1],
  ['paper-towel', 8],
  ['sheet', 0],
  ['paper', 3],
];
const against = (pool: [string, number][], asks: [string, string], seed: number, choices?: string[]): Sheet => {
  const [a, b] = seed % 7 === 6 ? [seed % pool.length, seed % pool.length] : two(pool.length, seed);
  return {
    ...compared([pool[a][1], pool[b][1]], asks, seed, choices),
    art: [pool[a][0], pool[b][0]],
  };
};
const jobs = {
  mop: [
    ['job-soak', 'cloth', 'glass', 'iron-ball'],
    ['job-handle', 'stick', 'sock', 'rope'],
  ],
  window: [
    ['job-see', 'glass', 'plank', 'paper'],
    ['job-frame', 'plank', 'cloth', 'rope'],
  ],
  raincoat: [
    ['job-dry', 'sheet', 'paper', 'paper-towel'],
    ['job-tie', 'rope', 'rock', 'plank'],
  ],
  boat: [
    ['job-float', 'plank', 'rock', 'iron-ball'],
    ['job-wind', 'cloth', 'rock', 'net'],
  ],
  kite: [
    ['job-light', 'paper', 'plank', 'rock'],
    ['job-string', 'rope', 'stick', 'glass'],
  ],
  bag: [
    ['job-bend', 'cloth', 'glass', 'rock'],
    ['job-strap', 'rope', 'iron-nail', 'plate-metal'],
  ],
} as const;
const states: [string, number][] = [
  ['rock', 0],
  ['water', 1],
  ['bolt', 0],
  ['juice', 1],
  ['plank', 0],
  ['milk', 1],
  ['ice', 0],
  ['puddle', 1],
  ['shell', 0],
];
const widths = pairs([1, 3, 2, 3, 1, 2, 2, 1, 3, 2, 3, 1, 2], [3, 1, 3, 2, 2, 1, 2, 3, 1, 3, 3, 2, 1]);
const heats = pairs(
  [10, 35, 20, 40, 15, 30, 25, 45, 5, 30, 20, 40, 10],
  [30, 20, 40, 15, 25, 5, 25, 30, 20, 45, 10, 40, 35],
);
const nights = pairs(
  [-10, 15, -5, 25, 10, -15, 5, -10, 20, -5, 30, -20, 15],
  [20, -5, 10, -15, 30, 5, -10, 25, -20, 15, -5, -10, 5],
);
const melting = [
  ['ice', 'ice-half', 'puddle'],
  ['chocolate', 'chocolate-half', 'chocolate-melted'],
  ['wax', 'wax-half', 'wax-melted'],
];
const shining = ['sun', 'candle', 'torch', 'firefly', 'fire', 'star', 'lamp-on'];
const dull = ['moon', 'mirror', 'spoon', 'glass', 'iron-ring', 'balloon', 'plate-metal', 'puddle'];
const lamps = pairs([0, 2, 1, 0, 2, 1, 2, 0, 1, 2, 0, 1, 2], [2, 1, 0, 1, 0, 2, 2, 2, 1, 0, 0, 2, 1]);
const see: [string, number][] = [
  ['glass', 0],
  ['plank', 2],
  ['paper', 1],
  ['ball-glass', 0],
  ['book', 2],
  ['balloon', 1],
  ['rock', 2],
  ['leaf', 1],
];
/** Straight paths of light over a three by three board, one way and back. */
const beams = [
  [3, 4, 5],
  [1, 4, 7],
  [0, 4, 8],
  [0, 1, 2],
  [2, 5, 8],
  [2, 4, 6],
  [6, 7, 8],
  [0, 3, 6],
];
const moves = [
  ['lamp-near', 0],
  ['toy-wall', 1],
  ['paint', 2],
  ['lamp-far', 1],
  ['toy-lamp', 0],
] as const;
const instruments: [string, string, string, string][] = [
  ['drum', 'drum-skin', 'drum-side', 'floor'],
  ['guitar', 'strings', 'guitar-neck', 'floor'],
  ['bell', 'bell-metal', 'bell-ring', 'air'],
  ['chime', 'chime-metal', 'red-string', 'floor'],
  ['xylophone', 'bars', 'wood-frame', 'floor'],
  ['band-box', 'bands', 'box-side', 'table-top'],
  ['gong', 'gong-metal', 'wood-frame', 'floor'],
];
const sounds: [string, number][] = [
  ['drum-hit', 0],
  ['bell-held', 1],
  ['guitar-pluck', 0],
  ['gong-still', 1],
  ['chime-hit', 0],
  ['drum-held', 1],
  ['bell-hit', 0],
  ['guitar-held', 1],
  ['gong-hit', 0],
];
const hits = pairs([3, 1, 2, 1, 3, 2, 2, 1, 3, 2, 1, 3, 2], [1, 2, 3, 3, 2, 1, 2, 3, 1, 3, 1, 2, 1]);
/** 0 short, 1 long. */
const beats = [
  [0, 0, 1],
  [1, 0, 1],
  [0, 1, 1, 0],
  [1, 1, 0],
  [0, 1, 0, 0],
  [1, 0, 0, 1],
  [0, 0, 1, 0],
  [1, 1, 0, 1],
  [0, 1, 0, 1],
  [1, 0, 0, 0],
  [0, 0, 0, 1],
  [1, 0, 1, 1],
  [0, 1, 1, 1],
];
export const codes: Record<string, number[]> = {
  'msg-come': [0, 0, 1],
  'msg-stop': [1, 1],
  'msg-help': [0, 1, 0],
  'msg-play': [1, 0, 0],
  'msg-home': [0, 1, 1],
};
const reach: [string, number][] = [
  ['far-field', 0],
  ['next-room', 1],
  ['loud-market', 0],
  ['asleep', 1],
  ['far-boat', 0],
  ['behind-wall', 1],
  ['headphones', 0],
  ['back-turned', 1],
];
const living: [string, number][] = [
  ['grew-leaf', 0],
  ['wind-moved', 1],
  ['had-kittens', 0],
  ['rolled-down', 1],
  ['ate-grass', 0],
  ['got-paint', 1],
  ['drank-up', 0],
  ['string-moved', 1],
  ['hatched', 0],
];
/** Root lengths, then how deep the water is. */
const depths = [
  [4, 1, 3],
  [1, 3, 2],
  [2, 5, 4],
  [5, 3, 4],
  [2, 4, 3],
  [4, 2, 4],
  [1, 5, 5],
  [3, 1, 2],
  [5, 2, 3],
  [3, 4, 4],
  [2, 3, 3],
  [5, 4, 5],
  [1, 2, 2],
];
const partJobs: [string, string][] = [
  ['drinks', 'roots'],
  ['makes-food', 'leaf'],
  ['holds-up', 'stem'],
  ['makes-seeds', 'flower'],
  ['grips', 'roots'],
  ['catches-sun', 'leaf'],
  ['carries', 'stem'],
  ['calls-bees', 'flower'],
];
const suns = pairs([3, 0, 1, 2, 3, 1, 2, 0, 3, 1, 0, 2, 3], [0, 2, 3, 0, 1, 2, 2, 3, 2, 0, 1, 3, 3]);
const plantRings = [
  ['seed', 'seedling', 'plant-young', 'plant-flower', 'plant-fruit'],
  ['mango-seed', 'seedling', 'tree-small', 'tree-flower', 'tree-mango'],
];
const grown = [
  ['palm-young', 'palm', 'cactus', 'banana-plant'],
  ['cactus-young', 'cactus', 'tree-mango', 'plant-flower'],
  ['banana-young', 'banana-plant', 'palm', 'plant-flower'],
  ['plant-young', 'plant-flower', 'cactus', 'palm'],
  ['tree-small', 'tree-big', 'banana-plant', 'cactus'],
];
const senses = [
  ['dark-bus', 'ear', 'eyes', 'tongue'],
  ['red-green', 'eyes', 'ear', 'hand'],
  ['soup-salty', 'tongue', 'ear', 'eyes'],
  ['smoke', 'nose', 'hand', 'tongue'],
  ['cloth-soft', 'hand', 'nose', 'ear'],
  ['far-kite', 'eyes', 'hand', 'nose'],
  ['phone-rings', 'ear', 'nose', 'hand'],
  ['old-milk', 'nose', 'ear', 'hand'],
  ['water-warm', 'hand', 'ear', 'eyes'],
];
const bodies = [
  ['swim', 'fins', 'wings', 'trunk'],
  ['fly', 'wings', 'shell-back', 'fins'],
  ['hide-inside', 'shell-back', 'wings', 'long-legs'],
  ['pick-up', 'trunk', 'fins', 'shell-back'],
  ['jump-far', 'long-legs', 'fins', 'trunk'],
  ['pinch', 'claws', 'wings', 'fins'],
  ['paddle', 'webbed', 'claws', 'trunk'],
];
const parents = [
  ['puppy', 'dog', 'cat', 'fox'],
  ['tadpole', 'frog', 'fish', 'duck'],
  ['chick', 'hen', 'duck', 'bird'],
  ['kitten', 'cat', 'rabbit', 'dog'],
  ['lamb', 'sheep', 'goat', 'cow'],
  ['duckling', 'duck', 'hen', 'penguin'],
  ['piglet', 'pig-grown', 'cow', 'dog'],
  ['cub', 'lion', 'monkey', 'dog'],
];
/** Parent, young, and what differs: 0 colour, 1 spots, 2 ears. */
const kin = [
  ['dog-plain', 'dog-red', 0],
  ['cat-plain', 'cat-spots', 1],
  ['dog-plain', 'dog-ears', 2],
  ['cat-plain', 'cat-orange', 0],
  ['dog-plain', 'dog-spots', 1],
  ['cat-plain', 'cat-ears', 2],
] as const;
const care = [
  ['chick-cold', 'keep-warm', 'bring-food', 'teach-swim'],
  ['bird-hungry', 'bring-food', 'lick-clean', 'keep-warm'],
  ['fox-near', 'guard', 'bring-food', 'lick-clean'],
  ['kitten-dirty', 'lick-clean', 'guard', 'teach-swim'],
  ['lamb-lost', 'call-back', 'lick-clean', 'bring-food'],
  ['duckling-new', 'teach-swim', 'keep-warm', 'lick-clean'],
];
const animalRings = [
  ['frog-eggs', 'tadpole', 'froglet', 'frog'],
  ['leaf-egg', 'caterpillar', 'chrysalis', 'butterfly'],
  ['egg', 'egg-cracked', 'chick', 'hen'],
];
const wants: [string, number][] = [
  ['need-water', 2],
  ['need-soil', 0],
  ['need-food', 1],
  ['need-air', 2],
  ['need-sun', 0],
  ['need-home', 1],
  ['need-room', 2],
];
const homes = [
  ['frog', 'pond', 'desert', 'snowfield'],
  ['camel', 'desert', 'sea', 'pond'],
  ['penguin', 'snowfield', 'forest', 'desert'],
  ['crab', 'sea', 'forest', 'desert'],
  ['monkey', 'forest', 'sea', 'snowfield'],
  ['duck', 'pond', 'snowfield', 'desert'],
  ['octopus', 'sea', 'pond', 'forest'],
  ['elephant', 'forest', 'snowfield', 'sea'],
];
const wetDry: [string, number][] = [
  ['leaf-floats', 0],
  ['fat-stem', 1],
  ['bends-stem', 0],
  ['spines', 1],
  ['under-water-roots', 0],
  ['wide-roots', 1],
];
const chains = [
  ['grass', 'rabbit', 'fox'],
  ['leaf', 'caterpillar', 'bird'],
  ['flower-big', 'butterfly', 'spider'],
  ['grass', 'goat', 'lion'],
  ['bug', 'frog', 'snake-middle'],
  ['wheat', 'hen', 'fox'],
  ['leaf', 'ant', 'spider'],
  ['lily-pad', 'tadpole', 'fish'],
  ['carrot-big', 'rabbit', 'lion'],
  ['caterpillar', 'bird', 'cat'],
  ['grass', 'cow', 'lion'],
];
const makers = [
  ['nest', 'bird', 'fish', 'goat'],
  ['web', 'spider', 'bee', 'frog'],
  ['hive', 'bee', 'spider', 'rabbit'],
  ['anthill', 'ant', 'bird', 'cow'],
  ['burrow', 'rabbit', 'fish', 'bee'],
  ['leaf-holes', 'caterpillar', 'fish', 'spider'],
  ['soft-soil', 'worm', 'bird', 'butterfly'],
  ['broken-tree', 'elephant', 'ant', 'frog'],
];
const losses = [
  ['tree-cut', 'monkey', 'fish', 'crab'],
  ['pond-dry', 'fish', 'goat', 'spider'],
  ['ice-melts', 'penguin', 'monkey', 'cow'],
  ['flowers-gone', 'bee', 'fish', 'crab'],
  ['grass-gone', 'cow', 'fish', 'spider'],
  ['burrow-wet', 'rabbit', 'fish', 'bird'],
  ['reef-gone', 'octopus', 'camel', 'hen'],
];
const rocks = {
  stripes: ['rock-red-stripes', 'rock-grey-stripes'],
  spots: ['rock-pink-spots', 'rock-grey-spots'],
  crystals: ['rock-purple-crystal', 'rock-clear-crystal'],
  smooth: ['rock-smooth-black', 'rock-smooth-white'],
};
const waters: [string, number][] = [
  ['moves-along', 0],
  ['land-around', 1],
  ['very-salty', 2],
  ['from-mountain', 0],
  ['big-waves', 2],
  ['stays-still', 1],
  ['meets-sea', 0],
  ['ships-far', 2],
];
/** How fast water runs through: `[picture, speed]`. */
const ground: [string, number][] = [
  ['rock', 4],
  ['clay', 1],
  ['sand', 3],
  ['soil', 2],
];
const made = [
  ['tree-big', 'log', 'table'],
  ['sheep', 'wool', 'sock'],
  ['cow', 'milk', 'cheese'],
  ['wheat', 'flour', 'bread'],
  ['tree-big', 'log', 'paper'],
  ['hen', 'egg', 'cake'],
  ['sand', 'glass', 'jar'],
  ['sheep', 'wool', 'rug'],
  ['wheat', 'flour', 'cake'],
  ['tree-big', 'log', 'boat'],
  ['cow', 'milk', 'ice-cream'],
];
const thrift = [
  ['do-shop', 'own-bag', 'new-bag'],
  ['do-brush', 'tap-shut', 'tap-open'],
  ['do-drink', 'fill-again', 'new-bottle'],
  ['do-draw', 'both-sides', 'one-side'],
  ['do-leave', 'lamp-off', 'lamp-stay'],
  ['do-eat', 'small-take', 'big-take'],
  ['do-shirt', 'give-shirt', 'throw-shirt'],
];
/** 0 use again, 1 recycle, 2 compost. */
const old: [string, number][] = [
  ['good-jar', 0],
  ['can-flat', 1],
  ['peel', 2],
  ['good-dress', 0],
  ['paper-torn', 1],
  ['apple-core', 2],
  ['good-toy', 0],
  ['bottle-flat', 1],
];
export const sky = ['sun', 'cloud', 'rain', 'snow'];
const falling = [
  ['falls-drops', 'rain', 'snow', 'hail'],
  ['falls-flakes', 'snow', 'rain', 'hail'],
  ['falls-balls', 'hail', 'snow', 'rain'],
  ['falls-puddles', 'rain', 'hail', 'snow'],
  ['falls-white', 'snow', 'hail', 'rain'],
  ['falls-knocks', 'hail', 'rain', 'snow'],
];
/** One digit a day: 0 sun, 1 cloud, 2 rain. */
const weeks = [
  '20120',
  '00210',
  '12202',
  '01001',
  '22120',
  '10021',
  '02202',
  '11012',
  '20001',
  '02112',
  '10200',
  '22012',
  '01220',
].map((w) => [...w].map(Number));
const dates = [
  [6, 18, 7, 17],
  [7, 17, 5, 19],
  [6, 18, 5, 18],
  [5, 19, 7, 18],
  [7, 16, 6, 18],
  [6, 19, 7, 17],
  [6, 18, 6, 18],
  [5, 18, 7, 18],
  [7, 18, 6, 19],
  [6, 17, 5, 19],
  [5, 20, 6, 17],
  [7, 17, 7, 17],
  [6, 18, 7, 16],
];
const safe: Record<string, string[]> = {
  storm: ['stay-in', 'fly-kite', 'go-swim'],
  hot: ['shade-drink', 'thick-coat', 'run-sun'],
  flood: ['high-ground', 'walk-water', 'go-swim'],
  cold: ['warm-clothes', 'small-shirt', 'play-rain'],
};
/** Things that stand in the sun. */
const casters = ['tree-big', 'home-stilts', 'palm', 'rabbit'];
const seenSky: [string, number][] = [
  ['sun', 0],
  ['star', 1],
  ['moon', 2],
  ['blue-sky', 0],
  ['dark-sky', 1],
  ['cloud', 2],
];
const sunsUp = [
  [0, 2, 4],
  [0, 1, 3],
  [1, 2, 4],
  [0, 3, 4],
  [1, 3, 4],
  [0, 1, 4],
  [0, 2, 3],
  [1, 2, 3],
  [2, 3, 4],
  [0, 1, 2],
];
const patterns = [
  ['sky-noon', 'sky-night'],
  ['sky-morning', 'sky-noon', 'sky-night'],
  ['sky-morning', 'sky-noon', 'sky-evening', 'sky-night'],
];
/** Most blocks allowed, then blocks used and passed for each design. */
const designs = [
  [3, 3, 1, 5, 1, 2, 0],
  [4, 6, 1, 4, 1, 3, 0],
  [3, 2, 0, 4, 1, 3, 1],
  [5, 5, 1, 4, 0, 6, 1],
  [2, 3, 1, 1, 0, 2, 1],
  [4, 3, 0, 3, 1, 5, 1],
  [3, 5, 1, 2, 0, 2, 1],
  [5, 4, 1, 3, 0, 6, 1],
  [2, 1, 0, 2, 1, 4, 1],
  [4, 4, 0, 6, 1, 4, 1],
  [3, 1, 1, 4, 1, 3, 0],
  [5, 6, 1, 5, 1, 4, 0],
  [2, 4, 1, 2, 0, 1, 1],
];
/** A track of five squares; the second and fourth are missing. */
const tracks = [
  [3, 4, 5, 8, 7],
  [0, 1, 4, 7, 8],
  [6, 3, 0, 1, 2],
  [2, 5, 4, 3, 0],
  [0, 3, 6, 7, 8],
  [1, 0, 3, 6, 7],
  [8, 5, 4, 1, 0],
  [2, 1, 4, 5, 8],
  [7, 4, 3, 0, 1],
  [6, 7, 4, 5, 2],
  [3, 0, 1, 4, 5],
  [8, 7, 6, 3, 4],
  [5, 2, 1, 0, 3],
];
/** The piece that joins two sides: `h` across, `v` up and down, or a corner. */
export function piece(route: readonly number[], i: number) {
  const side = (d: number) => (d === 1 ? 'e' : d === -1 ? 'w' : d === 3 ? 's' : 'n');
  const ends = [side(route[i - 1] - route[i]), side(route[i + 1] - route[i])].sort().join('');
  return { ew: 'h', ns: 'v', en: 'ne', nw: 'nw', es: 'se', sw: 'sw' }[ends]!;
}
const slopes = pairs([3, 1, 2, 4, 1, 3, 2, 4, 1, 3, 4, 2, 1], [1, 4, 3, 2, 2, 4, 2, 1, 3, 2, 3, 4, 1]);
const covers = pairs([3, 0, 1, 2, 3, 1, 2, 0, 3, 1, 0, 2, 3], [0, 2, 3, 0, 1, 2, 2, 3, 2, 0, 1, 3, 3]);
const layers = pairs([4, 0, 2, 1, 3, 0, 2, 3, 1, 4, 0, 3, 2], [1, 3, 4, 3, 0, 2, 2, 1, 2, 3, 4, 3, 0]);
export const toys = ['egg', 'apple', 'cup-glass'];

/** The seeds of a topic that ask different questions. The first, 0, is Koda's own. */
export function seedsOf(topic: Topic): number[] {
  const seen = new Set<string>();
  const size = { chain: chains.length, make: made.length, sunpath: sunsUp.length }[topic as 'chain'] ?? 13;
  return Array.from({ length: size }, (_, seed) => seed).filter((seed) => {
    const q = explore(topic, seed);
    const key = JSON.stringify([q.ask, q.values, q.art, q.heads, q.choices, q.cards?.map((c) => [...c].sort())]);
    return !seen.has(key) && !!seen.add(key);
  });
}

export function explore(topic: Topic, seed: number): Sheet {
  const lane = (table: number[][], asks: [string, string], choices?: string[]) =>
    compared(table[seed % table.length], asks, seed, choices);
  switch (topic) {
    case 'clues': {
      const [a, b, ...cards] = clues[seed];
      const mix = [0, 1, 2, 3].map((i) => cards[(i * 3 + seed) % 4]);
      return {
        kind: 'tray',
        heads: ['clue-' + a, 'clue-' + b],
        cards: [mix],
        target: [mix.indexOf(cards[0]), mix.indexOf(cards[1])],
      };
    }
    case 'made': {
      const shape = shapes[seed % 3];
      const [a, b] = two(3, Math.floor(seed / 3) + (seed % 3));
      return {
        heads: [a, b].map((m) => (shape === 'ball' && m === 1 ? 'iron-ball' : shape + '-' + stuff[m])),
        choices: stuff,
        target: [a, b],
      };
    }
    case 'rough':
      return against(bumps, ['rougher', 'smoother'], seed);
    case 'balance':
      return against(weights, ['heavier', 'lighter'], seed, sides);
    case 'soak':
      return against(thirst, ['more', 'left'], seed, sides);
    case 'build': {
      const names = Object.keys(jobs) as (keyof typeof jobs)[];
      const name = names[seed % names.length];
      const rows = jobs[name].map(([, right, ...wrong], i) => mixed(right, wrong, seed + Math.floor(seed / 6) + i * 2));
      return {
        ask: name,
        art: [name],
        heads: jobs[name].map(([job]) => job),
        cards: rows.map((r) => r[0]),
        target: rows.map((r) => r[1]),
      };
    }
    case 'solid':
      return sorted(states, ['solid', 'liquid'], seed);
    case 'pour': {
      // A narrow glass stands higher, so the widths are compared the other way round.
      const [a, b] = widths[seed];
      return {
        ...compared([-a, -b], ['higher', 'lower'], seed, sides),
        values: [a, b],
      };
    }
    case 'thermo':
      return lane(heats, ['hotter', 'colder']);
    case 'melt':
      return lane(heats, ['first', 'last'], sides);
    case 'freeze':
      return {
        values: nights[seed],
        choices: ['freezes', 'stays-water'],
        target: nights[seed].map((t) => Number(t > 0)),
      };
    case 'change': {
      const chain = melting[seed % 3];
      const cool = seed % 2 === 1;
      return {
        ...ordered(cool ? [...chain].reverse() : chain, seed),
        ask: cool ? 'cool' : 'warm',
      };
    }
    case 'source': {
      const right = two(shining.length, seed).map((i) => shining[i]);
      const wrong = two(dull.length, seed + 3).map((i) => dull[i]);
      const all = [...right, ...wrong];
      const mix = [0, 1, 2, 3].map((i) => all[(i * 3 + seed) % 4]);
      return {
        kind: 'tray',
        cards: [mix],
        target: right.map((c) => mix.indexOf(c)),
      };
    }
    case 'dark':
      return {
        values: lamps[seed],
        choices: ['see-none', 'see-bit', 'see-clear'],
        target: lamps[seed],
      };
    case 'through':
      return sorted(see, ['light-all', 'light-some', 'light-none'], seed);
    case 'beam': {
      const line = beams[seed % 8];
      return {
        kind: 'cell',
        values: seed % 16 < 8 ? line : [...line].reverse(),
        target: [line[1]],
        accept: line.map((c) => [c]),
      };
    }
    case 'shadowSize': {
      const [move, result] = moves[seed % 5];
      return {
        heads: [move],
        end: result === 2 ? 'Same' : '',
        values: [seed % 5],
        art: [['duck', 'fox', 'apple'][Math.floor(seed / 5) % 3]],
        choices: ['bigger', 'smaller', 'same-size'],
        target: [result],
      };
    }
    case 'shadowSide': {
      // 0 low in the east (left), 1 high east, 2 high west, 3 low in the west.
      const sun = [0, 2, 3, 1][seed % 4];
      const low = sun === 0 || sun === 3;
      return {
        end: low ? '' : 'Short',
        values: [sun],
        art: [casters[Math.floor(seed / 4) % 4]],
        heads: ['which-side', 'how-long'],
        cards: [
          ['side-left', 'side-right'],
          ['long', 'short'],
        ],
        target: [sun < 2 ? 1 : 0, low ? 0 : 1],
      };
    }
    case 'shakes':
      return matched(instruments, seed);
    case 'ring':
      return sorted(sounds, ['sound', 'quiet'], seed);
    case 'rice':
      return lane(hits, ['higher', 'lower'], sides);
    case 'copy':
      return {
        kind: 'repeat',
        values: beats[seed],
        cards: [['flash-short', 'flash-long']],
        target: beats[seed],
      };
    case 'send': {
      const names = Object.keys(codes);
      const name = names[seed % 5];
      const [a, b] = two(4, seed + Math.floor(seed / 5)).map((i) => names.filter((n) => n !== name)[i]);
      const book = [
        [name, a, b],
        [a, name, b],
        [a, b, name],
      ][seed % 3];
      return {
        kind: 'repeat',
        heads: [name],
        art: book,
        cards: [['flash-short', 'flash-long']],
        target: codes[name],
      };
    }
    case 'signal':
      return sorted(reach, ['use-light', 'use-sound'], seed);
    case 'alive':
      return sorted(living, ['alive-yes', 'alive-no'], seed);
    case 'roots': {
      const [, b, water] = depths[seed];
      const dry = b >= water !== [false, true, true, false][seed % 4];
      return {
        ask: dry ? 'dry' : 'reach',
        values: depths[seed],
        choices: ['left', 'right'],
        target: [Number(b >= water !== dry)],
      };
    }
    case 'jobs': {
      const s = two(partJobs.length, seed).map((i) => partJobs[i]);
      const cards = ['roots', 'stem', 'leaf', 'flower'];
      return {
        heads: s.map(([job]) => job),
        cards: [cards, cards],
        target: s.map(([, part]) => cards.indexOf(part)),
      };
    }
    case 'grow':
      return lane(suns, ['better', 'worse'], sides);
    case 'cycle':
      return cycles(plantRings, seed);
    case 'adult':
      return matched(grown, seed);
    case 'sense':
      return matched(senses, seed);
    case 'body':
      return matched(bodies, seed);
    case 'parent':
      return matched(parents, seed);
    case 'family': {
      const rows = two(kin.length, seed).map((i) => kin[i]);
      return {
        art: rows.flatMap(([p, y]) => [p, y]),
        choices: ['colour', 'spots', 'ears'],
        target: rows.map((r) => r[2]),
      };
    }
    case 'care':
      return matched(care, seed);
    case 'acycle':
      return cycles(animalRings, seed % 12);
    case 'needs':
      return sorted(wants, ['only-plants', 'only-animals', 'both'], seed);
    case 'habitat':
      return matched(homes, seed);
    case 'wetdryPlants':
      return sorted(wetDry, ['in-pond', 'in-desert'], seed);
    case 'chain':
      return ordered(chains[seed], seed);
    case 'whodid':
      return matched(makers, seed);
    case 'lose':
      return matched(losses, seed);
    case 'rocks': {
      const names = Object.keys(rocks) as (keyof typeof rocks)[];
      const name = names[seed % 4];
      const [a, b] = two(3, Math.floor(seed / 4) + (seed % 4)).map((i) => names.filter((n) => n !== name)[i]);
      const all = [...rocks[name], rocks[a][seed % 2], rocks[b][(seed + 1) % 2]];
      const mix = [0, 1, 2, 3].map((i) => all[(i * 3 + seed) % 4]);
      return {
        kind: 'tray',
        ask: name,
        cards: [mix],
        target: rocks[name].map((r) => mix.indexOf(r)),
      };
    }
    case 'places':
      return sorted(waters, ['river', 'lake', 'sea'], seed);
    case 'drain':
      return against(ground, ['more', 'less'], seed, sides);
    case 'make':
      return ordered(made[seed], seed);
    case 'less':
      return matched(thrift, seed);
    case 'bins':
      return sorted(old, ['reuse', 'recycle', 'compost'], seed);
    case 'look': {
      const [up, wind] = [seed % 4, Math.floor(seed / 4 + seed) % 2];
      return {
        values: [up, wind, seed % 3],
        heads: ['the-sky', 'the-wind'],
        cards: [sky, ['windy', 'still']],
        target: [up, 1 - wind],
      };
    }
    case 'falls':
      return matched(falling, seed);
    case 'record': {
      const days = weeks[seed].slice(0, 4);
      return {
        kind: 'repeat',
        values: days,
        cards: [sky.slice(0, 3)],
        target: days,
      };
    }
    case 'week': {
      const kind = [2, 0, 1][seed % 3];
      const n = weeks[seed].filter((d) => d === kind).length;
      const from = Math.min(2, Math.max(0, n - (seed % 4)));
      return {
        ask: sky[kind],
        values: weeks[seed],
        choices: [0, 1, 2, 3].map((i) => 'n' + (from + i)),
        target: [n - from],
      };
    }
    case 'wet': {
      const [a, b] = [weeks[seed], weeks[(seed * 3 + 4) % 13]];
      const wet = (w: number[]) => w.filter((d) => d === 2).length;
      return {
        ...compared([wet(a), wet(b)], ['wetter', 'drier'], seed),
        values: [...a, ...b],
      };
    }
    case 'news': {
      const names = Object.keys(safe);
      const kind = names[seed % 4];
      const when = (seed + Math.floor(seed / 4)) % 3;
      const [right, ...wrong] = safe[kind];
      const [cards, at] = mixed(right, wrong, seed + 1);
      return {
        art: ['news-' + kind],
        values: [when],
        heads: ['when', 'what-to-do'],
        cards: [['morning', 'afternoon', 'night'], cards],
        target: [when, at],
      };
    }
    case 'daynight':
      return sorted(seenSky, ['by-day', 'by-night', 'day-and-night'], seed);
    case 'moon': {
      const first = seed % 8;
      const gap = 1 + ((seed + Math.floor(seed / 8)) % 2);
      const row = [0, 1, 2, 3].map((i) => (first + i) % 8);
      const [cards, at] = mixed(
        'phase-' + row[gap],
        ['phase-' + ((row[gap] + 3) % 8), 'phase-' + ((row[gap] + 5) % 8)],
        seed,
      );
      return { values: [...row, gap], cards: [cards], target: [at] };
    }
    case 'sunpath':
      return ordered(
        sunsUp[seed].map((i) => 'sun-' + i),
        seed,
      );
    case 'findsun': {
      const sun = [3, 0, 1, 2][seed % 4];
      return {
        values: [sun],
        art: [casters[Math.floor(seed / 4) % 4]],
        cards: [['sun-0', 'sun-1', 'sun-3', 'sun-4']],
        target: [sun],
      };
    }
    case 'nextsky': {
      const p = patterns[seed % 3];
      const from = Math.floor(seed / 3) % p.length;
      const row = Array.from({ length: p.length + 2 }, (_, i) => p[(from + i) % p.length]);
      const right = p[(from + row.length) % p.length];
      const others = patterns[2].filter((c) => c !== right).slice(0, 2);
      const [cards, at] = mixed(right, others, seed);
      return { heads: row, cards: [cards], target: [at] };
    }
    case 'longer': {
      const [r1, s1, r2, s2] = dates[seed];
      return {
        ...compared([s1 - r1, s2 - r2], ['longer', 'shorter'], seed),
        values: dates[seed],
      };
    }
    case 'goal': {
      const [limit, ...d] = designs[seed];
      return {
        values: designs[seed],
        choices: ['design-a', 'design-b', 'design-c'],
        target: [[0, 1, 2].findIndex((i) => d[i * 2] <= limit && d[i * 2 + 1] === 1)],
      };
    }
    case 'track': {
      const route = tracks[seed];
      const all = ['h', 'v', 'ne', 'nw', 'se', 'sw'];
      const rows = [1, 3].map((i, row) => {
        const right = piece(route, i);
        const others = all.filter((p) => p !== right);
        const at = (seed + row) % others.length;
        return mixed(
          'track-' + right,
          ['track-' + others[at], 'track-' + others[(at + 2) % others.length]],
          seed + row,
        );
      });
      return {
        values: route,
        heads: ['gap-a', 'gap-b'],
        cards: rows.map((r) => r[0]),
        target: rows.map((r) => r[1]),
      };
    }
    case 'ramp':
      return lane(slopes, ['farther', 'nearer']);
    case 'cooler':
      return lane(covers, ['cooler', 'hotter'], sides);
    case 'drop':
      return lane(layers, ['safer', 'cracks'], sides);
    case 'retest': {
      // Height, toy and layers of the first test, then of three new ones: only one changes just the layers.
      const [h, toy, n] = [1 + (seed % 3), Math.floor(seed / 2) % 3, 1 + (Math.floor(seed / 3) % 2)];
      const more = n + 2;
      const fair = [h, toy, more];
      const wrong = [[(h % 3) + 1, toy, more], seed % 2 ? [h, (toy + 1) % 3, more] : [(h % 3) + 1, toy, n]];
      const at = (seed * 2 + 1) % 3;
      const all = [...wrong];
      all.splice(at, 0, fair);
      return {
        values: [h, toy, n, ...all.flat()],
        choices: ['test-a', 'test-b', 'test-c'],
        target: [at],
      };
    }
  }
}
/** Cards drawn with another card's picture. Anything not here is its own name. */
export const art: Record<string, string> = {
  'lamp-near': 'lamp-on',
  'lamp-far': 'lamp-on',
  'toy-wall': 'duck',
  'toy-lamp': 'duck',
  paint: 'duck',
  'drum-hit': 'drum',
  'drum-held': 'drum',
  'bell-hit': 'bell',
  'bell-held': 'bell',
  'guitar-pluck': 'guitar',
  'guitar-held': 'guitar',
  'gong-hit': 'gong',
  'gong-still': 'gong',
  'chime-hit': 'chime',
  'msg-come': 'hand',
  'msg-stop': 'circle-red',
  'msg-help': 'umbrella',
  'msg-play': 'ball',
  'msg-home': 'home-stilts',
  'far-field': 'mountain',
  'next-room': 'door',
  'loud-market': 'stall',
  asleep: 'sleep',
  'far-boat': 'boat',
  'behind-wall': 'plank',
  headphones: 'ear',
  'back-turned': 'read',
  'grew-leaf': 'plant-young',
  'wind-moved': 'kite',
  'had-kittens': 'cat',
  'rolled-down': 'ball',
  'ate-grass': 'goat',
  'got-paint': 'chair',
  'drank-up': 'flower',
  'string-moved': 'yo-yo',
  hatched: 'egg-cracked',
  drinks: 'water',
  'makes-food': 'sun',
  'holds-up': 'stick',
  'makes-seeds': 'seed',
  grips: 'soil',
  'catches-sun': 'sun',
  carries: 'water',
  'calls-bees': 'bee',
  'dark-bus': 'bus',
  'red-green': 'apple',
  'soup-salty': 'soup',
  smoke: 'fire',
  'cloth-soft': 'cloth',
  'far-kite': 'kite',
  'phone-rings': 'phone',
  'old-milk': 'milk',
  'water-warm': 'bath',
  fins: 'fish',
  wings: 'bird',
  'shell-back': 'turtle',
  trunk: 'elephant',
  'long-legs': 'frog',
  claws: 'crab',
  webbed: 'duck',
  'chick-cold': 'chick',
  'bird-hungry': 'nest',
  'fox-near': 'fox',
  'kitten-dirty': 'kitten',
  'lamb-lost': 'lamb',
  'duckling-new': 'duckling',
  'need-water': 'water',
  'need-soil': 'soil',
  'need-food': 'bowl',
  'need-air': 'balloon',
  'need-sun': 'sun',
  'need-home': 'burrow',
  'need-room': 'plain',
  'leaf-floats': 'lily-pad',
  'fat-stem': 'cactus',
  'bends-stem': 'lotus',
  spines: 'cactus-young',
  'under-water-roots': 'roots',
  'wide-roots': 'roots',
  'soft-soil': 'soil',
  'broken-tree': 'log',
  'tree-cut': 'log',
  'pond-dry': 'plain',
  'ice-melts': 'ice-half',
  'flowers-gone': 'flower-wilted',
  'grass-gone': 'soil',
  'burrow-wet': 'burrow',
  'reef-gone': 'sea',
  'own-bag': 'bag',
  'new-bag': 'bag-plastic',
  'tap-shut': 'tap-off',
  'tap-open': 'tap-on',
  'fill-again': 'cup',
  'new-bottle': 'bottle',
  'both-sides': 'book-page',
  'one-side': 'paper',
  'lamp-off': 'lamp',
  'lamp-stay': 'lamp-on',
  'small-take': 'bowl',
  'big-take': 'pot',
  'give-shirt': 'gift',
  'throw-shirt': 'bucket',
  'good-jar': 'jar',
  'good-dress': 'dress',
  'good-toy': 'yo-yo',
  'stay-in': 'home-stilts',
  'fly-kite': 'kite',
  'go-swim': 'swim',
  'high-ground': 'hill',
  'walk-water': 'river',
};
/** Rows whose cards are words only: no picture would tell them apart. */
export const plain: ReadonlySet<string> = new Set([
  ...[
    'drum-skin',
    'drum-side',
    'floor',
    'strings',
    'guitar-neck',
    'bell-metal',
    'bell-ring',
    'air',
    'chime-metal',
    'red-string',
    'bars',
  ],
  ...[
    'wood-frame',
    'bands',
    'box-side',
    'table-top',
    'gong-metal',
    'side-left',
    'side-right',
    'long',
    'short',
    'windy',
    'still',
  ],
  ...[
    'which-side',
    'how-long',
    'the-sky',
    'the-wind',
    'when',
    'what-to-do',
    'morning',
    'afternoon',
    'night',
    'thick-coat',
    'run-sun',
  ],
  ...['warm-clothes', 'small-shirt', 'keep-warm', 'bring-food', 'guard', 'lick-clean', 'call-back', 'teach-swim'],
  ...['swim', 'fly', 'hide-inside', 'pick-up', 'jump-far', 'pinch', 'paddle', 'gap-a', 'gap-b', 'blue-sky', 'dark-sky'],
  ...['shade-drink', 'play-rain'],
]);
export const isPlain = (card: string) =>
  plain.has(card) || /^(clue|job|do|falls)-/.test(card) || waters.some(([w]) => w === card);
export const picture = (card: string) => (isPlain(card) ? null : (art[card] ?? card));
/** Cards drawn live in `Tests.tsx`, not from a picture file. */
export const drawn = (card: string) => /^(phase|sun|sky|track|flash)-/.test(card);
