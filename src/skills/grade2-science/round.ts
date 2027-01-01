import type { RoundQuestion } from '../kit/early';
import { createMixer } from '../kit/early/mixer';
import { adaptRange, type Pace } from '../kit/round/pace';
import { seededRandom } from '../kit/round/answerChoices';
import { preferInterests } from '../kit/round/interests';
import { skillLocales } from '../kit/i18n';
import activities from './activities.json';

export const { t } = skillLocales('grade2-science');
export interface Setup {
  mode?: string;
  modes?: string[];
  practice?: boolean;
  seed?: string;
  questionsPerRound?: number;
  finishEarly?: boolean;
  slot4Role?: string;
}
export interface Params extends Setup {
  question?: Setup;
}
export type Trial = {
  names: string[];
  results: number[];
  unit: string;
  evidence: number;
  max: number;
  second: string;
};
export interface Question extends RoundQuestion {
  topic: string;
  kind: string;
  pic: string;
  prompt: string;
  tip: string;
  clue: string;
  rows: string[][];
  items: string[];
  choices: string[];
  solution: string[];
  numeric: boolean;
  ordered: boolean;
  trial?: Trial;
  repair: boolean;
  /** One stage of a journey is hidden: the child finds it. */
  gap?: boolean;
  diagram: number[];
}
const catalog: Record<string, { kind: string; pic: string }> = activities;
const recent = createMixer();
const letters = ['A', 'B', 'C'];
const stones = ['grey-spots', 'grey-stripes', 'pink-spots', 'red-stripes', 'smooth-black', 'smooth-white'];
const trials = ['trial', 'water', 'lowTrial', 'shadowTest', 'magnet', 'pour', 'bridge'];
export const promptFor = (topic: string) => t('lessons.' + topic + '.audioPrompt');
export const tipFor = (topic: string) => t('lessons.' + topic + '.kidTip');

export function deck(params: Params, paper = false) {
  const { mode = 's01-01', seed, practice, modes = [] } = { ...params, ...params.question };
  const core = modes.length
    ? modes
    : Object.keys(catalog).filter((k) => k.startsWith(mode.slice(0, 3)) && !k.endsWith('practice'));
  const offset = seed
    ? Math.floor(seededRandom(seed)() * 30)
    : recent.pick(
        mode,
        Array.from({ length: 30 }, (_, i) => i),
      );
  return (index: number, pace: Pace = 0): Question => {
    const transfer = practice && index === 8;
    const topic = practice && !transfer ? core[Math.max(0, index - 1) % core.length] : mode;
    const { kind, pic } = catalog[topic];
    const local = seed ? createMixer(seededRandom(seed + '/' + topic + '/' + index)) : recent;
    const { shuffle, random } = local;
    if (seed || paper || practice) pace = 0;
    const [lo, hi] = adaptRange([2, 10], pace, Boolean(seed || paper || practice));
    const n = (min = lo, max = hi) => min + Math.floor(random() * (max - min + 1));
    const row = offset + (practice ? Math.floor(Math.max(0, index - 1) / core.length) : index);
    const data = (i = 0) => t('cards.' + topic + '.' + i).split(';');
    const pool = data();
    const pick = <T>(list: T[]) => list[row % list.length];
    const q: Question = {
      id: [mode, topic, index, row].join('/'),
      topic,
      taskKind: topic,
      kind,
      pic,
      prompt: promptFor(topic),
      tip: tipFor(topic),
      clue: '',
      rows: [],
      items: [],
      choices: [],
      solution: [],
      numeric: false,
      ordered: false,
      diagram: [],
      repair: false,
    };
    const single = (answer: string, options: string[]) => {
      q.solution = [answer];
      q.choices = shuffle([...new Set(options)]);
    };
    const write = (...values: number[]) => {
      q.numeric = true;
      q.solution = values.map(String);
    };
    const order = (values: string[]) => {
      q.ordered = true;
      q.solution = values;
      q.choices = shuffle(values);
      if (q.choices.join() === values.join()) q.choices.push(q.choices.shift()!);
    };
    // Amounts that are drawn one by one stay small enough to count.
    const drawn = ['limit', 'build', 'low', 'high', 'sum', 'read'].includes(kind);
    const a = drawn ? (kind === 'build' ? 2 : 1) + (row % 4) : lo + (row % (hi - lo + 1)),
      b = a + n(1, drawn ? 2 : 5),
      c = b + n(1, drawn ? 2 : 4);
    if (trials.includes(kind)) {
      const low = kind === 'lowTrial';
      let names = ['A', 'B'],
        results = shuffle([a, b]),
        max = b + 2,
        unit = pool[0],
        second = t('again');
      if (kind === 'water') {
        // A and B are different samples in each case. Keep demonstration,
        // teaching and independent worksheets in separate parts of the bank.
        const forms = [
          [1, 6],
          [3, 8],
          [2, 9],
          [4, 7],
          [1, 8],
          [3, 6],
          [2, 7],
          [4, 9],
          [1, 7],
          [3, 9],
          [2, 8],
          [4, 6],
          [1, 9],
          [3, 7],
          [2, 6],
          [4, 8],
        ];
        const pair =
          forms[
            paper
              ? 11 + (index % 5)
              : practice
                ? 11 + (row % 5)
                : index === 0
                  ? 0
                  : 1 + ((index - 1) % 5) + 5 * (offset % 2)
          ];
        results = index === 1 && !paper && !practice && offset % 2 === 0 ? [3, 8] : shuffle(pair);
        max = 10;
        q.clue = t('fair');
        if (index === 1 && !practice) second = t('drip');
        if (index === 2 && !practice) second = t('both');
        if (index === 3 && !practice) second = t('compare');
        if (index === 5 && !practice) {
          names.push('C');
          results.push(5);
          second = t('transfer');
        }
      } else if (['trial', 'lowTrial'].includes(kind)) {
        const labels = t('conditions.' + topic).split(';');
        const firstHigher = ['s02-04', 's04-03', 's04-05', 's14-04'].includes(topic);
        const lower = topic === 's04-03' ? 0 : a;
        const samples = shuffle(
          labels.map((name, i) => ({ name, value: (i === 0) === firstHigher ? b : lower })),
        );
        names = samples.map((s) => s.name);
        results = samples.map((s) => s.value);
      } else if (kind === 'magnet') {
        const iron = pick(pool);
        names = shuffle([iron, pick(data(1))]);
        results = names.map((x) => Number(x === iron));
        max = 1;
        unit = '↔';
      } else if (kind === 'shadowTest') {
        const gap = 2 + (row % 6);
        results = shuffle([gap * 2, gap * 3]);
        max = gap * 4;
        q.rows = [
          [t('distance'), ...names],
          ['cm', ...results.map((v) => String((6 * gap * gap) / v))],
        ];
      } else if (kind === 'pour') {
        q.clue = t('pour') + ' ' + a * 10 + ' mL';
        names = [String(a * 10 - 5), String(a * 10), String(a * 10 + 5)];
        results = [a * 10, a * 10];
        max = a * 12;
        unit = 'mL';
        second = t('predict');
      } else if (kind === 'bridge') {
        names = [t('flat'), t('folded')];
        results = [a, a + 3];
        max = a + 4;
        q.clue = t('plan');
        second = t('bridge');
      }
      const winner = results.indexOf(low ? Math.min(...results) : Math.max(...results));
      q.trial = { names, results, unit, max, second, evidence: winner };
      single(names[winner], names);
      if (kind === 'pour') {
        q.trial.evidence = -1;
        write(a * 10);
      }
      if (kind === 'water' && !practice) {
        if (index === 1 || index === 2) {
          q.trial.evidence = -1;
          q.choices = [];
          if (index === 1) write(10 - results[1]);
          else write(...results);
        }
        if (index === 5) {
          q.trial.evidence = -1;
          q.solution = names.filter((_, i) => results[i] >= 5);
        }
      }
    } else if (kind === 'class') {
      const truth = pick(pool),
        falsehood = pick(data(1));
      const extra = shuffle((row % 2 ? pool : data(1)).filter((x) => x !== truth && x !== falsehood))[0];
      q.choices = shuffle([truth, falsehood, extra]);
      q.solution = q.choices.filter((x) => pool.includes(x));
      q.clue = t('choose');
    } else if (kind === 'pair') {
      const pairs = pool.map((x) => x.split(':'));
      const [key, value] = pick(pairs);
      q.clue = key;
      const options = shuffle([...new Set(pairs.map((x) => x[1]))].filter((x) => x !== value)).slice(
        0,
        pace < 0 ? 1 : 2,
      );
      single(value, [value, ...options]);
    } else if (kind === 'order' || kind === 'cycle') {
      const stages = pick(pool).split('>');
      // A journey is ordered whole: leaving a stage out would teach a wrong one.
      // Between those, one stage is hidden between its two neighbours.
      if (kind === 'cycle' && row % 3 > 0) {
        const at = 1 + ((row - Math.floor(row / 3) - 1) % (stages.length - 2));
        q.gap = true;
        q.clue = stages[at - 1] + ' → ? → ' + stages[at + 1];
        single(
          stages[at],
          stages.filter((_, i) => Math.abs(i - at) !== 1),
        );
      } else order(stages);
    } else if (kind === 'scale' || kind === 'profile') {
      const base = kind === 'profile' ? 10 * n() : kind === 'scale' && pool[0] === '°C' ? 20 : 0;
      const mark = 1 + (row % 9);
      q.diagram = [base, mark];
      q.clue = pool[0];
      write(base + mark);
    } else if (kind === 'gap' || kind === 'loss') {
      // Ten seconds of heartbeats at rest is about 12.
      const rest = topic === 's15-03' ? 9 : 0;
      q.rows = [[t('before'), t('after')], (kind === 'loss' ? [c, a] : [a + rest, c + rest]).map(String)];
      q.clue = pool[0];
      write(c - a);
    } else if (kind === 'fold') {
      q.diagram = [1 + (row % 7)];
      write(q.diagram[0] + 1);
    } else if (kind === 'sieve') {
      q.clue = a + ' mm · ' + (a + 2) + ' mm';
      single(
        a + 1 + ' mm',
        [a - 1, a + 1, a + 3].map((v) => v + ' mm'),
      );
    } else if (kind === 'read') {
      const heights = topic === 's07-05' ? [a, b, c] : shuffle([a, b, c]);
      const day = row % 3;
      q.clue = pool[0] + ' · ' + t('day') + ' ' + (day + 1);
      q.rows = [['1', '2', '3'], heights.map(String)];
      write(heights[day]);
    } else if (kind === 'same' || kind === 'change' || kind === 'two') {
      const target = kind === 'two' || (kind === 'change' && topic.endsWith('practice')) ? 0 : row % 3;
      const fields = pool.slice(0, 3);
      const first = fields.map(() => n(1, 4));
      if (topic === 's06-practice') first[0] = 2;
      const vary = (k: number) => first.map((v, i) => String(v + Number(i === k)));
      q.rows = [
        ['', ...fields],
        ['A', ...first.map(String)],
      ];
      if (kind === 'same') {
        q.rows.push([
          'B',
          ...first.map((v, i) =>
            String(v + (i === 0 && topic === 's06-practice' ? 2 : 1) * Number(i !== target)),
          ),
        ]);
        single(fields[target], fields);
      } else if (kind === 'two') {
        const distances = shuffle([a, b]);
        q.rows[0].push(pool[3]);
        q.rows[1].push(String(distances[0]));
        q.rows.push(['B', ...vary(0), String(distances[1])]);
        q.solution = [fields[0], distances[0] > distances[1] ? 'A' : 'B'];
        q.choices = [...shuffle(fields), 'A', 'B'];
        q.clue = t('choose');
      } else {
        const keys = shuffle([0, 1, 2]);
        q.clue = '◆ ' + fields[target];
        keys.forEach((k, i) => q.rows.push([String(i + 1), ...vary(k)]));
        single(String(keys.indexOf(target) + 1), ['1', '2', '3']);
      }
    } else if (kind === 'limit') {
      q.clue = pool[0] + ': ' + t('maximum') + ' ' + b + '\n' + pool[1] + ': ' + t('minimum') + ' ' + b;
      const designs = shuffle([
        [a, c],
        [a, a],
        [c, c],
      ]);
      q.rows = [['', ...pool], ...designs.map((v, i) => [letters[i], ...v.map(String)])];
      single(letters[designs.findIndex(([x, y]) => x <= b && y >= b)], letters);
    } else if (kind === 'build') {
      q.clue = t('countBlocks') + ' ' + pool[0] + ' = ' + (a + b);
      q.choices = shuffle([a, b, b + 1].map(String));
      q.solution = [String(a), String(b)];
      q.diagram = [a + b];
    } else if (kind === 'arrow') {
      q.diagram = [row % 4, 1 + (row % 3)];
      single(['→', '↓', '←', '↑'][row % 4], ['→', '↓', '←', '↑']);
    } else if (kind === 'poles') {
      const i = row % 4;
      const left = i < 2 ? 'N' : 'S',
        right = i % 2 ? 'S' : 'N';
      const magnetA = (left === 'N' ? 'S' : 'N') + ' · ' + left,
        magnetB = right + ' · ' + (right === 'N' ? 'S' : 'N');
      if (row % 8 < 4) q.clue = magnetA + '     |     ' + magnetB;
      else q.rows = [[magnetA[0]], [left], ['↕'], [right], [magnetB.at(-1)!]];
      single(pool[Number(left === right)], pool);
    } else if (kind === 'plant' || kind === 'rocks') {
      const key = row % pool.length;
      if (kind === 'plant') {
        q.diagram = [key];
        single(pool[key], pool);
      } else {
        q.clue = pool[key];
        const options = shuffle([key, (key + 1) % 6, (key + 3) % 6]);
        q.items = options.map((v) => 'rock-' + stones[v]);
        single(letters[options.indexOf(key)], letters);
      }
    } else if (kind === 'count') {
      const symbol = pick(pool);
      q.clue = symbol;
      const total = 1 + (row % 6);
      q.items = shuffle([...Array(total).fill(symbol), ...Array(3).fill(pool[(row + 1) % 3])]);
      write(total);
    } else if (kind === 'kinds' || kind === 'diverse') {
      const list = shuffle(pool);
      if (!seed && !paper) {
        const preferred = preferInterests(
          list,
          (x) => (['frog', 'bird', 'snail'].includes(x) ? ['animals'] : ['nature']),
          { skillId: 'grade2-science' },
        );
        const first = preferred[0];
        list.splice(list.indexOf(first), 1);
        list.unshift(first);
      }
      const size = 2 + (row % 5);
      q.items = shuffle([...list.slice(0, size), list[0], list[1]]);
      if (kind === 'kinds') write(size);
      else {
        const less = shuffle([...list.slice(0, size - 1), ...Array(4).fill(list[0])]);
        const first = row % 2 === 0;
        q.diagram = [first ? q.items.length : less.length];
        q.items = first ? [...q.items, ...less] : [...less, ...q.items];
        single(first ? 'A' : 'B', ['A', 'B']);
      }
    } else if (kind === 'down' || kind === 'shadow') {
      order([c, b, a].map((v) => v + ' ' + pool[0]));
    } else if (kind === 'route') {
      const roads = shuffle(
        [
          [a, pool[0]],
          [a, pool[1]],
          [c, pool[0]],
        ].map((v) => v.map(String)),
      );
      q.clue = t('height') + ' ' + b + ' m';
      q.diagram = [b];
      q.rows = roads.map((v, i) => [letters[i], v[0] + ' m', v[1]]);
      single(letters[roads.findIndex(([x, y]) => Number(x) < b && y === pool[0])], letters);
    } else if (kind === 'signal') {
      q.clue = Array.from({ length: 5 }, (_, i) => pool[((row + 1) >> i) & 1]).join(' ');
      q.choices = pool;
      q.ordered = true;
      q.solution = q.clue.split(' ');
    } else if (['low', 'high', 'sum'].includes(kind)) {
      const two = kind === 'sum',
        reverse = kind === 'low';
      const values = shuffle(
        two
          ? [
              [a, c],
              [b, c - 1 + (b - a === 1 ? 1 : 0)],
            ]
          : [[a], [b], [c]],
      );
      const totals = values.map((v) => v.reduce((x, y) => x + y));
      q.clue = pool[0];
      q.rows = values.map((v, i) => [letters[i], ...v.map(String)]);
      single(
        letters[totals.indexOf(reverse ? Math.min(...totals) : Math.max(...totals))],
        letters.slice(0, values.length),
      );
    } else throw new Error('Unknown science activity ' + kind);
    q.repair =
      index === 3 &&
      pace > 0 &&
      !practice &&
      !paper &&
      !seed &&
      q.kind !== 'class' &&
      !q.trial &&
      !q.numeric &&
      !q.ordered &&
      q.solution.length === 1;
    q.expected = q.solution.join(' · ');
    return q;
  };
}
