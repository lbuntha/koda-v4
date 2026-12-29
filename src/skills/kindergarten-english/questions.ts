import { createMixer, type Mixer } from '../kit/early/mixer';
import { bank, type Example } from './examples';
import { KEY_WORD } from './words';
import words from './locales/en.json';

export interface Settings {
  mode?: string;
  practice?: boolean;
  modes?: string[];
  questionsPerRound?: number;
}
export interface Params extends Settings {
  question?: Settings;
}
export interface Question extends Example {
  id: string;
  mode: string;
  taskKind: string;
  expected: string;
  /** Cards to choose from, or tiles to build with, mixed up. */
  choices: string[];
}

/** Lessons where the child drags the thing to where it belongs. */
export const hands = ['partners', 'belong'];
/** The child reads these: hearing a card would give the answer away. */
export const quiet = [
  'names', 'partners', 'alike', 'vowels', 'wordends', 'sounds1', 'sounds2', 'sight', 'insentence', 'plural', 'match', 'cover', 'readi', 'capital',
];

const names: Record<string, string> = { '@yes': 'Yes', '@no': 'No' };
/** What a card is called: for the listen button and for screen readers. */
export function label(card: string): string {
  const [body, name] = card.split('|');
  if (name) return name;
  if (names[body]) return names[body];
  const text = body.replace(/^@\w+:/, '');
  if (body.startsWith('@p:')) {
    const [thing, spot, base] = text.split(',');
    return `The ${thing} is ${spot} the ${base}.`;
  }
  if (body.startsWith('@b:')) return text.split(',')[1];
  if (body.startsWith('@s:')) return text;
  if (body.startsWith('@many:')) return text.split(',')[0];
  return text.charAt(0).toUpperCase() + text.slice(1).replaceAll('-', ' ');
}
/** "B, as in ball." A voice cannot say a bare b; a recording can. */
export const sound = (letter: string) => (KEY_WORD[letter] ? `${letter.toUpperCase()}, as in ${KEY_WORD[letter]}.` : '');
export const spoken = (q: Example) => (q.story ? `${q.story} ${q.prompt}` : q.prompt);
/** What stays on screen when the full sentence would show the very word to listen for. */
const LISTEN: Record<string, string> = {
  names: 'Find the letter you hear.',
  alike: 'Find the letter you hear.',
  sounds1: 'Which letter makes the first sound?',
  sounds2: 'Which letter makes the first sound?',
  shortai: 'Which letter goes in the middle?',
  shortou: 'Which letter goes in the middle?',
  shorte: 'Which letter goes in the middle?',
  spell: 'Build the word you hear.',
  buildsight: 'Build the word you hear.',
  changefirst: 'Change the word. Which letter goes first?',
  sight: 'Find the word you hear.',
  insentence: 'Tap the word you hear.',
  startblend: 'Finish the word. Listen to the start.',
  endblend: 'Finish the word. Listen to the end.',
  double: 'Finish the word.',
  order: 'Put the words in order.',
};
/** With the sound off, the whole sentence is written out. */
export function onScreen(q: Question, sound: boolean) {
  if (!sound) return spoken(q);
  if (q.mode === 'changeother') return 'Change the word. ' + q.prompt.split('. ')[1];
  if (q.prompt.startsWith('Finish the word')) return LISTEN[q.mode] ?? LISTEN.double;
  return LISTEN[q.mode] ?? q.prompt;
}
export const praise = (q: Example) => q.after ?? label(q.answer);
const mix = createMixer();
export function deck(params: Params, m: Mixer = mix) {
  const config = { ...params, ...params.question };
  const practice = !!config.practice;
  const mode = config.mode ?? config.modes?.[0] ?? 'names';
  const modes = config.modes ?? [mode];
  const total = config.questionsPerRound ?? (practice ? 5 : 3);
  const cache = new Map<number, Question>();
  // Drawn when first asked for: StrictMode makes the round twice and keeps one.
  let topics: string[] | undefined;
  function build(index: number): Question {
    const old = cache.get(index);
    if (old) return old;
    topics ??= practice ? m.shuffle(Array.from({ length: total }, () => m.pick('mix:' + modes[0], modes, modes.length - 1))) : [mode];
    const topic = index === 0 ? mode : topics[(index - 1) % topics.length];
    const item = index === 0 ? bank[topic][0] : m.pick(topic, bank[topic].slice(1), Math.min(total, bank[topic].length - 2));
    const pool = item.kind === 'build' ? [...item.fill!, ...item.others] : item.kind === 'place' ? [item.answer.split(',')[0], ...item.others] : item.kind === 'count' ? [] : [item.answer, ...item.others];
    let choices = item.row ?? m.shuffle(pool);
    // Tiles that already lie in order would make a sentence with no thinking.
    if (item.kind === 'build' && item.fill!.length > 2) for (let i = 0; i < 9 && choices.join() === pool.join(); i++) choices = m.shuffle(pool);
    const q: Question = { ...item, mode: topic, taskKind: topic, id: `${topic}-${index}`, choices, expected: item.kind === 'tap' ? label(item.answer) : item.answer };
    cache.set(index, q);
    return q;
  }
  return { build, total, practice, demonstration: () => build(0) };
}

/** Every sentence Koda can say here, for the owner to record. */
export function lines(): string[] {
  const said = new Set<string>([words.watch, words.yourTurn]);
  for (const [mode, list] of Object.entries(bank))
    for (const q of list) {
      said.add(spoken(q));
      said.add(praise(q));
      if (q.kind === 'tap' && !quiet.includes(mode)) for (const card of [q.answer, ...q.others]) said.add(label(card));
      if (q.subject && !q.subject.startsWith('@')) said.add(label(q.subject));
    }
  for (const letter of Object.keys(KEY_WORD)) said.add(sound(letter));
  return [...said].filter(Boolean);
}
export { bank };
