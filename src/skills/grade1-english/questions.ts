import { createMixer, type Mixer } from '../kit/early/mixer';
import type { RoundQuestion } from '../kit/round/useSkillRound';

export type Mode = 'build' | 'repair' | 'read';
interface Setup {
  mode?: Mode;
  modes?: Mode[];
  practice?: boolean;
  questionsPerRound?: number;
}
export interface Params extends Setup {
  question?: Setup;
}
export interface Question extends RoundQuestion {
  mode: Mode;
  prompt: string;
  spoken: string;
  clue: string;
  expected: string;
  passage?: string;
  target: string[];
  bank: string[];
  initial: string[];
  fix: boolean;
  how: string;
  praise: string;
}

// A word that differs in just one sound, and a clue usable without audio.
// Row zero is reserved for showing how to do it.
export const words = [
  ['cat', 'cot', 'A pet that says meow.'],
  ['hat', 'hit', 'You wear it on your head. It rhymes with cat.'],
  ['bag', 'bat', 'You can pack your books in it.'],
  ['fan', 'van', 'It spins to blow cool air.'],
  ['map', 'mop', 'It shows roads and places.'],
  ['pan', 'pin', 'You can fry an egg in it.'],
  ['van', 'fan', 'A road vehicle with room for lots of people.'],
  ['cap', 'cup', 'You wear it on your head. It rhymes with map.'],
  ['ham', 'hat', 'A sandwich meat that rhymes with jam.'],
  ['can', 'cat', 'A metal container for soup.'],
  ['bat', 'bag', 'An animal with wings that sleeps upside down.'],
] as const;

// Who to follow, their object, the other character and their object.
export const stories = [
  ['Sam', 'red bag', 'Kim', 'blue hat'],
  ['Ben', 'big box', 'Meg', 'small cup'],
  ['Tom', 'green cap', 'Pam', 'red bag'],
  ['Liz', 'pink pen', 'Dan', 'black hat'],
  ['Pat', 'pet cat', 'Max', 'toy bus'],
  ['Tim', 'blue cup', 'Jo', 'red jug'],
  ['Jen', 'soft bed', 'Bob', 'big rug'],
  ['Gus', 'red kite', 'Ann', 'blue ball'],
  ['Ted', 'small dog', 'Sal', 'big cat'],
  ['Rob', 'hot bun', 'Kim', 'cold drink'],
  ['Dot', 'blue box', 'Sam', 'pink bag'],
] as const;

// Third person in the passage, base verb in the spoken question.
const verbs = [
  ['has', 'have'],
  ['lifts', 'lift'],
  ['gets', 'get'],
  ['finds', 'find'],
  ['has', 'have'],
  ['fills', 'fill'],
  ['sees', 'see'],
  ['brings', 'bring'],
  ['pets', 'pet'],
  ['gets', 'get'],
  ['packs', 'pack'],
] as const;

export const ui = {
  watch: 'Watch me.',
  turn: 'Your turn!',
  help: 'Help',
  replay: 'Watch again',
  undo: 'Undo',
  check: 'Check',
  repeat: 'Hear the word',
  replace: 'Tap the part to change, then tap its replacement.',
  order: 'Put the describing word before the thing.',
  start: 'Say the word slowly. Check the first sound.',
  middle: 'Listen to the middle sound. Compare it with the sound in cat.',
  end: 'Say the word slowly. Check the last sound.',
  keep: 'You kept trying and got it!',
  fixed: 'You fixed it! Thank you for helping me.',
  story: 'Find the name in the question. Read that line again.',
  build: 'Say the word slowly. Put the sounds in order.',
  repair: 'Listen to the word. Check the beginning, middle and end.',
  read: 'Read both lines. Put the two words that go together in order.',
};
export function make(mode: Mode, row: number, fix: boolean, mix: Mixer, step = 2): Question {
  const demo = row === 0;
  const base = { mode, fix, id: mode + '-' + row + (fix ? '-fix' : ''), taskKind: fix ? 'fix-' + mode : mode };
  if (mode === 'read') {
    const [who, answer, other, contrast] = stories[row];
    const [action, verb] = verbs[row];
    const lines = [who + ' ' + action + ' a ' + answer + '.', other + ' ' + action + ' a ' + contrast + '.'];
    const passage = (demo || mix.random() < 0.5 ? lines : lines.reverse()).join(' ');
    const target = answer.split(' '),
      otherWords = contrast.split(' ');
    const initial = fix ? target.slice() : [];
    if (fix) {
      const i = mix.random() < 0.5 ? 0 : 1;
      initial[i] = otherWords[i];
    }
    const prompt = demo
      ? 'Sam has a red bag. I find Sam and take both words, red and bag.'
      : (fix ? 'Oops! Fix my answer. ' : '') + 'What does ' + who + ' ' + verb + '?';
    return {
      ...base,
      prompt,
      spoken: prompt,
      clue: prompt,
      passage,
      expected: answer,
      target,
      initial,
      bank: mix.shuffle([...target, ...otherWords]),
      how: ui.read,
      praise: lines.find((line) => line.startsWith(who + ' '))!,
    };
  }
  const [word, wrong, clue] = words[row];
  const target = [...word],
    initial = fix || mode === 'repair' ? [...wrong] : [];
  const prompt = demo
    ? mode === 'build'
      ? 'I hear cat. I put the letters in order and finish with t.'
      : 'I want cat. I swap the middle letter. Now it says cat.'
    : fix
      ? 'Oops! Can you fix my word?'
      : mode === 'repair'
        ? 'Change one letter.'
        : 'Build the word.';
  const spoken = demo ? prompt : prompt + ' The word is ' + word + '.';
  const pool = [
    ...new Set([...target, ...wrong, ...mix.shuffle(['e', 'i', 'o', 'u', 'p', 'g', 't', 'n', 'm', 's', 'h'])]),
  ];
  return {
    ...base,
    prompt,
    spoken,
    clue,
    expected: word,
    target,
    initial,
    bank: mix.shuffle(pool.slice(0, step <= 1 ? 6 : 8)),
    how: initial.length ? ui.repair : ui.build,
    praise: 'You spelled ' + word + '!',
  };
}
export const same = (a: string[], b: string[]) => a.length === b.length && a.every((x, i) => x === b[i]);
export function hint(q: Question, parts: string[]) {
  if (q.mode === 'read') return parts[0] === q.target[1] ? ui.order : ui.story;
  const i = q.target.findIndex((letter, i) => letter !== parts[i]);
  return [ui.start, ui.middle, ui.end][i] ?? ui.build;
}
export function demo(mode: Mode) {
  return make(
    mode,
    0,
    false,
    createMixer(() => 0.4),
  );
}
const mixer = createMixer();
const rows = words.slice(1).map((_, i) => i + 1);
export function deck(params: Params, mix = mixer) {
  const setup = { ...params, ...params.question };
  const practice = !!setup.practice;
  const modes = mix.shuffle(setup.modes ?? (['build', 'repair', 'read'] as Mode[]));
  const cards = new Map<number, Question>();
  return (index: number, pace = 0) => {
    // The host can restart the same mounted activity. Keep rerenders stable
    // but never replay a completed deck on the next visit.
    if (index === 1 && cards.size > 1) cards.clear();
    if (cards.has(index)) return cards.get(index)!;
    const mode = practice ? modes[(index - 1) % modes.length] : (setup.mode ?? 'build');
    const row = mix.pick(mode === 'read' ? 'stories' : 'words', rows, 6);
    const q = make(mode, row, !practice && index === 3, mix, index + pace);
    cards.set(index, q);
    return q;
  };
}
export function voiceLines() {
  const lines = new Set<string>(Object.values(ui));
  for (const mode of ['build', 'repair', 'read'] as const) {
    for (let i = 0; i < words.length; i++)
      for (const fix of i ? [false, true] : [false]) {
        const q = make(
          mode,
          i,
          fix,
          createMixer(() => 0.4),
        );
        for (const s of [q.spoken, q.prompt, q.how, q.praise]) lines.add(s);
      }
  }
  return [...lines].map((text) => ({ text, base: text }));
}
