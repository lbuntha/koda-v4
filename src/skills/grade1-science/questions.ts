import { translate } from '../../lib/i18n';
import { createMixer } from '../kit/early/mixer';
import type { RoundQuestion } from '../kit/round/useSkillRound';
import { explore, isPlain, seedsOf, tests, topics, type Sheet, type Topic } from './explore';

/** Motion and Magnets has its own boards; every other unit is a topic of `explore.ts`. */
export const motion = ['push', 'path', 'time', 'force', 'iron', 'poles'] as const;
export type Motion = (typeof motion)[number];
export type Mode = Motion | Topic;
export const modes: readonly Mode[] = [...motion, ...topics];
export const isTopic = (mode: Mode): mode is Topic => !(motion as readonly string[]).includes(mode);
interface Setup {
  mode?: Mode;
  modes?: Mode[];
  practice?: boolean;
  questionsPerRound?: number;
}
export interface Params extends Setup {
  question?: Setup;
}
export const testing = (mode: Mode) => (isTopic(mode) ? tests.has(mode) : mode !== 'time' && mode !== 'path');
/** One of this skill's lines, by its name in `locales/en.json` and `locales/km.json`. */
export const say = (key: string, vars?: Record<string, string | number>, lang?: string) =>
  translate('skills.grade1-science.' + key, vars, lang);
export const text = (keys: readonly string[]) => keys.map((key) => say(key)).join(' ');
export const tip = (mode: Mode) => 'tip.' + mode;
/** A picture and what it is made of (`word.*`). The first four are iron. */
export const samples = [
  'bolt',
  'iron-ring',
  'iron-ball',
  'iron-nail',
  'plank',
  'paper',
  'cloth',
  'glass',
  'leaf',
  'cube-blue',
] as const;
const paths = [
  [6, 3, 4, 5],
  [0, 1, 4, 7],
  [2, 1, 4, 3],
  [3, 6, 7, 8],
  [8, 5, 4, 1],
  [1, 4, 5, 8],
  [7, 4, 3, 0],
  [2, 5, 8, 7, 6],
  [0, 3, 6, 7, 4],
  [8, 7, 4, 1, 2],
  [6, 7, 8, 5, 2],
  [1, 0, 3, 4, 5],
  [8, 5, 2, 1, 0],
];
export const arrow = (d: number) => (d === 1 ? '→' : d === -1 ? '←' : d === 3 ? '↓' : '↑');
export const direction = (d: number) => (d === 1 ? 'right' : d === -1 ? 'left' : d === 3 ? 'down' : 'up');
const vehicles = ['car', 'bus', 'van', 'ball'];
export const animals = ['fox', 'frog', 'rabbit'];
const compare = (a: number, b: number, more: boolean) => (a === b ? 2 : Number(more ? b > a : b < a));
export type Pair = [number, number];
export interface Scene {
  mode: Mode;
  seed: number;
  /** The question, on screen and spoken. */
  ask: string[];
  /** Said after it: what the board already shows. */
  words: string[];
  result: string;
  target: number[];
  values: number[];
  choices: string[];
  toy: string;
  /** The rest of a topic's question: its cards, row heads and picture data. */
  sheet?: Sheet;
}
// Equal carts at rest. Unit mass, resistance 1 and a one second push.
// Travel under constant acceleration, then coast against resistance until stopped.
export function distance(force: number, time = force) {
  const a = force - 1,
    t = Math.min(1, time),
    coast = Math.max(0, Math.min(a, time - 1));
  return (a * t * t) / 2 + a * coast - (coast * coast) / 2;
}
const times: Pair[] = [
  [2, 5],
  [3, 2],
  [2, 4],
  [5, 3],
  [3, 3],
  [4, 5],
  [5, 2],
  [4, 3],
  [2, 3],
  [4, 4],
  [3, 5],
  [5, 4],
  [4, 2],
];
const pushes: Pair[] = [
  [3, 2],
  [2, 3],
  [3.2, 2.1],
  [2.4, 2.4],
  [2.3, 3.3],
  [3.4, 2.5],
  [2, 2.8],
  [3, 3],
  [3.3, 2.3],
  [2.5, 3.4],
  [2.8, 2],
  [2.7, 3.2],
  [3.2, 2.7],
];
const materials: Pair[] = [
  [0, 4],
  [5, 1],
  [2, 6],
  [0, 3],
  [7, 0],
  [2, 1],
  [8, 3],
  [1, 9],
  [0, 2],
  [3, 5],
  [4, 2],
  [1, 7],
  [6, 0],
];
export const seeds = paths.map((_, i) => i).slice(1);
const topicSeeds = Object.fromEntries(topics.map((topic) => [topic, seedsOf(topic).slice(1)]));
/** Every question of a mode but Koda's own. */
export const seedsFor = (mode: Mode) => (isTopic(mode) ? topicSeeds[mode] : seeds);
/** A topic's question. */
function topicScene(mode: Topic, seed: number): Scene {
  const sheet = explore(mode, seed);
  const { ask, end, heads = [], choices = [], values = [], target } = sheet;
  return {
    mode,
    seed,
    sheet,
    target,
    values,
    choices,
    toy: '',
    ask: ['ask.' + mode + (ask ? '-' + ask : '')],
    words: heads.map((head) => 'word.' + head),
    result: 'result.' + mode + (end ? '-' + end.toLowerCase() : ''),
  };
}
/** The answer grows one tap at a time: a route, a tray, an order or a signal. */
export const listed = (s: Scene) => s.mode === 'path' || ['tray', 'order', 'repeat'].includes(s.sheet?.kind ?? '');
/** The cards of one row, or of the whole question. */
export const cardsFor = (s: Scene, row: number) => s.sheet?.cards?.[listed(s) ? 0 : row] ?? s.choices;
/** What a card is called. A number is itself, a design or a test is its letter. */
export function named(s: Scene, card: string) {
  const short = /^(?:n(\d)|(?:design|test)-([abc]))$/.exec(card);
  if (short) return short[1] ?? short[2].toUpperCase();
  return say((s.choices.includes(card) ? 'choice.' : 'word.') + card);
}
export function scene(mode: Mode, seed: number): Scene {
  if (isTopic(mode)) return topicScene(mode, seed);
  const toy = mode === 'force' ? vehicles[seed % 3] : vehicles[seed % vehicles.length];
  const item = { mode, seed, toy, words: [] as string[] };
  switch (mode) {
    case 'push': {
      const pull = seed % 4 >= 2;
      // 0 = helper on left, 1 = helper on right.
      const values = [seed % 2, (seed % 2) ^ Number(seed % 3 !== 1)];
      const who = animals[seed % 3];
      return {
        ...item,
        ask: [(pull ? 'ask.pull.' : 'ask.push.') + who, 'ask.point'],
        choices: ['left', 'right'],
        values,
        target: values.map((side) => (pull ? side : 1 - side)),
        result: pull ? 'result.pull' : 'result.push',
      };
    }
    case 'path': {
      const route = paths[seed];
      return {
        ...item,
        values: [route[0]],
        target: route.slice(1),
        choices: [],
        ask: ['ask.path'],
        words: route.slice(1).map((cell, i) => 'word.' + direction(cell - route[i])),
        result: 'result.path',
      };
    }
    case 'time':
    case 'force': {
      const force = mode === 'force',
        values = force ? pushes[seed] : times[seed];
      const more = seed % 4 < 2;
      const question = force ? (more ? 'farther' : 'nearer') : more ? 'longer' : 'faster';
      return {
        ...item,
        values,
        choices: ['top', 'bottom', 'same'],
        target: [compare(...values, more)],
        ask: ['ask.' + question],
        result: 'result.' + mode + (values[0] === values[1] ? 'Same' : ''),
      };
    }
    case 'iron': {
      const values = materials[seed];
      return {
        ...item,
        values,
        target: values.map((i) => Number(i < 4)),
        choices: ['stays', 'moves'],
        ask: ['ask.iron'],
        words: values.map((i) => 'word.' + samples[i]),
        result: 'result.iron',
      };
    }
    case 'poles': {
      // Each row is one of the four possible pairs of oriented bar magnets.
      const values = [seed % 4, ((Math.floor(seed / 4) % 3) + (seed % 4) + 1) % 4];
      return {
        ...item,
        values,
        target: values.map((pair) => Number(pair >> 1 === pair % 2)),
        choices: ['together', 'apart'],
        ask: ['ask.poles'],
        result: 'result.poles',
      };
    }
  }
}
export interface Question extends RoundQuestion {
  mode: Mode;
  main: Scene;
  trial?: Scene;
  initial: number[];
  fix: boolean;
  prompt: string;
  expected: string;
}
export const answer = (s: Scene, parts: number[]) =>
  parts
    .map((n, i) => (s.mode === 'path' || s.sheet?.kind === 'cell' ? String(n + 1) : named(s, cardsFor(s, i)[n])))
    .join(', ');
export function matches(s: Scene, parts: number[]) {
  if (s.sheet?.kind === 'tray') return parts.length === 2 && s.target.every((v) => parts.includes(v));
  return [s.target, ...(s.sheet?.accept ?? [])].some(
    (right) => right.length === parts.length && right.every((v, i) => parts[i] === v),
  );
}
/** Koda's slip in a topic: one part wrong, or the last two the wrong way round. */
function slip(s: Scene): number[] {
  const { target, seed, sheet } = s;
  const wrong = target.slice();
  const last = target.length - 1;
  switch (sheet?.kind) {
    case 'order':
      [wrong[last - 1], wrong[last]] = [wrong[last], wrong[last - 1]];
      return wrong;
    case 'repeat':
      wrong[last] = (wrong[last] + 1) % sheet.cards![0].length;
      return wrong;
    case 'tray':
      wrong[seed % 2] = [0, 1, 2, 3].filter((i) => !target.includes(i))[seed % 2];
      return wrong;
    case 'cell': {
      const free = Array.from({ length: 9 }, (_, i) => i).filter((i) => !s.values.includes(i));
      return [free[seed % free.length]];
    }
    default: {
      const row = seed % target.length;
      const size = cardsFor(s, row).length;
      wrong[row] = (wrong[row] + 1 + (seed % (size - 1))) % size;
      return wrong;
    }
  }
}
export function question(main: Scene, fix = false, trial?: Scene): Question {
  const { mode, seed, target, choices } = main;
  const initial = target.map(() => -1);
  if (listed(main)) initial.length = 0;
  if (fix && main.sheet) initial.splice(0, initial.length, ...slip(main));
  else if (fix) {
    const wrong = mode === 'path' ? target.length - 1 : seed % target.length;
    initial.splice(0, initial.length, ...target);
    if (mode === 'path') {
      const prev = target[wrong - 1];
      initial[wrong] = [prev - 3, prev + 3, prev - 1, prev + 1].find(
        (i) =>
          i >= 0 &&
          i < 9 &&
          i !== target[wrong] &&
          !target.includes(i) &&
          i !== main.values[0] &&
          Math.abs((i % 3) - (prev % 3)) <= 1,
      )!;
    } else initial[wrong] = (target[wrong] + 1 + (seed % (choices.length - 1))) % choices.length;
  }
  return {
    mode,
    main,
    trial,
    fix,
    initial,
    taskKind: (fix ? 'fix-' : '') + mode,
    id: mode + '-' + seed + (fix ? '-fix' : ''),
    prompt: text([...(fix ? ['fix'] : []), ...main.ask]),
    expected: answer(main, target),
  };
}
const mixer = createMixer();
export function deck(params: Params, mix = mixer) {
  const setup = { ...params, ...params.question };
  const practice = !!setup.practice;
  const cards = new Map<number, Question>();
  return (index: number) => {
    if (index === 1 && cards.size > 1) cards.clear();
    if (cards.has(index)) return cards.get(index)!;
    const mode = practice ? mix.pick('practice', setup.modes ?? motion, 5) : (setup.mode ?? 'push');
    const pool = seedsFor(mode);
    const draw = () => scene(mode, mix.pick(mode, pool, Math.min(8, pool.length - 1)));
    const q = question(draw(), !practice && index === 3, !practice && testing(mode) ? draw() : undefined);
    cards.set(index, q);
    return q;
  };
}
export const demo = (mode: Mode) => question(scene(mode, 0));
/** Every line Koda says, once: a question is joined from these, so none is recorded twice. */
export function voiceLines(lang: string) {
  const keys = new Set<string>([
    'watch',
    'yourTurn',
    'guess',
    'again',
    'watchTest',
    'guessedRight',
    'surprise',
    'mark',
    'fix',
    'fixed',
    'retry',
  ]);
  for (const mode of modes) {
    keys.add(tip(mode));
    if (!isTopic(mode)) keys.add('demo.' + mode);
    for (const seed of isTopic(mode) ? [0, ...seedsFor(mode)] : seeds) {
      const s = scene(mode, seed);
      s.sheet?.cards?.flat().forEach((card) => isPlain(card) && keys.add('word.' + card));
      [...s.ask, ...s.words, s.result].forEach((key) => keys.add(key));
    }
  }
  return [...keys].map((key) => ({
    text: say(key, undefined, lang),
    base: say(key, undefined, 'en'),
  }));
}
