/**
 * A stop's practice questions, made from what it already has: its letters
 * (hear, find the same, picture), its words (pick the picture, fill the gap,
 * build) and its sentences (answer, or read). Every course, no new content.
 *
 * Each question carries its "why": the word split into pieces with the one
 * that matters lit up, shown after a mistake.
 */

import { distractors, KHMER_LOOKALIKES, lookalikesOf, seedOf, shuffle, type FindKind, type Lookalikes, type RoundSettings } from "../find";
import { bareSymbol, type PathLetter } from "../letters";
import type { PathSentence, PathWord, StopContent } from "../content";
import { mixedTiles, pictureChoices } from "../read";

export type PracticeKind = "hearLetter" | "same" | "picture" | "readPick" | "gap" | "build" | "answer" | "read";

export interface Why {
  /** The word's pieces (or the letter alone). */
  parts: string[];
  /** The piece that matters. */
  hi: number;
  /** What the hear button says. */
  say: string;
  letter: PathLetter | null;
  word: PathWord | null;
}

interface Base {
  key: string;
  challenge: boolean;
  scored: boolean;
  why: Why;
}

export type PracticeQuestion = Base &
  (
    | { kind: "hearLetter" | "same" | "picture"; answer: PathLetter; choices: PathLetter[] }
    | { kind: "readPick"; word: PathWord; choices: string[]; /** The word can be heard too. */ hear: boolean }
    | { kind: "gap"; word: PathWord; at: number; choices: string[] }
    | { kind: "build"; word: PathWord; tiles: string[] }
    | { kind: "answer" | "read"; sentence: PathSentence }
  );

export interface PracticeInput {
  targets: PathLetter[];
  content: StopContent | null;
  /** Every letter of the course, for wrong choices. */
  all: PathLetter[];
  met: ReadonlySet<string>;
  settings: RoundSettings;
  /** This device can say a word (its recording, or a voice for the language). */
  canHearText(text: string, clip?: string | null): boolean;
  /** Letters missed before (a check): asked once more. */
  review?: PathLetter[];
  /** The course's look-alike groups (Language Studio → course settings); Khmer's when unsaid. */
  lookalikes?: Lookalikes;
}

const LETTER_KIND: Record<"hearLetter" | "same" | "picture", FindKind> = { hearLetter: "hear", same: "same", picture: "picture" };

/**
 * The answer and up to `count` wrong letters, never the same letter twice: of its own kind (a consonant among
 * consonants); any letter of the course only when its kind has fewer than two others (a lone letter team).
 */
function letterChoices(answer: PathLetter, input: PracticeInput, kind: "hearLetter" | "same" | "picture", count: number, seed: number): PathLetter[] {
  const wrong = distractors(answer, input.all, input.met, count, LETTER_KIND[kind], seed, input.lookalikes ?? KHMER_LOOKALIKES);
  for (const l of wrong.length >= 2 ? [] : shuffle(input.all, seed + 3)) {
    if (wrong.length >= count) break;
    if (l.id !== answer.id && !wrong.some((w) => w.id === l.id)) wrong.push(l);
  }
  return shuffle([answer, ...wrong], seed + 7);
}

/** The first piece holding one of `symbols`, else -1. */
const pieceOf = (tiles: readonly string[], symbols: readonly string[]) => tiles.findIndex((t) => symbols.some((s) => s && t.includes(s)));

function wordWhy(word: PathWord, symbols: readonly string[], at?: number): Why {
  const parts = word.tiles.length ? [...word.tiles] : [word.text];
  const hi = at ?? Math.max(0, pieceOf(parts, symbols));
  return { parts, hi, say: word.text, letter: null, word };
}

function letterWhy(letter: PathLetter, words: readonly PathWord[]): Why {
  const sym = bareSymbol(letter.letter);
  const word = words.find((w) => w.tiles.length > 1 && pieceOf(w.tiles, [sym]) >= 0);
  return word ? { ...wordWhy(word, [sym]), letter } : { parts: [letter.letter], hi: 0, say: letter.letter, letter, word: null };
}

/** `count` pieces that are not `answer` and not in `avoid`: from `first`, then `then`. */
function otherPieces(answer: string, avoid: readonly string[], first: readonly string[], then: readonly string[], count: number, seed: number): string[] {
  const out: string[] = [];
  for (const tier of [first, then]) {
    for (const p of shuffle([...new Set(tier)], seed)) {
      if (out.length >= count) return out;
      if (p && p !== answer && !avoid.includes(p) && !out.includes(p)) out.push(p);
    }
  }
  return out;
}

export function practiceFor(input: PracticeInput): { normal: PracticeQuestion[]; challenge: PracticeQuestion[] } {
  const { targets, content, settings } = input;
  const groups = input.lookalikes ?? KHMER_LOOKALIKES;
  const seed = seedOf(targets.map((t) => t.letter).join("") + (content?.symbol ?? ""));
  const symbols = [...new Set([content?.symbol ?? "", ...targets.map((t) => t.letter)].map(bareSymbol).filter(Boolean))];
  const words: PathWord[] = [];
  for (const w of [...(content?.meet?.word ? [content.meet.word] : []), ...(content?.meet?.more ?? []), ...(content?.words ?? []), ...(content?.build ?? [])]) {
    // A meeting's word may come without tiles: it is read and pictured, not built.
    if (!words.some((x) => x.text === w.text)) words.push({ ...w, tiles: w.tiles ?? [] });
  }
  const normal: PracticeQuestion[] = [];
  const challenge: PracticeQuestion[] = [];

  // Letters: hear it, find the same, its picture.
  const letterQuestion = (l: PathLetter, kind: "hearLetter" | "same" | "picture", hard: boolean, n: number): PracticeQuestion => ({
    key: `${kind}:${l.id}${hard ? ":c" : ""}`,
    kind,
    challenge: hard,
    scored: true,
    answer: l,
    choices: letterChoices(l, input, kind, hard ? 3 : 2, seed + n * 17),
    why: letterWhy(l, kind === "picture" ? words.filter((word) => word.text === l.word?.km) : words),
  });
  targets.forEach((l, i) => {
    if (settings.canHear(l)) normal.push(letterQuestion(l, "hearLetter", false, i * 3));
    normal.push(letterQuestion(l, "same", false, i * 3 + 1));
    if (settings.showsWord(l)) {
      const keyWords = l.meetWords?.length ? l.meetWords : l.word ? [l.word] : [];
      for (const [index, word] of keyWords.entries()) {
        if (!word.picture) continue;
        const question = letterQuestion({ ...l, word }, "picture", false, i * 3 + 2 + index * 19);
        normal.push(index === 0 ? question : { ...question, key: `${question.key}:${word.km}` });
      }
    }
    challenge.push(letterQuestion(l, "same", true, i * 3 + 101));
  });
  // Letters missed before (a check): first, so they come back early.
  normal.unshift(
    ...(input.review ?? []).filter((r) => !targets.some((t) => t.id === r.id)).map((r, i) => letterQuestion(r, settings.canHear(r) ? "hearLetter" : "same", false, 200 + i)),
  );

  // Words: pick the picture, fill the gap, build.
  const lessonPictures = [...new Set(words.map((w) => w.picture).filter((p): p is string => Boolean(p)))];
  const pictures = lessonPictures.length >= 3
    ? lessonPictures
    : [...lessonPictures, ...input.all.map((l) => l.word?.picture).filter((p): p is string => Boolean(p))];
  const allTiles = words.flatMap((w) => w.tiles);
  words.forEach((word, i) => {
    const s = seed + 300 + i * 29;
    if (word.picture) {
      normal.push({ key: `readPick:${word.text}`, kind: "readPick", challenge: false, scored: true, word, choices: pictureChoices(word.picture, pictures, s), hear: input.canHearText(word.text, word.audio), why: wordWhy(word, symbols) });
    }
    if (word.tiles.length < 2) return;
    const found = pieceOf(word.tiles, symbols);
    const at = found >= 0 ? found : word.tiles.length - 1;
    const piece = word.tiles[at];
    const alike = [...piece].flatMap((ch) => lookalikesOf(ch, groups).map((l) => piece.replace(ch, l)));
    const fromCourse = input.all.map((l) => bareSymbol(l.letter));
    for (const hard of [false, true]) {
      const others = hard ? otherPieces(piece, [], alike, [...allTiles, ...fromCourse], 2, s + 1) : otherPieces(piece, [], allTiles, [...alike, ...fromCourse], 2, s + 1);
      if (others.length < 2) continue;
      (hard ? challenge : normal).push({ key: `gap:${word.text}${hard ? ":c" : ""}`, kind: "gap", challenge: hard, scored: true, word, at, choices: shuffle([piece, ...others], s + 2), why: wordWhy(word, symbols, at) });
    }
    normal.push({ key: `build:${word.text}`, kind: "build", challenge: false, scored: true, word, tiles: mixedTiles(word.tiles, s + 3), why: wordWhy(word, symbols) });
    const extras = otherPieces("", word.tiles, word.tiles.flatMap((t) => [...t].flatMap((ch) => lookalikesOf(ch, groups))), [...allTiles, ...fromCourse], 2, s + 4);
    if (extras.length === 2) {
      challenge.push({ key: `build:${word.text}:c`, kind: "build", challenge: true, scored: true, word, tiles: shuffle([...word.tiles, ...extras], s + 5), why: wordWhy(word, symbols) });
    }
  });

  // Sentences: answer the question, or read it (no points).
  (content?.sentences ?? []).forEach((sentence, i) => {
    const why: Why = { parts: [sentence.text], hi: 0, say: sentence.text, letter: null, word: null };
    if (sentence.choices.length >= 2 && sentence.answer) {
      normal.push({ key: `answer:${i}`, kind: "answer", challenge: false, scored: true, sentence, why });
      challenge.push({ key: `answer:${i}:c`, kind: "answer", challenge: true, scored: true, sentence, why });
    } else normal.push({ key: `read:${i}`, kind: "read", challenge: false, scored: false, sentence, why });
  });

  return { normal, challenge };
}

export type PracticeTip = "picture" | "recording" | "question" | "words";

/** For the Studio: the kinds of question this stop's practice uses, and what would add more. */
export function practiceReport(input: Omit<PracticeInput, "review">): { kinds: PracticeKind[]; tips: PracticeTip[] } {
  const { normal, challenge } = practiceFor(input);
  const kinds = [...new Set([...normal, ...challenge].map((q) => q.kind))];
  const c = input.content;
  const words = [...(c?.words ?? []), ...(c?.build ?? [])];
  const tips: PracticeTip[] = [];
  if (words.some((w) => !w.picture) || input.targets.some((t) => !t.word?.picture)) tips.push("picture");
  if (input.targets.some((t) => !input.settings.canHear(t))) tips.push("recording");
  if ((c?.sentences ?? []).some((s) => !(s.choices.length >= 2 && s.answer))) tips.push("question");
  if (!words.some((w) => w.tiles.length >= 2)) tips.push("words");
  return { kinds, tips };
}
