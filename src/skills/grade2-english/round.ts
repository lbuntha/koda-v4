import type { Pace, RoundQuestion } from '../kit';
import { seededRandom } from '../kit/round/answerChoices';
import { createMixer } from '../kit/early/mixer';
import { type Bank, type Card } from './cards';
import { words } from './words';
import { reading } from './reading';
import { information } from './information';
import { grammar } from './grammar';
import { writing } from './writing';
import { challenges } from './challenges';

export const bank: Bank = { ...words, ...reading, ...information, ...grammar, ...writing };
export interface Setup {
  mode?: string;
  modes?: string[];
  questionsPerRound?: number;
  seed?: string;
  practice?: boolean;
  finishEarly?: boolean;
}
export interface Params extends Setup {
  question?: Setup;
}
export const setupOf = (p: Params) => ({ ...p, ...p.question });
export interface Question extends Card, RoundQuestion {
  topic: string;
  source: string;
  repair: boolean;
  challenge: boolean;
}
export interface Response {
  selected: string[];
  typed: string;
  shared: boolean;
  /** Local only, never serialize as an answer. */
  draft?: string;
}
export const blank = (): Response => ({ selected: [], typed: '', shared: false });
export const numberNeeded = (q: Card) => q.answer.length - Number(q.mode === 'spell');
export function ready(q: Card, r: Response) {
  return (
    r.selected.length === numberNeeded(q) &&
    (q.mode !== 'spell' || Boolean(r.typed.trim())) &&
    (!q.write || r.shared)
  );
}
export function select(q: Card, selected: string[], tile: string) {
  if (selected.includes(tile)) return selected.filter((s) => s !== tile);
  if (numberNeeded(q) === 1) return [tile];
  return [...selected, tile].slice(-numberNeeded(q));
}
const normalize = (text: string) => text.trim().replace(/\s+/g, ' ').replace(/[’‘]/g, "'");
export function correct(q: Question, r: Response) {
  if (!ready(q, r) || new Set(r.selected).size !== r.selected.length) return false;
  if (q.mode === 'spell') {
    const strict = q.topic.startsWith('e15') || ['e12-06', 'e14-05'].includes(q.topic);
    const match = (s: string) => (strict ? normalize(s) : normalize(s).toLowerCase());
    if (match(r.typed) !== match(q.answer[0])) return false;
  }
  const goal = q.answer.slice(+(q.mode === 'spell'));
  return goal.every((v, i) => (q.mode === 'order' ? v === r.selected[i] : r.selected.includes(v)));
}
export const solution = (q: Card): Response => ({
  selected: q.answer.slice(Number(q.mode === 'spell')),
  typed: q.mode === 'spell' ? q.answer[0] : '',
  shared: true,
});
export function initial(q: Question): Response {
  if (!q.repair) return blank();
  return { ...blank(), selected: [q.choices.find((v) => !q.answer.includes(v))!, ...q.answer.slice(1)] };
}

const recent = createMixer();
let nextPassageSet = 0;
// A deck lives for a mounted round. Practice slots draw from their own reserve.
export function deck(params: Params, paper = false) {
  const { mode = 'e09-03', practice, modes = [], seed } = setupOf(params);
  const mix = seed ? createMixer(seededRandom(seed)) : recent;
  const pilot = mode === 'e09-03' && !seed && !paper;
  const seen = new Set<number>();
  let offset = 0;
  return (index: number, pace: Pace = 0): Question => {
    const demo = index === 0;
    const challenge = !!practice && index === 8;
    const topic = practice && !demo ? modes[(index - 1) % modes.length] : practice ? modes[0] : mode;
    const pool = challenge ? challenges[mode.slice(0, 3)] : bank[topic];
    const local = seed ? createMixer(seededRandom(`${seed}/${topic}/${index}`)) : mix;
    // The evidence pilot has two five-item forms, reserved checks and paper passages.
    const count = topic === 'e09-03' && !practice ? 10 : pool.length - 3;
    if (index === 1) {
      seen.clear();
      offset = pilot ? nextPassageSet++ % 2 : Math.floor(mix.random() * count);
    }
    let row = 0;
    if (challenge)
      row = local.pick(
        mode,
        pool.map((_, i) => i),
      );
    else if (practice && !demo)
      row = pool.length - 2 + ((Math.floor((index - 1) / modes.length) + (seed ? 0 : offset)) % 2);
    else if (!demo) {
      if (paper && topic === 'e09-03' && !practice) row = 15 + ((index - 1) % 10);
      else if (pilot) row = 1 + ((index - 1) % 5) + (offset % 2) * 5;
      else if (seed || paper) row = 1 + ((index - 1 + offset) % count);
      else {
        const available = pool
          .map((_, i) => i)
          .slice(1, -2)
          .filter((i) => !seen.has(i));
        // A harder round changes the amount of reading within the same objective.
        const byLength = available.sort((a, b) => pool[a].page.length - pool[b].page.length);
        const half = Math.ceil(byLength.length / 2);
        const candidates = pace === 0 ? available : pace < 0 ? byLength.slice(0, half) : byLength.slice(-half);
        row = local.pick(mode, candidates, 4);
      }
      seen.add(row);
    }
    const card = pool[row];
    const canRepair =
      !card.write && (card.mode === 'mark' || (card.mode === 'pick' && card.choices.length > 2));
    const repair =
      !practice &&
      !paper &&
      !seed &&
      index === 3 &&
      pace >= 0 &&
      canRepair &&
      card.choices.length > card.answer.length;
    let choices = card.choices;
    // Reading passages stay in order. Independent labels, words and scrambled sentences move.
    const passage =
      card.mode === 'mark' &&
      [
        'e02-06',
        'e07-02',
        'e07-06',
        'e08-02',
        'e08-04',
        'e08-05',
        'e09-03',
        'e09-04',
        'e13-01',
        'e14-02',
      ].includes(topic);
    if (!passage && !(challenge && ['e07-practice', 'e09-practice'].includes(mode))) {
      choices = local.shuffle(choices);
      if (card.mode === 'order' && choices.every((v, i) => v === card.answer[i]))
        choices.push(choices.shift()!);
    }
    if (card.branches) {
      // Keep diagram labels together and randomize the proof separately.
      choices = ['A', 'B', ...choices.filter((v) => v !== 'A' && v !== 'B')];
    }
    return {
      ...card,
      choices,
      topic,
      repair,
      challenge,
      source: (challenge ? mode.slice(0, 3) : topic) + '.' + (row + 1),
      id: `${mode}/${topic}/${index}/${row}`,
      taskKind: challenge ? mode : topic,
      expected: card.answer.join(' · '),
    };
  };
}
