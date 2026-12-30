import { translate } from '../../lib/i18n';
import { createMixer } from '../kit/early/mixer';
import type { RoundQuestion } from '../kit/round/useSkillRound';

export const modes = [
  'above',
  'side',
  'between',
  'key',
  'compass',
  'detour',
] as const;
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
export const t = (
  key: string,
  vars?: Record<string, string | number>,
  lang?: string,
) => translate('skills.grade1-community.' + key, vars, lang);
export const lines = (keys: string[]) => keys.map((key) => t(key));
export const places = [
  'school',
  'lake',
  'stall',
  'river',
  'bakery',
  'mountain',
];
export const garden = [
  'tree-small',
  'bench',
  'flower',
  'gate',
  'school',
  'lake',
];
export const shapes = ['circle', 'star', 'triangle', 'square'];
export const directions = ['north', 'east', 'south', 'west'];
export const offsets = [-3, 1, 3, -1];
export const cells = Array.from({ length: 9 }, (_, i) => i);
export const walking = (mode: Mode) => mode === 'compass' || mode === 'detour';
export const neighbor = (a: number, b: number) =>
  cells.includes(a) &&
  cells.includes(b) &&
  Math.abs((a % 3) - (b % 3)) +
    Math.abs(Math.floor(a / 3) - Math.floor(b / 3)) ===
    1;
export function reachable(from: number, to: number, closed: number) {
  const queue = [[from]];
  const seen = new Set([from]);
  for (const route of queue) {
    const last = route.at(-1)!;
    if (last === to) return route;
    for (const next of cells)
      if (next !== closed && !seen.has(next) && neighbor(last, next)) {
        seen.add(next);
        queue.push([...route, next]);
      }
  }
  throw new Error('Unreachable destination');
}
// Index zero is reserved for the worked example. Every closure interrupts a direct path.
const trips = [
  [0, 2, 1],
  [0, 8, 4],
  [6, 2, 4],
  [3, 5, 4],
  [1, 7, 4],
  [2, 8, 5],
  [6, 8, 7],
  [0, 6, 3],
  [5, 3, 4],
  [7, 1, 4],
  [8, 0, 4],
  [2, 6, 4],
  [8, 2, 5],
];
const walks = [
  [6, 3, 4],
  [0, 1, 4],
  [7, 4, 3],
  [6, 7, 8],
  [2, 5, 4],
  [1, 4, 7],
  [5, 4, 1],
  [8, 5, 2, 1],
  [2, 1, 0, 3],
  [4, 7, 6, 3],
  [3, 0, 1, 4],
  [0, 3, 6, 7],
  [1, 2, 5, 8],
];
const rotate = <T>(a: T[], n: number) => a.map((_, i) => a[(i + n) % a.length]);
const pairs = [
  [0, 2],
  [0, 6],
  [3, 5],
  [1, 7],
  [6, 8],
  [2, 8],
];
export const seeds = trips.slice(1).map((_, i) => i + 1);
export interface Question extends RoundQuestion {
  prompt: string;
  mode: Mode;
  fix: boolean;
  tiles: string[];
  clues: string[];
  legend: string[];
  ask: string[];
  target: number[];
  initial: number[];
  closed: number;
  start: number;
  goal: number;
}
export function instruction(q: Pick<Question, 'id' | 'mode' | 'ask' | 'fix'>) {
  return q.id.endsWith('-demo')
    ? ['demo.' + q.mode, ...q.ask]
    : [...(q.fix ? ['fix'] : []), ...q.ask];
}
export const locationName = (n: number) =>
  t('cell', { r: 1 + Math.floor(n / 3), c: 1 + (n % 3) });
export const last = (q: Question, steps: number[]) => steps.at(-1) ?? q.start;
export function correct(q: Question, steps: number[]) {
  if (walking(q.mode)) {
    if (
      !steps.every(
        (v, i) => v !== q.closed && neighbor(i ? steps[i - 1] : q.start, v),
      )
    )
      return false;
    // The sample path is only for the demonstration and paper answer key.
    if (q.mode === 'detour') return last(q, steps) === q.goal;
    return (
      q.target.length === steps.length &&
      steps.every((v, i) => v === q.target[i])
    );
  }
  return (
    steps.length === q.target.length && q.target.every((v) => steps.includes(v))
  );
}
export function make(mode: Mode, seed: number, fix = false): Question {
  const tiles = cells.map(() => ''),
    clues: string[] = [],
    legend: string[] = [];
  let ask = ['ask.' + mode],
    target: number[] = [],
    closed = -1,
    start = -1,
    goal = -1;
  const g = rotate(garden, seed + (mode === 'side' && seed > 6 ? 1 : 0));
  if (mode === 'above') {
    const views = rotate(places, seed);
    const shown = rotate(
      [views[0], views[3], views[1], views[5], views[2], views[4]],
      seed * 5 + Math.floor(seed / 6),
    );
    tiles.splice(0, 9, ...shown.map((name) => name + '-above'));
    clues.push(views[0], views[seed < 6 ? 2 : 3]);
    target = clues.map((v) => tiles.indexOf(v + '-above'));
  } else if (mode === 'side') {
    const left = seed % 2 === 0;
    const anchor = (seed === 0 ? 2 : seed % 3) * 3 + 1;
    tiles[anchor] = g[0];
    tiles[(anchor + 3) % 9] = g[1];
    tiles[(anchor + 6) % 9] = g[2];
    clues.push(g[0]);
    ask = ['ask.' + (left ? 'left' : 'right') + '.' + g[0]];
    target = [anchor + (left ? -1 : 1)];
  } else if (mode === 'between') {
    const [a, b] = pairs[seed % 6];
    const other = g[seed === 0 ? 4 : seed <= 6 ? 1 : 3];
    tiles[a] = g[0];
    tiles[b] = other;
    tiles[(a + 4) % 9] = g[2];
    clues.push(g[0], other);
    target = [(a + b) / 2];
  } else if (mode === 'key') {
    legend.push(g[0], g[2], g[4], g[1]);
    const index = Math.floor(seed / 2) % 4;
    clues.push(legend[index]);
    ask = ['ask.key.' + clues[0]];
    const order = rotate([0, 5, 7, 2, 3, 8, 4, 1, 6], seed);
    target = order.slice(0, 2);
    const others = shapes.filter((_, i) => i !== index);
    order.forEach((v, i) => {
      tiles[v] = i < 2 ? shapes[index] : others[i % 3];
    });
  } else if (mode === 'compass') {
    const [from, ...steps] = walks[seed];
    start = from;
    target = steps;
    ask.push(
      ...steps.map(
        (v, i) =>
          'direction.' +
          directions[offsets.indexOf(v - (i ? steps[i - 1] : from))],
      ),
    );
  } else {
    [start, goal, closed] = trips[seed];
    tiles[goal] = 'gate';
    tiles[closed] = 'tree-small';
    target = reachable(start, goal, closed).slice(1);
  }
  const initial = fix ? target.slice() : [];
  if (fix) {
    const at = walking(mode) ? target.length - 1 : seed % target.length;
    const from = at ? target[at - 1] : start;
    const alternatives = tiles.flatMap((_, i) => {
      if (walking(mode))
        return i !== closed && i !== target[at] && neighbor(from, i) ? [i] : [];
      return !target.includes(i) &&
        (!tiles[i] || mode === 'key' || mode === 'above')
        ? [i]
        : [];
    });
    if (!alternatives.length) throw new Error('No editable alternative');
    const fresh = alternatives.filter(
      (i) => i !== start && !target.includes(i),
    );
    const options = fresh.length ? fresh : alternatives;
    initial[at] = options[seed % options.length];
  }
  const q = {
    mode,
    id: mode + '-' + (seed || 'demo') + (fix ? '-fix' : ''),
    taskKind: mode,
    tiles,
    clues,
    legend,
    ask,
    fix,
    initial,
    target,
    start,
    closed,
    goal,
  };
  return {
    ...q,
    expected: target.join(','),
    prompt: lines(instruction(q)).join(' '),
  };
}
const mixer = createMixer();
export function deck(params: Params, mix = mixer) {
  const config = { ...params, ...params.question };
  const cache = new Map<number, Question>();
  return (i: number) => {
    if (i === 1 && cache.size > 1) cache.clear();
    if (!cache.has(i)) {
      const pool = config.modes ?? modes;
      const mode =
        config.practice && pool.length > 1 && pool.includes('detour')
          ? i === (config.questionsPerRound ?? 5)
            ? 'detour'
            : mix.pick(
                'practice',
                pool.filter((m) => m !== 'detour'),
                4,
              )
          : config.practice
            ? mix.pick('practice', pool, 4)
            : (config.mode ?? 'above');
      cache.set(
        i,
        make(mode, mix.pick(mode, seeds, 9), i === 3 && !config.practice),
      );
    }
    return cache.get(i)!;
  };
}
export function voiceLines(lang: string) {
  const keys = new Set([
    'watch',
    'yourTurn',
    'fix',
    'fixed',
    'retry',
    'blocked',
    'adjacent',
    'finish',
    'remove',
    'replace',
    'undoStep',
  ]);
  for (const m of modes) {
    for (const prefix of ['demo', 'tip', 'result']) keys.add(prefix + '.' + m);
    for (const seed of [0, ...seeds])
      make(m, seed).ask.forEach((k) => keys.add(k));
  }
  for (const p of [...places, ...garden]) keys.add('place.' + p);
  return [...keys].map((key) => ({
    text: t(key, undefined, lang),
    base: t(key, undefined, 'en'),
  }));
}
