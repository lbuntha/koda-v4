import type { Question } from './round';
import { t, list } from './round';

export interface Experiment {
  labels: string[];
  unit: string;
  samples: number[][];
  height?: number;
  lower: boolean;
}
const pilot = [
  [
    [62, 60, 61, 63],
    [34, 36, 35, 33],
  ],
  [
    [41, 43, 42, 40],
    [53, 52, 54, 55],
  ],
  [
    [38, 40, 39, 41],
    [38, 39, 40, 37],
  ],
  [
    [70, 72, 71, 73],
    [51, 52, 53, 50],
  ],
  [
    [29, 31, 30, 32],
    [48, 49, 47, 46],
  ],
];
// Compare the complete three-run record. The fourth run is a new observation, never the key.
export function outcome(test: Experiment) {
  const [a, b] = test.samples.map((r) => r.slice(0, 3));
  const high = Math.min(...a) > Math.max(...b) ? 0 : Math.min(...b) > Math.max(...a) ? 1 : 2;
  return high === 2 ? 2 : test.lower ? 1 - high : high;
}
export function experiment(q: Question, row: number, swap: boolean, practice: boolean) {
  const k = row % 5,
    n = 3 + (row % 7),
    base = 12 + (row % 20);
  const [smooth, rough, w1, w2] = list('strip'),
    materials = list('pickup'),
    sheets = list('barriers'),
    salt = list('mass');
  const higher = (v: number) => [v, v + 2, v + 1, v + 3];
  const fixed = (v: number) => [v, v, v, v];
  const pair = (v: number, w: number) => [higher(v), higher(w)];
  let labels = ['◆', '●'],
    unit = 'cm',
    samples = pair(base + 15, base),
    lower = false,
    height: number | undefined;
  const measure = (name: string) => (q.clue = name);
  switch (q.topic) {
    case 's01-03':
    case 's01-05':
      labels = [smooth, rough];
      height = n;
      if (k % 2) samples.reverse();
      break;
    case 's02-02':
      labels = [n + ' N → ← ' + n + ' N', n + ' N → ← ' + (n - 1) + ' N'];
      samples = [fixed(0), higher(n)];
      q.clue = '1 s';
      break;
    case 's02-03':
      labels = practice ? [w1, w2] : [smooth, rough];
      height = n;
      samples = practice ? pair(base + 9, base) : pilot[k];
      break;
    case 's03-01':
      labels = [materials[0], materials[1 + k]];
      unit = t('count');
      samples = [fixed(n), fixed(0)];
      q.clue = n + ' ×';
      break;
    case 's03-02':
      labels = [k % 2 ? 'S → ← N' : 'N → ← S', k % 3 ? 'N → ← N' : 'S → ← S'];
      samples = [fixed(n), fixed(0)];
      unit = t('count');
      q.clue = n + ' ×';
      break;
    case 's03-03':
      labels = [n + ' mm', n + 8 + ' mm'];
      unit = t('count');
      samples = pair(8, 2);
      break;
    case 's03-05':
      labels = [sheets[k], sheets[(k + 2) % 5]];
      unit = t('count');
      samples = pair(n, n);
      q.clue = '5 mm';
      break;
    case 's04-02':
      labels = [k % 2 ? salt[4] : salt[0], salt[1]];
      unit = 'g';
      samples = [fixed(n), fixed(0)];
      q.clue = n + ' g · 100 mL';
      break;
    case 's04-03':
      labels = [salt[2], salt[3]];
      unit = 'g';
      samples = [fixed(n), fixed(0)];
      q.clue = n + ' g + ' + n + ' g';
      break;
    case 's04-05':
      labels = [n + ' cm', n + 5 + ' cm'];
      unit = 'mL';
      samples = pair(2, 8);
      measure(t('lost') + ' · 1 h · 100 mL');
      break;
    case 's05-02':
      labels = [n + ' cm', 2 * n + ' cm'];
      samples = [fixed(40), fixed(20)];
      measure(list('lamp')[0] + ' ↔ ◼ · ◼ = 4 cm · ' + list('lamp')[0] + ' ↔ | = ' + 10 * n + ' cm');
      break;
    case 's05-03':
      labels = ['Ⅰ', 'Ⅱ'];
      unit = 'Hz';
      samples = pair(100 + n * 10, 60 + n);
      measure('1 s');
      break;
    case 's05-04':
      labels = list('signals');
      unit = t('arrive');
      samples = pair(n + 6, n);
      q.clue = '20 ×';
      if (k % 2) samples.reverse();
      break;
    case 's05-05':
      labels = [sheets[k], sheets[(k + 1) % 5]];
      unit = 'dB';
      lower = true;
      samples = pair(42 + n, 55 + n);
      break;
    case 's08-03':
      labels = ['−' + n, '−' + (n + 8)];
      unit = t('count');
      samples = [fixed(30 - n), fixed(22 - n)];
      measure(t('before') + ' · 30');
      break;
    case 's10-02':
      labels = [n + '°', n + 12 + '°'];
      unit = 'mL';
      samples = pair(base, base + 23);
      measure('100 mL');
      break;
    case 's10-03':
    case 's10-04':
    case 's10-practice':
      labels = [list('soil')[0], list('soil')[1 + (k % 4)]];
      unit = 'g';
      lower = q.topic !== 's10-03';
      samples = pair(20 + n, n);
      measure(t('lost') + ' · 100 mL');
      break;
    case 's11-04':
      labels = [n + ' cm', n + 4 + ' cm'];
      unit = 'mL';
      lower = true;
      samples = pair(base + 7, base - 6);
      measure(t('inside') + ' · 100 mL');
      break;
    case 's12-03':
    case 's12-04':
      labels = list('folds');
      unit = list('parts')[1];
      lower = q.topic === 's12-03';
      measure(t(lower ? 'load' : 'held') + ' · ' + (20 + n) + ' cm');
      samples = pair(n, n + 6);
      break;
    default:
      return false;
  }
  if (swap) {
    labels.reverse();
    samples = [samples[1], samples[0]];
  }
  q.trial = { labels, samples, unit, lower, height };
  q.choices = ['A', 'B', t('same')];
  q.solution = [q.choices[outcome(q.trial)]];
  return true;
}
