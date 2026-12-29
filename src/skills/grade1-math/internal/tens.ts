import type { RoundQuestion } from "../../kit";
import { createMixer, nextId, type Mixer } from "../../kit/early";

/*
 * Tens and Ones: the questions, and the rules of the board, with nothing drawn.
 * `n` is always tens and ones; a ten is a full tray of plants or a tied bundle of sticks.
 */

export const MODES = ["fill", "pack", "digit", "tens", "trade", "read", "split", "ways"] as const;
export type Mode = (typeof MODES)[number];
export type Look = "plants" | "sticks";
export type Place = "tens" | "ones";

export interface Setup { mode?: Mode; modes?: Mode[]; practice?: boolean; questionsPerRound?: number }
/** A lesson's settings: authored under `question`, or flat from the activity's defaults. */
export interface Params extends Setup { question?: Setup }
export const setupOf = (params: Params): Setup => ({ ...params, ...params.question });

/** Something to choose: a numeral, or a digit's worth of tens or ones. */
export type Choice = { right: boolean } & ({ value: number } | { count: number; place: Place });

export interface TensQuestion extends RoundQuestion {
  mode: Mode;
  n: number;
  look: Look;
  /** Koda's own example. */
  demo?: boolean;
  /** `fill`: how many are in the tray already. */
  start?: number;
  /** `digit`: the digit being asked about. */
  mark?: Place;
  choices?: Choice[];
  /** `split`: the tens and ones are drawn too. */
  drawn?: boolean;
}

export const tensOf = (n: number) => Math.floor(n / 10);
export const onesOf = (n: number) => n % 10;
const range = (lo: number, hi: number) => Array.from({ length: hi - lo + 1 }, (_, i) => lo + i);

/** 24 and 42 must look different, so a swapped digit always shows: no 22, no 20. */
const twoDigits = (n: number) => onesOf(n) !== 0 && onesOf(n) !== tensOf(n);
/** The numbers for each step, easiest first. In `fill`, how many are in the tray. */
const NUMBERS: Record<Mode, number[][]> = {
  fill: [[7, 8], [4, 5, 6], [0, 1, 2, 3]],
  pack: [range(12, 19), range(21, 34).filter(twoDigits), range(35, 49).filter(twoDigits)],
  digit: [range(12, 19), range(21, 34).filter(twoDigits), range(35, 49).filter(twoDigits)],
  tens: [[10, 20, 30], [40, 50, 60], [70, 80, 90]],
  trade: [range(11, 18), range(21, 28), range(31, 35)],
  read: [range(12, 39).filter(twoDigits), range(40, 69).filter((n) => onesOf(n) !== tensOf(n)), range(70, 100).filter((n) => onesOf(n) !== tensOf(n))],
  split: [range(12, 39), range(40, 69), range(70, 99)],
  ways: [range(12, 18), range(21, 28), range(31, 35)],
};
/** The number in Koda's own example, never asked of the child in the same lesson. */
const DEMOS: Record<Mode, number> = { fill: 9, pack: 13, digit: 16, tens: 20, trade: 12, read: 16, split: 23, ways: 21 };
/** Every number Koda reads out in "Make 14.", for the recording list. */
export const MAKE_NUMBERS = [...new Set([...NUMBERS.pack.flat(), ...NUMBERS.tens.flat(), ...NUMBERS.ways.flat(), 13, 20])].sort((a, b) => a - b);

export const inWords = (tens: number, ones: number) => `${tens} tens ${ones} ones`;

function digitChoices(n: number, mark: Place, mix: Mixer): Choice[] {
  const digit = mark === "tens" ? tensOf(n) : onesOf(n);
  const other = mark === "tens" ? onesOf(n) : tensOf(n);
  // The same digit in the wrong place, and the other digit: the two real mix-ups.
  return mix.shuffle<Choice>([
    { right: true, count: digit, place: mark },
    { right: false, count: digit, place: mark === "tens" ? "ones" : "tens" },
    { right: false, count: other, place: mark },
  ]);
}

function numberChoices(n: number, mix: Mixer): Choice[] {
  const swapped = n === 100 ? 10 : onesOf(n) * 10 + tensOf(n);
  const near = [n - 10, n + 10, n - 1, n + 1].filter((v) => v > 0 && v <= 100 && v !== swapped);
  const beside = near[Math.floor(mix.random() * near.length)];
  return mix.shuffle<Choice>([{ right: true, value: n }, { right: false, value: swapped }, { right: false, value: beside }]);
}

/** One question about `value`: a number, or how many are in the tray for `fill`. */
export function questionAbout(mode: Mode, value: number, look: Look, mix: Mixer, more: Partial<TensQuestion> = {}): TensQuestion {
  const n = mode === "fill" ? 10 : value;
  const q: TensQuestion = { id: nextId(mode), taskKind: `tens_${mode}`, mode, n, look, itemCount: n, expected: inWords(tensOf(n), onesOf(n)) };
  if (mode === "fill") Object.assign(q, { start: value, expected: String(10 - value) });
  if (mode === "digit") {
    q.mark = more.mark ?? mix.pick<Place>("mark", ["tens", "ones"], 1);
    q.choices = digitChoices(n, q.mark, mix);
    q.expected = `${q.mark === "tens" ? tensOf(n) : onesOf(n)} ${q.mark}`;
  }
  if (mode === "read") Object.assign(q, { choices: numberChoices(n, mix), expected: String(n) });
  if (mode === "split") Object.assign(q, { drawn: true, expected: `${tensOf(n) * 10} + ${onesOf(n)}` });
  if (mode === "ways") q.expected = `${n}, two ways`;
  return { ...q, ...more };
}

const mixer = createMixer();

/**
 * Question `index` of a round. It grows through the lesson's three steps, and `pace` moves it
 * one step sooner or later. The last one is with sticks: the same idea in another look.
 */
export function tensQuestion(params: Params, index: number, pace = 0, mix: Mixer = mixer): TensQuestion {
  const { mode = "pack", modes, questionsPerRound = 3 } = setupOf(params);
  // A practice asks the kinds it has not asked for longest.
  const kind = modes ? mix.pick("mode", modes, modes.length - 1) : mode;
  const step = Math.min(3, Math.max(1, (modes ? 2 : index) + pace));
  const sticks = modes ? mix.random() < 0.4 : index >= questionsPerRound;
  const look: Look = sticks && kind !== "fill" ? "sticks" : "plants";
  const value = mix.pick(kind, NUMBERS[kind][step - 1].filter((n) => n !== DEMOS[kind]));
  return questionAbout(kind, value, look, mix, kind === "split" && step === 3 ? { drawn: false } : {});
}

/** Koda's example. */
export const demoQuestion = (mode: Mode, mix: Mixer = mixer): TensQuestion =>
  questionAbout(mode, DEMOS[mode], "plants", mix, { demo: true, ...(mode === "digit" ? { mark: "tens" as const } : {}) });

/* ------------------------------------------------------------------ the board */

/** What the child has made. Every plant keeps its own number, so ten of them can be seen to move into a tray. */
export interface Work {
  tens: number[][];
  loose: number[];
  /** The next new plant's number. */
  next: number;
  /** `split`: what is typed in each box, and the box being typed in. */
  parts: [string, string];
  at: 0 | 1;
  /** `ways`: the first way, as tens and ones. */
  first?: [number, number];
}

export const model = (tens: number, loose: number): Work => ({
  tens: range(0, tens - 1).map((i) => range(i * 10, i * 10 + 9)),
  loose: range(tens * 10, tens * 10 + loose - 1),
  next: tens * 10 + loose,
  parts: ["", ""],
  at: 0,
});

export const valueOf = (w: Work) => w.tens.length * 10 + w.loose.length;

export function startOf(q: TensQuestion): Work {
  if (q.mode === "fill") return model(0, q.start ?? 0);
  if (q.mode === "trade") return model(0, q.n);
  if (q.mode === "read" || q.mode === "split") return model(tensOf(q.n), onesOf(q.n));
  return model(0, 0);
}

/** Room for a wrong answer, never so much that the board overflows. */
const MOST_TENS = 10;
const MOST_LOOSE = 35;

/* Each move gives the new board, or null when it cannot be done. */
export const addTen = (w: Work): Work | null =>
  w.tens.length >= MOST_TENS ? null : { ...w, tens: [...w.tens, range(w.next, w.next + 9)], next: w.next + 10 };
export const addOne = (w: Work): Work | null =>
  w.loose.length >= MOST_LOOSE ? null : { ...w, loose: [...w.loose, w.next], next: w.next + 1 };
export const takeOne = (w: Work, id: number): Work => ({ ...w, loose: w.loose.filter((i) => i !== id) });
export const takeTen = (w: Work, at: number): Work => ({ ...w, tens: w.tens.filter((_, i) => i !== at) });
/** Ten loose ones become a full ten. */
export const packTen = (w: Work): Work | null =>
  w.loose.length < 10 || w.tens.length >= MOST_TENS ? null : { ...w, tens: [...w.tens, w.loose.slice(0, 10)], loose: w.loose.slice(10) };
/** A full ten becomes ten loose ones. */
export const openTen = (w: Work, at: number): Work | null =>
  !w.tens[at] || w.loose.length + 10 > MOST_LOOSE ? null : { ...takeTen(w, at), loose: [...w.tens[at], ...w.loose] };

export function typeDigit(w: Work, digit: string): Work {
  if (w.parts[w.at].length >= 2) return w;
  const parts: [string, string] = [...w.parts];
  parts[w.at] += digit;
  // The tens box is full after two digits: go on to the ones.
  return { ...w, parts, at: w.at === 0 && parts[0].length === 2 ? 1 : w.at };
}
export function rubOut(w: Work): Work {
  // Nothing in the ones box yet: the last digit typed was in the tens box.
  const at = w.at === 1 && !w.parts[1] ? 0 : w.at;
  const parts: [string, string] = [...w.parts];
  parts[at] = parts[at].slice(0, -1);
  return { ...w, parts, at };
}

export type Tip = "gaps" | "over" | "few" | "many" | "trade" | "swapped" | "still" | "notTen" | "same" | "digit" | "read" | "worth" | "split";
export type Verdict =
  | { is: "right" }
  /** The first of two ways is there. */
  | { is: "half" }
  /** Good so far, with one thing left to do: not a mistake. */
  | { is: "almost"; tip: Tip }
  | { is: "wrong"; tip: Tip };

const right: Verdict = { is: "right" };
const wrong = (tip: Tip): Verdict => ({ is: "wrong", tip });
const offBy = (w: Work, n: number): Tip => (valueOf(w) < n ? "few" : "many");

/** What the tick says about the board. */
export function judge(q: TensQuestion, w: Work): Verdict {
  const tens = w.tens.length, ones = w.loose.length;
  switch (q.mode) {
    case "fill": return ones === 10 ? right : wrong(ones < 10 ? "gaps" : "over");
    case "trade": return ones < 10 ? right : wrong("still");
    case "split": {
      if (Number(w.parts[0]) === tensOf(q.n) * 10 && w.parts[1] !== "" && Number(w.parts[1]) === onesOf(q.n)) return right;
      return wrong(w.parts[0] === String(tensOf(q.n)) ? "worth" : "split");
    }
    case "ways":
      if (valueOf(w) !== q.n) return wrong(offBy(w, q.n));
      if (!w.first) return { is: "half" };
      return tens === w.first[0] ? wrong("same") : right;
    default:
      if (valueOf(w) === q.n) return ones < 10 ? right : { is: "almost", tip: "trade" };
      if (onesOf(q.n) !== 0 && tens === onesOf(q.n) && ones === tensOf(q.n)) return wrong("swapped");
      return wrong(offBy(w, q.n));
  }
}

const lastLoose = (w: Work) => `loose-${w.loose[w.loose.length - 1]}`;

/** The `data-early` name of the next right thing to tap. */
export function nextTap(q: TensQuestion, w: Work): string {
  if (q.choices) return `choice-${q.choices.findIndex((c) => c.right)}`;
  if (q.mode === "split") {
    const want = [String(tensOf(q.n) * 10), String(onesOf(q.n))];
    const box = want.findIndex((text, i) => text !== w.parts[i]);
    if (box < 0) return "check";
    if (w.at !== box) return `box-${box}`;
    return want[box].startsWith(w.parts[box]) ? `key-${want[box][w.parts[box].length]}` : "key-back";
  }
  const tens = w.tens.length, ones = w.loose.length;
  if (q.mode === "fill") return ones < 10 ? "one" : ones > 10 ? lastLoose(w) : "check";
  if (q.mode === "trade") return ones >= 10 ? "pack" : "check";
  if (w.first) return tens !== w.first[0] ? "check" : tens > 0 ? `ten-${tens - 1}` : "pack";
  if (tens < tensOf(q.n)) return ones >= 10 ? "pack" : "ten";
  if (tens > tensOf(q.n)) return `ten-${tens - 1}`;
  return ones < onesOf(q.n) ? "one" : ones > onesOf(q.n) ? lastLoose(w) : "check";
}

/** Koda's example: the board one tap before the end, and after it. */
export function demoBoard(q: TensQuestion, finished: boolean): Work {
  const tens = tensOf(q.n), ones = onesOf(q.n);
  switch (q.mode) {
    case "fill": return model(0, finished ? 10 : q.start!);
    case "pack": return model(tens, finished ? ones : ones - 1);
    case "tens": return model(finished ? tens : tens - 1, 0);
    case "trade": { const w = startOf(q); return finished ? packTen(w)! : w; }
    case "ways": { const w = model(tens, ones); return { ...(finished ? openTen(w, tens - 1)! : w), first: [tens, ones] }; }
    case "split": return { ...startOf(q), parts: [String(tens * 10), finished ? String(ones) : ""], at: 1 };
    default: return startOf(q);
  }
}
