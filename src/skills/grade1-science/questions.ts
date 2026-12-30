import { createMixer } from '../kit/early/mixer';
import type { RoundQuestion } from '../kit/round/useSkillRound';

export const modes = ['push', 'path', 'time', 'force', 'iron', 'poles'] as const;
export type Mode = (typeof modes)[number];
interface Setup {
  mode?: Mode;
  modes?: Mode[];
  practice?: boolean;
  questionsPerRound?: number;
}
export interface Params extends Setup {
  question?: Setup;
}
export const testing = (mode: Mode) => mode !== 'time' && mode !== 'path';
export const labels = {
  watchTest: 'Watch what happens.',
  guess: 'Make a guess.',
  try: 'Try it',
  next: 'Guess again',
  watch: 'Watch me.',
  turn: 'Your turn!',
  undo: 'Undo',
  check: 'Check',
  replay: 'Watch again',
  help: 'Help',
  fixed: 'You fixed my mistake!',
  retry: 'You kept trying. You did it!',
  fix: 'Oops! Fix my mistake.',
  again: 'Now try a new one.',
  mark: 'Tap both carts to mark where they stopped.',
  change: 'Tap each curved arrow to turn a magnet.',
};
export const tips: Record<Mode, string> = {
  push: 'Find the animal. A push moves the toy away. A pull brings it closer.',
  path: 'Start at the toy. Follow one arrow at a time.',
  time: 'Both go the same distance. Count one dot for each second.',
  force: 'The carts are alike. Compare the push arrows on the two tracks.',
  iron: 'Listen to each material. A magnet pulls iron. Test each object separately.',
  poles: 'Turn the second bar. Compare the two ends facing each other.',
};
export const samples = [
  ['bolt', 'Iron bolt'],
  ['iron-ring', 'Iron ring'],
  ['iron-ball', 'Iron ball'],
  ['iron-nail', 'Iron nail'],
  ['plank', 'Wood'],
  ['paper', 'Paper'],
  ['cloth', 'Cloth'],
  ['glass', 'Glass'],
  ['leaf', 'Leaf'],
  ['cube-blue', 'Plastic cube'],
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
  prompt: string;
  result: string;
  target: number[];
  values: number[];
  choices: string[];
  toy: string;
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
export function scene(mode: Mode, seed: number): Scene {
  const toy = mode === 'force' ? vehicles[seed % 3] : vehicles[seed % vehicles.length];
  const item = { mode, seed, toy };
  switch (mode) {
    case 'push': {
      const pull = seed % 4 >= 2;
      // 0 = helper on left, 1 = helper on right.
      const values = [seed % 2, (seed % 2) ^ Number(seed % 3 !== 1)];
      const who = animals[seed % 3];
      return {
        ...item,
        prompt: 'The ' + who + (pull ? ' pulls' : ' pushes') + ' each toy. Point where each toy will go.',
        choices: ['Left', 'Right'],
        values,
        target: values.map((side) => (pull ? side : 1 - side)),
        result: pull ? 'A pull brings the toy closer.' : 'A push moves the toy away.',
      };
    }
    case 'path': {
      const route = paths[seed];
      return {
        ...item,
        values: [route[0]],
        target: route.slice(1),
        choices: [],
        prompt:
          'Move ' +
          route
            .slice(1)
            .map((cell, i) => direction(cell - route[i]))
            .join(', ') +
          '.',
        result: 'You followed every turn!',
      };
    }
    case 'time':
    case 'force': {
      const force = mode === 'force',
        values = force ? pushes[seed] : times[seed];
      const more = seed % 4 < 2;
      const question = force
        ? more
          ? 'Which cart will go farther?'
          : 'Which cart will go a shorter way?'
        : more
          ? 'Which toy took longer?'
          : 'Which toy was faster?';
      const result =
        values[0] === values[1]
          ? force
            ? 'Equal pushes moved the carts the same distance.'
            : 'Both took the same time.'
          : force
            ? 'The stronger push moved the cart farther.'
            : 'The faster toy took fewer seconds.';
      return {
        ...item,
        values,
        choices: ['Top', 'Bottom', 'Same'],
        target: [compare(...values, more)],
        prompt: question + ' Tap the top, the bottom or the equal sign.',
        result,
      };
    }
    case 'iron': {
      const values = materials[seed];
      return {
        ...item,
        values,
        target: values.map((i) => Number(i < 4)),
        choices: ['Stays', 'Moves'],
        prompt: values.map((i) => samples[i][1]).join('. ') + '. Will each object stay still or move to the magnet?',
        result: 'The magnet pulled the iron.',
      };
    }
    case 'poles': {
      // Each row is one of the four possible pairs of oriented bar magnets.
      const values = [seed % 4, (Math.floor(seed / 4) + (seed % 4) + 1) % 4];
      return {
        ...item,
        values,
        target: values.map((pair) => Number(pair >> 1 === pair % 2)),
        choices: ['Together', 'Apart'],
        prompt: 'Turn each right magnet. Will each pair come together or move apart?',
        result: 'Matching ends push apart. Different ends pull together.',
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
  parts.map((i) => (s.mode === 'path' ? String(i + 1) : s.choices[i])).join(', ');
export const matches = (s: Scene, parts: number[]) =>
  parts.length === s.target.length && s.target.every((v, i) => parts[i] === v);
export function question(main: Scene, fix = false, trial?: Scene): Question {
  const { mode, seed, target, choices } = main;
  const initial = target.map(() => -1);
  if (fix) {
    const wrong = mode === 'path' ? target.length - 1 : seed % target.length;
    initial.splice(0, target.length, ...target);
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
  } else if (mode === 'path') initial.length = 0;
  return {
    mode,
    main,
    trial,
    fix,
    initial,
    taskKind: (fix ? 'fix-' : '') + mode,
    id: mode + '-' + seed + (fix ? '-fix' : ''),
    prompt: (fix ? labels.fix + ' ' : '') + main.prompt,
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
    const mode = practice ? mix.pick('practice', setup.modes ?? modes, 5) : (setup.mode ?? 'push');
    const draw = () => scene(mode, mix.pick(mode, seeds, 8));
    const q = question(draw(), !practice && index === 3, !practice && testing(mode) ? draw() : undefined);
    cards.set(index, q);
    return q;
  };
}
export const demo = (mode: Mode) => question(scene(mode, 0));
export const demoLine = (s: Scene) =>
  ({
    push: 'The fox pushes. I point away from the fox in each row.',
    path: 'I start at the toy. I go up, right and right again.',
    time: 'Two seconds on top. Five below. The bottom trip took longer.',
    force: 'A longer arrow means a stronger push. I think the top cart will go farther.',
    iron: 'Iron moves to the magnet. Wood stays still. I mark both rows.',
    poles: 'I turn the bars on the right. Matching ends push apart. Different ends pull together.',
  })[s.mode];
export const observation = (s: Scene) => s.result + (s.mode === 'force' ? ' ' + labels.mark : '');
export function voiceLines() {
  const lines = new Set<string>([...Object.values(labels), ...Object.values(tips)]);
  for (const mode of modes) {
    lines.add(demoLine(scene(mode, 0)));
    for (const i of [0, ...seeds]) {
      const s = scene(mode, i);
      for (const text of [
        s.prompt,
        labels.guess + ' ' + s.prompt,
        labels.fix + ' ' + s.prompt,
        labels.again + ' ' + s.prompt,
        observation(s),
        s.result,
        ...s.choices,
      ])
        lines.add(text);
    }
  }
  return [...lines].map((text) => ({ text, base: text }));
}
