import type { RoundQuestion } from '../kit/early';
import { createMixer } from '../kit/early/mixer';
import { seededRandom } from '../kit/round/answerChoices';
import { adaptRange, type Pace } from '../kit/round/pace';
import { preferInterests } from '../kit/round/interests';
import { skillLocales } from '../kit/i18n';
import { experiment, type Experiment } from './trials';
export const { t } = skillLocales('grade3-science');
export const list = (key: string) => t(key).split(';');
interface Setup {
  mode?: string;
  practice?: boolean;
  modes?: string[];
  seed?: string;
  questionsPerRound?: number;
}
export interface Params extends Setup {
  question?: Setup;
}
export interface Question extends RoundQuestion {
  topic: string;
  prompt: string;
  tip: string;
  pic: string;
  clue: string;
  rows: string[][];
  choices: string[];
  solution: string[];
  trial?: Experiment;
  numeric?: boolean;
  ordered?: boolean;
  bars?: number[];
  pictures?: string[];
  plot?: number[];
}
const recent = createMixer();
const pics = [
  'car',
  'car',
  'magnet',
  'cup-glass',
  'lamp-on',
  'butterfly',
  'seedling',
  'pond',
  'rock',
  'river',
  'rain',
  'book',
];
const abc = ['A', 'B', 'C'];
export function deck(params: Params, paper = false) {
  const { mode = 's01-01', practice, seed, modes = [] } = { ...params, ...params.question };
  const offset = seed
    ? Math.floor(seededRandom(seed)() * 60)
    : recent.pick(
        mode,
        Array.from({ length: 60 }, (_, i) => i),
      );
  return (index: number, pace: Pace = 0): Question => {
    const i = Math.max(0, index - 1);
    const topic = practice && index !== 8 ? (modes[i % 4] ?? mode.slice(0, 4) + '0' + ((i % 4) + 1)) : mode;
    const row = offset + (practice ? 30 + Math.floor(i / 4) : index);
    const { shuffle, random } = seed ? createMixer(seededRandom([seed, topic, index].join('/'))) : recent;
    const q: Question = {
      id: [mode, topic, index, row].join('/'),
      taskKind: topic,
      topic,
      pic: pics[Number(topic.slice(1, 3)) - 1],
      prompt: t('lessons.' + topic + '.audioPrompt'),
      tip: t('lessons.' + topic + '.kidTip'),
      rows: [],
      clue: '',
      solution: [],
      choices: [],
    };
    const [lo, hi] = adaptRange([4, 19], pace, !!seed || !!practice || paper);
    const n = lo + (row % (hi - lo + 1)),
      b = n + 2 + (row % 4),
      c = b + 3 + (row % 5),
      k = row % 5;
    const choose = (values: string[], answer: string) => {
      q.choices = shuffle(values);
      q.solution = [answer];
    };
    const number = (...nums: number[]) => {
      q.numeric = true;
      q.solution = nums.map(String);
    };
    const order = (values: string[]) => {
      q.solution = values;
      q.ordered = true;
      q.choices = shuffle(values);
      if (q.choices.join() === values.join()) q.choices.push(q.choices.shift()!);
    };
    const table = (values: number[][], units: string) => {
      q.clue = units;
      q.rows = values.map((vs, j) => [abc[j], ...vs.map(String)]);
    };
    const pick = (key: string) => list(key)[k];
    const unit = list('parts'),
      time = list('period');
    const sizes = shuffle([n, b, c]);
    const food = list('food'),
      chains = [
        [0, 1, 2],
        [0, 3, 4],
        [5, 6, 7],
        [8, 9, 10],
        [11, 12, 13],
      ];
    const stages = list('stages'),
      cycles = [
        [0, 1, 2, 3],
        [0, 4, 5],
        [0, 6, 7, 8],
        [0, 9, 10],
        [0, 11, 12],
      ];
    const names = cycles[k].map((j) => stages[j]);
    const dates = names.map((_, j) => n + j * (3 + k));
    const label = (v: number, u: string) => v + ' ' + u;
    const maxRow = (vs: number[]) => choose(abc, abc[vs.indexOf(Math.max(...vs))]);
    const stones = [
      'grey-spots',
      'pink-spots',
      'grey-stripes',
      'red-stripes',
      'smooth-black',
      'smooth-white',
    ];
    if (!experiment(q, row, random() < 0.5, !!practice)) {
      switch (topic) {
        case 's01-01':
          q.clue = pick('tools');
          q.pic = ['pencil-big', 'clock', 'seesaw', 'cup', 'sun'][k];
          choose(list('tasks'), pick('tasks'));
          break;
        case 's01-02':
        case 's01-practice':
          q.clue = t('height') + ' · cm';
          q.rows = [
            [list('strip')[0], String(b)],
            [list('strip')[1], '?'],
          ];
          number(b);
          break;
        case 's01-04': {
          const vs = shuffle([n, n + 1, n + 2, c + 10]);
          q.clue = vs.join(' · ') + ' cm';
          choose(vs.map(String), String(c + 10));
          break;
        }
        case 's02-01':
        case 's02-04':
        case 's04-01':
        case 's07-04':
        case 's08-04':
          table(
            sizes.map((v) => [v]),
            topic === 's04-01'
              ? 'mL'
              : topic === 's07-04'
                ? t('count') + ' · 1 min'
                : topic === 's08-04'
                  ? t('after') + ' / 50'
                  : 'cm · ' + n + ' s',
          );
          if (topic === 's02-04') number(c);
          else maxRow(sizes);
          if (topic === 's07-04') q.pic = 'seed';
          break;
        case 's02-05': {
          const j = 1 + (row % 4);
          q.clue = j + ' s · cm';
          q.rows = Array.from({ length: 4 }, (_, x) => [x + 1 + ' s', (x + 1) * n + ' cm']);
          q.plot = [n, n * 2, n * 3, n * 4];
          q.choices = q.plot.map(String);
          q.solution = [String(j * n)];
          break;
        }
        case 's02-practice':
        case 's03-practice': {
          const magnet = topic === 's03-practice';
          const arr = shuffle(
            magnet
              ? [
                  [b, b + 1, c],
                  [n, c, c],
                  [b, b - 1, b],
                ]
              : [
                  [n, n + 1, n],
                  [b, b + 1, b],
                  [c, c, c + 1],
                ],
          );
          table(arr, magnet ? '≥ ' + b + ' g' : 'cm');
          choose(abc, abc[arr.findIndex((v) => (magnet ? v.every((x) => x >= b) : Math.max(...v) < b))]);
          break;
        }
        case 's03-04':
          table(
            sizes.map((v) => [v]),
            'g · ≥ ' + (b + 1),
          );
          maxRow(sizes);
          break;
        case 's04-04':
          table(
            sizes.map((v) => [c, v]),
            t('before') + ' → ' + t('after') + ' · g',
          );
          maxRow(sizes);
          break;
        case 's04-practice':
          q.clue = label(n, 'g') + ' + ' + label(b, 'g');
          order(list('recover'));
          break;
        case 's05-01':
          q.clue = pick('objects');
          order([pick('lamp'), q.clue, t('eye')]);
          q.pic = ['book', 'leaf', 'ball', 'cup', 'rock'][k];
          break;
        case 's05-practice': {
          const signals = list('signals'),
            first = row % 2;
          q.rows = [
            ['', ...signals],
            ['1', String(first ? n : c), String(first ? c : n)],
            ['2', String(first ? c : n), String(first ? n : c)],
          ];
          q.clue = t('arrive') + ' / ' + (c + 1);
          order([signals[first], signals[1 - first]]);
          break;
        }
        case 's06-01':
        case 's06-03': {
          const second = cycles[(k + 1) % 5].map((j) => stages[j]),
            shared = topic === 's06-03';
          q.rows = [names, second];
          const unique = names[1],
            outside = stages.filter((v) => !names.includes(v) && !second.includes(v));
          if (shared && row % 2 === 0) {
            // Records may show only part of a cycle. Match a shared stage other than the egg.
            q.rows = [names.slice(0, 2), names.slice(1)];
            choose(names, names[1]);
          } else
            choose(
              [names[0], unique, shared ? second[1] : outside[row % outside.length]],
              shared ? names[0] : unique,
            );
          break;
        }
        case 's06-02':
          q.pic = 'flower';
          q.clue = pick('plants');
          order(list('seed'));
          break;
        case 's06-04':
        case 's06-practice': {
          const missing = 1 + (row % (names.length - 2));
          q.rows = shuffle(names.map((v, j) => [t('day') + ' ' + dates[j], v]));
          if (topic === 's06-04') {
            q.clue = names.map((v, j) => (j === missing ? '?' : v)).join(' → ');
            choose(names, names[missing]);
          } else order(names);
          break;
        }
        case 's06-05':
          q.rows = [
            [names[0], t('day') + ' ' + dates[0]],
            [names.at(-1)!, t('day') + ' ' + dates.at(-1)!],
          ];
          number(dates.at(-1)! - dates[0]);
          break;
        case 's07-01':
          table(
            sizes.map((v) => [v]),
            'cm',
          );
          number(c - n);
          break;
        case 's07-02': {
          const j = row % 3,
            sh = list('shapes'),
            traits = list('traits');
          q.rows = [
            ['', ...list('parent')],
            ...[sh[0], sh[2], n + ' cm'].map((v, x) => [
              traits[x],
              v,
              x === j ? v : [sh[1], sh[3], b + ' cm'][x],
            ]),
          ];
          choose(traits, traits[j]);
          break;
        }
        case 's07-03': {
          const j = row % 3,
            vars = list('growth');
          q.rows = [
            ['', 'A', 'B'],
            ...vars.map((v, x) => [
              v,
              String(x === 2 ? 24 : n),
              String((x === 2 ? 24 : n) + (x === j ? 2 : 0)),
            ]),
          ];
          choose(vars, vars[j]);
          break;
        }
        case 's07-05':
          table(
            sizes.map((v) => [v]),
            t('all') + ' ≥ ' + b + ' cm',
          );
          choose(abc, abc[sizes.indexOf(n)]);
          break;
        case 's07-practice': {
          const vs = shuffle([n, c]);
          q.clue = list('growth')[0];
          q.rows = vs.map((v, x) => [x + 3 + ' h', v + ' cm']);
          choose(
            q.rows.map((r) => r[0]),
            q.rows[vs.indexOf(c)][0],
          );
          break;
        }
        case 's08-01': {
          const path = chains[k].map((x) => food[x]);
          q.rows = shuffle([
            [path[2], t('eats'), path[1]],
            [path[1], t('eats'), path[0]],
          ]);
          order(path);
          break;
        }
        case 's08-02': {
          const path = [
            [0, 1, 3],
            [5, 6, 13],
            [11, 12, 3],
            [6, 7, 2],
            [3, 4, 13],
          ][k].map((x) => food[x]);
          q.rows = [
            [path[1], t('eats'), path[0]],
            [path[2], t('eats'), path[0]],
          ];
          choose(path, path[0]);
          break;
        }
        case 's08-05':
          q.clue = c + ' → ' + n;
          q.choices = shuffle(list('decline'));
          q.solution = list('decline').slice(0, 2);
          break;
        case 's08-practice':
          q.clue = t('source');
          q.rows = [
            [t('before'), String(n)],
            [t('new'), String(b)],
          ];
          number(n + b);
          break;
        case 's09-01': {
          const ids = shuffle(stones.map((_, j) => j)).slice(0, 3);
          q.pictures = ids.map((j) => 'rock-' + stones[j]);
          const j = row % 3;
          q.clue = list('rocks')[ids[j]];
          choose(abc, abc[j]);
          break;
        }
        case 's09-03': {
          const layers = shuffle(['A', 'B', 'C', 'D', 'E']).slice(0, 3);
          q.clue = t('top');
          q.rows = layers.map((v) => [v]);
          order([...layers].reverse());
          break;
        }
        case 's09-02':
        case 's09-04':
        case 's09-05':
        case 's09-practice': {
          const fossils = list('fossil'),
            j = topic === 's09-02' ? 0 : topic === 's09-05' ? 6 : 3;
          fossils[0] = pick('remains');
          fossils[3] = pick('sediment');
          fossils[6] = pick('missing');
          q.clue = String(n) + ' m';
          if (topic === 's09-practice') {
            q.solution = [fossils[3], fossils[9]];
            q.choices = shuffle([...q.solution, fossils[4], fossils[5]]);
          } else choose(fossils.slice(j, j + 3), fossils[j]);
          break;
        }
        case 's10-01':
          q.clue = label(n, 'mL');
          order(list('water'));
          break;
        case 's10-05': {
          const route = list('river').slice(row % 3, (row % 3) + 3);
          q.rows = shuffle([
            [route[0], '→', route[1]],
            [route[1], '→', route[2]],
          ]);
          order(route);
          break;
        }
        case 's11-01': {
          const j = row % 7;
          const week = shuffle(Array.from({ length: 7 }, (_, x) => x + n));
          q.clue = t('day') + ' ' + (j + 1) + ' · mm';
          q.rows = [week.map((_, x) => String(x + 1)), week.map((v, x) => (x === j ? '?' : String(v)))];
          q.bars = week;
          number(week[j]);
          break;
        }
        case 's11-02':
        case 's11-practice':
          q.bars = sizes;
          q.rows = sizes.map((v, j) => [time[0] + ' ' + (k + j + 1), v + ' mm']);
          q.clue = topic === 's11-practice' ? t('average') + ' · 30 ' + time[1] : 'mm';
          choose(
            q.rows.map((r) => r[0]),
            q.rows[sizes.indexOf(topic === 's11-02' ? c : n)][0],
          );
          break;
        case 's11-03': {
          const periods = [30 + k + ' ' + time[1], n + ' ' + time[2], n + ' ' + time[3]];
          q.rows = shuffle(periods.map((v, j) => [v, t('average') + ' ' + (22 + j) + ' °C']));
          choose(periods, periods[0]);
          break;
        }
        case 's11-05': {
          const start = row % 2 ? b - 1 : b + 1;
          q.rows = [
            ['A', n + ' – ' + b + ' mm'],
            ['B', start + ' – ' + c + ' mm'],
          ];
          const yn = list('yn');
          choose(yn, yn[Number(start > b)]);
          break;
        }
        case 's12-01':
          q.clue = unit[1] + ' · ' + n + ' + ' + b;
          number(n + b);
          break;
        case 's12-02':
        case 's12-practice':
        case 's12-05': {
          const trade = topic === 's12-05';
          const designs = shuffle([
            [n, n],
            [b, b],
            [c, c],
          ]);
          table(
            designs,
            trade
              ? 'A ↔ B'
              : unit[2] + ' ≤ ' + b + (topic === 's12-practice' ? ' · ' + unit[3] + ' ≥ ' + b : ''),
          );
          if (trade) {
            designs.pop();
            q.rows.pop();
            choose(['A', 'B'], designs[0][0] > designs[1][0] ? 'A' : 'B');
          } else choose(abc, abc[designs.findIndex((v) => v[0] === b)]);
          q.rows.unshift(['', unit[0], unit[1]]);
          break;
        }
        default:
          throw Error('Unknown science question ' + topic);
      }
    }
    if (topic.startsWith('s06') && topic !== 's06-02')
      q.pic = ['butterfly', 'grass', 'frog', 'egg', 'duck'][k];
    if (topic === 's05-03' || topic === 's05-05') q.pic = 'drum';
    if (topic === 's07-01' && !paper && !seed)
      q.pic = preferInterests(
        ['seedling', 'tree-small'],
        (x) => (x === 'seedling' ? ['nature'] : ['places']),
        { skillId: 'grade3-science' },
      )[0];
    q.expected = q.solution.join(q.ordered ? ' → ' : ' · ');
    return q;
  };
}
