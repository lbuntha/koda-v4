import { createMixer, type Mixer } from '../kit/early/mixer';
import type { RoundQuestion } from '../kit/round/useSkillRound';

/** Spell it, change one part of it, spell with two-letter sounds, spell with a quiet e, or read and show it. */
export type Mode = 'build' | 'change' | 'pairs' | 'quiet' | 'read';
export const MODES: readonly Mode[] = ['build', 'change', 'pairs', 'quiet', 'read'];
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
  /** On screen. */
  prompt: string;
  /** Said, one recording after another: the sentence, then the word by itself. */
  spoken: readonly string[];
  expected: string;
  /** The picture of the word to spell. */
  picture?: string;
  /** The word it starts as, when the child changes one into another. */
  from?: { word: string; picture: string };
  /** The lines to read. */
  passage?: readonly string[];
  /** Tiles in order: letters, letters that work together, or pictures. */
  target: readonly string[];
  bank: readonly string[];
  initial: readonly string[];
  /** Koda got this one wrong. */
  fix: boolean;
  how: string;
  praise: string;
}

/** Words whose picture has another name. */
const PICTURE: Readonly<Record<string, string>> = { cube: 'cube-blue', cone: 'cone-orange', home: 'home-stilts' };
export const pictureOf = (word: string) => PICTURE[word] ?? word;

/*
 * Every word is one Kindergarten taught the sounds of, and has a picture.
 * Row zero is Koda's, to show how. The second part is the mistake a child
 * really makes, spelled with the same number of tiles unless one is left out.
 */
type Row = readonly [target: string, mistake: string];

/** A quick look back: three letters, a in the middle. */
export const SHORT: readonly Row[] = [
  ['c a t', 'c o t'],
  ['h a t', 'h i t'],
  ['b a g', 'b a k'],
  ['f a n', 'v a n'],
  ['m a p', 'm o p'],
  ['p a n', 'p i n'],
  ['v a n', 'f a n'],
  ['c a p', 'c u p'],
  ['h a m', 'h a n'],
  ['c a n', 'c a m'],
  ['b a t', 'b a d'],
];
/** One word into another by one letter: both have a picture. */
export const CHANGES: readonly Row[] = [
  ['c a n', 'c a t'],
  ['m o p', 'm a p'],
  ['p i n', 'p a n'],
  ['c u p', 'c a p'],
  ['b u g', 'b a g'],
  ['v a n', 'f a n'],
  ['l o g', 'd o g'],
  ['h e n', 'p e n'],
  ['j e t', 'n e t'],
  ['r u g', 'b u g'],
  ['p i g', 'p i n'],
];
/** Two letters, one sound: the mistake is hearing the sound and writing one letter. */
export const PAIRS: readonly Row[] = [
  ['sh i p', 's i p'],
  ['f i sh', 'f i s'],
  ['d u ck', 'd u c'],
  ['s o ck', 's o c'],
  ['r o ck', 'r o c'],
  ['l o ck', 'l o c'],
  ['b a th', 'b a t'],
  ['ch i ck', 'c i ck'],
  ['sh e ll', 's e ll'],
];
/** A quiet e at the end: the mistake is leaving out what cannot be heard. */
export const QUIET: readonly Row[] = [
  ['k i t e', 'k i t'],
  ['c a k e', 'c a k'],
  ['g a t e', 'g a t'],
  ['b o n e', 'b o n'],
  ['r o p e', 'r o p'],
  ['c o n e', 'c o n'],
  ['c u b e', 'c u b'],
  ['h o m e', 'h o m'],
];
/** Two lines, the three things in them in order, and Koda's slip: a picture whose word looks much the same. */
export const STORIES: readonly { lines: readonly [string, string]; show: string; slip: readonly [at: number, word: string]; other: string }[] = [
  { lines: ['The cat is in a van.', 'It has a hat.'], show: 'cat van hat', slip: [1, 'fan'], other: 'can' },
  { lines: ['The dog got a bone.', 'It is in a box.'], show: 'dog bone box', slip: [1, 'cone'], other: 'log' },
  { lines: ['The pig has a cup.', 'A bug is in it.'], show: 'pig cup bug', slip: [0, 'pin'], other: 'cap' },
  { lines: ['The hen sat on a log.', 'A fox got up.'], show: 'hen log fox', slip: [2, 'box'], other: 'dog' },
  { lines: ['The duck is in a pot.', 'It has a sock.'], show: 'duck pot sock', slip: [2, 'rock'], other: 'pan' },
  { lines: ['The cat is on a bed.', 'It has a fish.'], show: 'cat bed fish', slip: [0, 'can'], other: 'ship' },
  { lines: ['The bat is on a rock.', 'It has a nut.'], show: 'bat rock nut', slip: [1, 'sock'], other: 'hat' },
  { lines: ['The hen has a map.', 'It is in a bag.'], show: 'hen map bag', slip: [0, 'pen'], other: 'mop' },
  { lines: ['The chick is in a box.', 'It has a pen.'], show: 'chick box pen', slip: [2, 'pin'], other: 'fox' },
  { lines: ['The pig got a kite.', 'A bat sat on it.'], show: 'pig kite bat', slip: [2, 'cat'], other: 'pin' },
  { lines: ['The dog has a rope.', 'It is on a gate.'], show: 'dog rope gate', slip: [0, 'log'], other: 'cake' },
];

export const TABLES: Readonly<Record<Exclude<Mode, 'read'>, readonly Row[]>> = { build: SHORT, change: CHANGES, pairs: PAIRS, quiet: QUIET };
/** Tiles that could go in a word of each lesson, to choose among. */
const EXTRA: Readonly<Record<Exclude<Mode, 'read'>, readonly string[]>> = {
  build: ['e', 'i', 'o', 'u', 'p', 'g', 't', 'n', 'm', 's', 'h'],
  change: ['a', 'e', 'i', 'o', 'u', 'p', 'g', 't', 'n', 'm', 's', 'h'],
  pairs: ['sh', 'ch', 'ck', 'th', 'e', 'o', 'u', 's', 't'],
  quiet: ['a', 'e', 'i', 'o', 'u', 't', 'n', 'p', 's'],
};

/** Shown and said. */
export const say = {
  watch: 'Watch me.',
  turn: 'Your turn!',
  build: 'Build the word.',
  change: 'Change one letter to make this word.',
  pairs: 'Build the word. Two letters can make one sound.',
  quiet: 'Build the word. The e at the end is quiet.',
  read: 'Read the story. Show it with pictures.',
  fixWord: 'Oops! Can you fix my word?',
  fixQuiet: 'Oops! I left out a letter. Can you fix my word?',
  fixStory: 'Oops! One picture is wrong. Can you fix it?',
  replace: 'Tap the one to change. Then tap a new one.',
  howBuild: 'Say the word slowly. Put the sounds in order.',
  howChange: 'Say both words slowly. Which sound is new?',
  howPairs: 'Say the word slowly. Look for two letters that make one sound.',
  howQuiet: 'Say the word slowly. Then add the quiet e.',
  howRead: 'Read one word at a time. Find its picture.',
  howFix: 'Say the word slowly. Check the beginning, the middle and the end.',
  start: 'Say the word slowly. Check the first sound.',
  middle: 'Say the word slowly. Check the middle sound.',
  end: 'Say the word slowly. Check the last sound.',
  pair: 'Listen again. Two letters make that sound.',
  quietE: 'You can not hear it, but this word needs one more letter at the end.',
  first: 'Check the first picture. Read that word again.',
  second: 'Check the middle picture. Read that word again.',
  last: 'Check the last picture. Read that word again.',
  spelled: 'You spelled it!',
  changed: 'You made a new word!',
  showed: 'You read the whole story!',
  keep: 'You kept trying and got it!',
  fixed: 'You fixed it! Thank you for helping me.',
} as const;
/** On the buttons, never said. */
export const ui = { help: 'Help', replay: 'Watch again', undo: 'Undo', check: 'Check' } as const;

const DEMO: Readonly<Record<Mode, string>> = {
  build: 'I say cat slowly. Then I put the sounds in order.',
  change: 'I have cat. I want can. The last sound is new, so I change the last letter.',
  pairs: 'I say ship. S and h work together to make one sound.',
  quiet: 'I say kite. The e at the end is quiet, but it helps i say its name.',
  read: 'I read each word. Cat, van, hat. I find the pictures in order.',
};
const HOW: Readonly<Record<Mode, string>> = { build: say.howBuild, change: say.howChange, pairs: say.howPairs, quiet: say.howQuiet, read: say.howRead };

const spelled = (tiles: string) => tiles.replaceAll(' ', '');
export const rowsOf = (mode: Mode) => (mode === 'read' ? STORIES.length : TABLES[mode].length);

export function make(mode: Mode, row: number, fix: boolean, mix: Mixer, step = 2): Question {
  const demo = row === 0;
  const base = { mode, fix, id: `${mode}-${row}${fix ? '-fix' : ''}`, taskKind: fix ? `fix-${mode}` : mode };
  if (mode === 'read') {
    const { lines, show, slip, other } = STORIES[row];
    const target = show.split(' ');
    const prompt = demo ? DEMO.read : fix ? say.fixStory : say.read;
    return {
      ...base, prompt, spoken: [prompt], passage: lines, expected: show, target,
      initial: fix ? target.map((word, i) => (i === slip[0] ? slip[1] : word)) : [],
      bank: mix.shuffle([...target, slip[1], other]),
      how: HOW.read, praise: say.showed,
    };
  }
  const [tiles, mistake] = TABLES[mode][row];
  const target = tiles.split(' '), wrong = mistake.split(' '), word = spelled(tiles);
  const prompt = demo ? DEMO[mode] : fix ? (mode === 'quiet' ? say.fixQuiet : say.fixWord) : say[mode];
  const from = mode === 'change' && !fix ? spelled(mistake) : undefined;
  const need = [...new Set([...target, ...wrong])];
  const more = mix.shuffle([...EXTRA[mode]]).filter((tile) => !need.includes(tile));
  return {
    ...base, prompt, spoken: demo ? [prompt] : [prompt, `${word}.`],
    expected: word, picture: pictureOf(word), ...(from ? { from: { word: from, picture: pictureOf(from) } } : {}),
    target, initial: fix || from ? wrong : [],
    bank: mix.shuffle([...need, ...more].slice(0, step <= 1 ? 6 : 8)),
    how: fix ? (mode === 'quiet' ? say.howQuiet : say.howFix) : HOW[mode],
    praise: from ? say.changed : say.spelled,
  };
}

export const same = (a: readonly string[], b: readonly string[]) => a.length === b.length && a.every((x, i) => x === b[i]);
/** Where the first mistake is, never what belongs there. */
export function hint(q: Question, parts: readonly string[]): string {
  const i = q.target.findIndex((tile, at) => tile !== parts[at]);
  const last = q.target.length - 1;
  if (q.mode === 'read') return i === 0 ? say.first : i === last ? say.last : say.second;
  if (q.mode === 'quiet' && i === last) return say.quietE;
  if (q.target[i]?.length === 2 && parts[i]?.length === 1) return say.pair;
  return i === 0 ? say.start : i === last ? say.end : say.middle;
}
export const demo = (mode: Mode) => make(mode, 0, false, createMixer(() => 0.4));

const mixer = createMixer();
export function deck(params: Params, mix = mixer) {
  const setup = { ...params, ...params.question };
  const practice = !!setup.practice;
  const modes = mix.shuffle([...(setup.modes ?? MODES)]);
  const cards = new Map<number, Question>();
  return (index: number, pace = 0) => {
    // The host can restart the same mounted activity. Keep rerenders stable
    // but never replay a completed deck on the next visit.
    if (index === 1 && cards.size > 1) cards.clear();
    if (cards.has(index)) return cards.get(index)!;
    const mode = practice ? modes[(index - 1) % modes.length] : (setup.mode ?? 'build');
    const rows = Array.from({ length: rowsOf(mode) - 1 }, (_, i) => i + 1);
    const q = make(mode, mix.pick(mode, rows, 6), !practice && index === 3, mix, index + pace);
    cards.set(index, q);
    return q;
  };
}

/** Each sentence once, and each word once by itself: the words are shared by every lesson. */
export function voiceLines() {
  const lines = new Set<string>([...Object.values(say), ...Object.values(DEMO)]);
  for (const mode of ['build', 'change', 'pairs', 'quiet'] as const) for (const [tiles] of TABLES[mode].slice(1)) lines.add(`${spelled(tiles)}.`);
  return [...lines].map((text) => ({ text, base: text }));
}
