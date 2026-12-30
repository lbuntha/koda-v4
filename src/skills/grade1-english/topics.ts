import { createMixer, type Mixer } from '../kit/early/mixer';
import type { RoundQuestion } from '../kit/round/useSkillRound';
import { language } from './language';
import type { Row, Topic } from './rows';
import { sounds } from './sounds';

/* Turns a topic's table into questions. The tables are in `sounds.ts` and `language.ts`. */
export const units = { ...sounds, ...language };
/** Every lesson by `unit-topic`, the name it has in lessons.json. */
export const topics: Readonly<Record<string, Topic>> = Object.fromEntries(
  Object.entries(units).flatMap(([unit, [, list]]) => Object.entries(list).map(([id, topic]) => [`${unit}-${id}`, topic])),
);
interface Setup {
  topic?: string;
  topics?: string[];
  practice?: boolean;
  questionsPerRound?: number;
}
export interface Params extends Setup {
  question?: Setup;
}
export interface Question extends RoundQuestion {
  name: string;
  topic: Topic;
  row: Row;
  prompt: string;
  expected: string;
  cards: readonly string[];
  /** What the answer holds at the start: empty places, or Koda's mistake. */
  initial: readonly string[];
  fix: boolean;
}

export const say = {
  watch: 'Watch me.',
  turn: 'Your turn!',
  fix: 'Oops! I made a mistake. Can you fix it?',
  fixed: 'You fixed it! Thank you for helping me.',
  keep: 'You kept trying and got it!',
  pick: 'You found it!',
  build: 'You put it together!',
  sort: 'You sorted them all!',
  count: 'You counted them all!',
  make: 'That is your own idea. Now try writing it on paper!',
} as const;
export const ui = {
  help: 'Help',
  replay: 'Watch again',
  undo: 'Undo',
  check: 'Check',
  listen: 'Listen',
  add: 'Add a dot',
  takeOut: 'Tap the wrong part to take it out. Then put in a new one.',
  change: 'Tap a different answer.',
  undoDots: 'Add a dot, or use Undo.',
} as const;

/** Words whose picture has another name. */
const PICTURE: Readonly<Record<string, string>> = {
  snake: 'snake-big',
  tree: 'tree-big',
  carrot: 'carrot-big',
  pencil: 'pencil-big',
  ladder: 'ladder-big',
};
/** A picture card is `*name`, `*name:Its name`, `*one+two` or `*one>two`. */
export function face(card: string): { pictures: string[]; steps: boolean; text: string } {
  if (!card.startsWith('*')) return { pictures: [], steps: false, text: card };
  const [names, text = ''] = card.slice(1).split(':');
  return { pictures: names.split(/[+>]/).map((name) => PICTURE[name] ?? name), steps: names.includes('>'), text };
}
/** The words for a card: its own, or the names of its pictures. */
export function nameOf(card: string): string {
  const { pictures, text } = face(card);
  return text || pictures.map((p) => p.replace(/-(big|orange|blue|stilts|on)$/, '').replace(/-/g, ' ')).join(' and ');
}
/** A name said by itself, with its stop, so a word is recorded once. */
export const spoken = (card: string) => {
  const name = nameOf(card);
  return /[.?!…]$/.test(name) ? name : name + '.';
};
export const same = (a: readonly string[], b: readonly string[]) => a.length === b.length && a.every((x, i) => x === b[i]);
export const right = (q: Pick<Question, 'topic' | 'row'>, parts: readonly string[]) =>
  q.topic.kind === 'make' ? parts.every(Boolean) : [q.row.answer, ...(q.row.accept ?? [])].some((a) => same(a, parts));
/** The choices for one part of the answer. */
export const choicesFor = (q: Question, at: number) => (q.topic.kind === 'make' ? q.row.parts![at] : q.cards);

/** A mistake a child could make: one part wrong, or two the wrong way round. */
function slip(topic: Topic, row: Row, i: number): string[] {
  const { answer, cards } = row;
  const wrong = [...answer];
  const others = cards.filter((c) => !answer.includes(c));
  const at = i % answer.length;
  if (topic.kind === 'count') return answer.length > 2 && i % 2 ? answer.slice(1) : [...answer, 'dot'];
  if (topic.kind === 'sort') wrong[at] = cards.find((c) => c !== answer[at])!;
  else if (topic.kind === 'pick') wrong[0] = others[i % others.length];
  else if (others.length) wrong[at] = others[i % others.length];
  else [wrong[at], wrong[(at + 1) % wrong.length]] = [wrong[(at + 1) % wrong.length], wrong[at]];
  return wrong;
}
export function make(name: string, i: number, fix: boolean, mix: Mixer): Question {
  const topic = topics[name];
  const row = topic.rows[i];
  const { kind } = topic;
  const wrong = fix && kind !== 'make';
  const blank = kind === 'count' ? [] : row.answer.map(() => '');
  // An order already in place would answer itself.
  let cards: readonly string[] = row.cards;
  if (kind === 'pick' || kind === 'build')
    do cards = mix.shuffle(row.cards);
    while (kind === 'build' && same(cards.slice(0, row.answer.length), row.answer));
  return {
    id: `${name}-${i}${wrong ? '-fix' : ''}`,
    taskKind: (wrong ? 'fix-' : '') + name,
    name,
    topic,
    row,
    cards,
    fix: wrong,
    prompt: (wrong ? say.fix + ' ' : '') + (row.ask ?? topic.ask),
    expected: row.answer.map(nameOf).join(topic.letters ? '' : ', '),
    initial: wrong ? slip(topic, row, i) : blank,
  };
}
/** What a row says besides its question. In a lesson that is not about reading, that is also the line on screen, with a rest at the gap. */
const words = ({ topic, row }: Pick<Question, 'topic' | 'row'>): string[] =>
  row.say ?? (topic.hear ? (row.see ?? []).filter((s) => !s.startsWith('*')).map((s) => spoken(s.replace('___', '...'))) : []);
/** What the Listen button says: the story, then the words. */
export const heardIn = (q: Pick<Question, 'topic' | 'row'>): string[] => [...(q.row.story ?? []), ...words(q)];
/** What Koda says for a question, one recording after another. */
export const speech = (q: Question): string[] => [...(q.row.story ?? []), ...(q.fix ? [say.fix] : []), q.row.ask ?? q.topic.ask, ...words(q)];
export const demo = (name: string) =>
  make(
    name,
    0,
    false,
    createMixer(() => 0.4),
  );

const mixer = createMixer();
export function deck(params: Params, mix = mixer) {
  const setup = { ...params, ...params.question };
  const list = setup.practice ? mix.shuffle(setup.topics ?? []) : [setup.topic ?? 'hear-rhyme'];
  const cards = new Map<number, Question>();
  return (index: number) => {
    if (index === 1 && cards.size > 1) cards.clear();
    if (cards.has(index)) return cards.get(index)!;
    const name = list[(index - 1) % list.length];
    const rows = topics[name].rows.map((_, i) => i).slice(1);
    const q = make(name, mix.pick(name, rows, Math.min(6, rows.length - 1)), !setup.practice && index === 3, mix);
    cards.set(index, q);
    return q;
  };
}
/** Every line, once. What the child must read alone is never in it. */
export function voiceLines() {
  const lines = new Set<string>(Object.values(say));
  for (const [name, topic] of Object.entries(topics)) {
    lines.add(topic.help);
    topic.rows.forEach((row, i) => {
      speech(make(name, i, false, createMixer())).forEach((line) => lines.add(line));
      if (topic.hear) [...row.cards, ...(row.parts?.flat() ?? [])].forEach((card) => card !== 'dot' && lines.add(spoken(card)));
    });
  }
  return [...lines].map((text) => ({ text, base: text }));
}
