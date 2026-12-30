import { createMixer } from '../kit/early/mixer';
import type { RoundQuestion } from '../kit/round/useSkillRound';
import { cells, neighbor, t, locationName } from './questions';
import examples from './examples.json';
import pictures from './art.json';

export interface Params {
  topic?: string;
  topics?: string[];
  practice?: boolean;
  questionsPerRound?: number;
  question?: Params;
}
interface Example {
  kind: string;
  scene: string[];
  answer: string[];
  extra: string[];
  path?: number[];
  days?: string[];
  offset?: number;
  prices?: number[];
}
export const bank: Record<string, Example[]> = examples;
export const art: Record<string, string> = pictures;
export const say = (k: string, lang?: string) =>
  t('explore.' + k, undefined, lang);
export interface Task extends RoundQuestion {
  topic: string;
  kind: string;
  fix: boolean;
  scene: string[];
  options: string[];
  target: string[];
  initial: string[];
  path: number[];
  days: string[];
  offset: number;
  prices: Record<string, number>;
  prompt: string;
  ask: string;
  tip: string;
  ordered: boolean;
  route: boolean;
  amount: boolean;
}
const mixer = createMixer();
/** The number in a wording key: `n4`, `pay4`. */
export const count = (k: string) => Number(k.replace(/\D/g, ''));
/** Two or more cards go into a tray, where the child can see and change them. */
export const tray = (q: Task) => !q.route && !q.amount && q.target.length > 1;
export const board = (q: Task) => q.route || q.kind === 'bridge';
export const current = (q: Task, parts: string[]) =>
  parts.length ? Number(parts.at(-1)) : q.path[0];
export const water = (q: Task, n: number) =>
  q.kind === 'river'
    ? q.path.includes(n)
    : q.kind === 'bridge' && !q.path[1]
      ? Math.floor(n / 3) === 1
      : n % 3 === 1;
export const bridge = (q: Task, n: number) =>
  q.kind === 'bridge'
    ? q.path[0] === n
    : q.kind === 'crossing' && q.path.includes(n) && water(q, n);
export const canMove = (q: Task, from: number, n: number) =>
  neighbor(from, n) &&
  (q.kind === 'river' ? water(q, n) : !water(q, n) || bridge(q, n));
export function matches(q: Task, parts: string[]) {
  if (q.route)
    return (
      current(q, parts) === q.path.at(-1) &&
      parts.every((s, i) =>
        canMove(q, i ? Number(parts[i - 1]) : q.path[0], Number(s)),
      )
    );
  if (parts.length !== q.target.length || new Set(parts).size !== parts.length)
    return false;
  if (q.kind === 'budget')
    return (
      parts.every((k) => k in q.prices) &&
      parts.reduce((s, k) => s + q.prices[k], 0) <= Number(q.scene[1].slice(1))
    );
  return q.target.every((k, i) =>
    q.ordered ? k === parts[i] : parts.includes(k),
  );
}
export function task(
  topic: string,
  index: number,
  fix = false,
  mix = mixer,
): Task {
  const {
    kind,
    scene,
    answer,
    extra,
    path = [],
    days = [],
    offset = 0,
    prices = [],
  } = bank[topic][index];
  const route = ['crossing', 'river'].includes(kind),
    amount = ['amount', 'votes'].includes(kind);
  const ordered = ['order', 'change', 'roles', 'turn', 'guideOrder'].includes(
    kind,
  );
  const target = route
    ? path.slice(1).map(String)
    : kind === 'bridge'
      ? [String(path[0])]
      : answer;
  const options =
    kind === 'calendar'
      ? Array.from(
          { length: answer.length + extra.length },
          (_, i) => 'n' + (i + 1),
        )
      : mix.shuffle([...answer, ...extra]);
  // The repair item must be wrong even when several baskets fit.
  const initial = !fix
    ? []
    : route
      ? target.slice(0, -1)
      : amount
        ? ['n' + (Number(target[0].slice(1)) - 1)]
        : kind === 'bridge'
          ? [String(cells.find((n) => waterCell(n) && n !== path[0]))]
          : kind === 'budget'
            ? [answer[0], extra[1]]
            : ordered
              ? [...answer].reverse()
              : [...answer.slice(0, -1), mix.pick(topic + '-error', extra)];
  function waterCell(n: number) {
    return path[1] ? n % 3 === 1 : Math.floor(n / 3) === 1;
  }
  const ask = topic + '-ask',
    tip = topic + '-tip';
  return {
    topic,
    kind,
    fix,
    route,
    ordered,
    amount,
    initial,
    target,
    options,
    path,
    days,
    offset,
    ask,
    tip,
    id: topic + '-' + index + (fix ? '-fix' : ''),
    taskKind: topic,
    expected: target.join(','),
    prices: Object.fromEntries(
      prices.map((v, i) => [answer.concat(extra)[i], v]),
    ),
    scene:
      kind === 'votes' ? [scene[0], ...mix.shuffle(scene.slice(1))] : scene,
    prompt: [...(fix ? [route ? 'complete' : 'fix'] : []), ask]
      .map((k) => say(k))
      .join(' '),
  };
}
export function buildDeck(params: Params, mix = mixer) {
  const cfg = { ...params, ...params.question },
    cache = new Map<number, Task>();
  return (i: number) => {
    if (i === 1 && cache.size > 1) cache.clear();
    if (!cache.has(i)) {
      const topics = cfg.topics ?? [cfg.topic ?? 'c02-01'];
      // Save the transfer challenge for last. The omitted objective is first on return.
      const poolOfSkills = topics.length === 6 ? topics.slice(0, 5) : topics;
      const topic = !cfg.practice
        ? topics[0]
        : i === (cfg.questionsPerRound ?? 5) && topics.length === 6
          ? topics[5]
          : mix.pick(
              'mix-' + topics[0],
              poolOfSkills,
              Math.min(4, poolOfSkills.length - 1),
            );
      const pool = bank[topic].map((_, n) => n).slice(1);
      cache.set(
        i,
        task(
          topic,
          mix.pick(topic, pool, pool.length - 1),
          !cfg.practice && i === 3,
          mix,
        ),
      );
    }
    return cache.get(i)!;
  };
}
export function rows(q: Pick<Task, 'kind' | 'scene'>): string[][] {
  const s = q.scene;
  switch (q.kind) {
    // A row that starts with a friend needs no other name.
    case 'stories':
      return s[0] === 'rabbit'
        ? [s.slice(0, s.length / 2), s.slice(s.length / 2)]
        : [
            ['a', ...s.slice(0, 2)],
            ['b', ...s.slice(2)],
          ];
    case 'scenes': {
      const scenes = [s.slice(0, 2), s.slice(2)];
      if (s[0] === 'city') scenes.reverse();
      return [['look', s[1]], ...scenes];
    }
    case 'amount':
      return s[1] === 'day1' ? [s.slice(1, 3), s.slice(3)] : [s];
    case 'roles':
    case 'played':
      return [s.slice(0, 2), s.slice(2)];
    case 'roster':
      return [['look', s[0]], s.slice(1, 3), s.slice(3, 5), s.slice(5)];
    case 'source':
      return [[s[0]], ['a', s[1]], ['b', s[2]]];
    case 'votes':
      return [['look', s[0]], s.slice(1)];
    case 'tie':
      return [[s[0]], s.slice(1, 5), s.slice(5)];
    case 'turn':
      return [s.slice(0, 3), ['nowPlaying', s[3]]];
    case 'choice':
      return [s.slice(0, 2), s.slice(2)];
    case 'swap':
      return [
        [s[0], 'has', s[1], s[2], 'want', s[3]],
        [s[4], 'has', s[5], s[6], 'want', s[7]],
      ];
    case 'change':
    case 'same':
      return [
        ['year2000', ...s.slice(0, 2)],
        ['year2020', ...s.slice(2)],
      ];
    case 'before':
    case 'guide':
    case 'guideOrder':
      return [s.slice(0, 3), s.slice(3)];
    case 'pay':
      return [s.slice(0, 3), s.slice(3)];
    case 'bio':
    case 'photo':
      return s.map((k) => [k]);
    default:
      return s.length ? [s] : [];
  }
}
export const direction = (q: Task) =>
  q.route
    ? 'route'
    : q.amount
      ? 'numbers'
      : q.ordered
        ? 'order'
        : q.target.length === 2
          ? 'two'
          : 'choose';
export function speech(q: Task) {
  const keys = [
    ...(q.fix ? [q.route ? 'complete' : 'fix'] : []),
    q.ask,
    ...rows(q).flat(),
    direction(q),
  ];
  if (!board(q) && !q.amount && q.kind !== 'calendar')
    keys.push(
      ...q.options.flatMap((k) => (q.prices[k] ? [k, 'n' + q.prices[k]] : [k])),
    );
  if (q.id.endsWith('-0')) keys.push(q.tip);
  return keys.map((k) => say(k));
}
export const answerText = (q: Task) =>
  q.target
    .map((k) => (board(q) ? locationName(Number(k)) : say(k)))
    .join(' / ');

// Keep navigation and paper-only labels out of Studio's recording list.
const spokenKeys = new Set([
  'fix',
  'complete',
  'found',
  'follow',
  'noCross',
  'numbers',
  'route',
  'order',
  'two',
  'choose',
  'path',
  'ordered',
  'counted',
  'match',
]);
for (const [topic, examples] of Object.entries(bank)) {
  spokenKeys.add(topic + '-ask');
  spokenKeys.add(topic + '-tip');
  for (const example of examples) {
    for (const key of [
      ...rows(example).flat(),
      ...example.answer,
      ...example.extra,
    ])
      spokenKeys.add(key);
  }
}
for (let n = 0; n <= 15; n++) spokenKeys.add('n' + n);
export const inventory = (lang: string) =>
  [...spokenKeys].map((k) => ({ text: say(k, lang), base: say(k, 'en') }));
