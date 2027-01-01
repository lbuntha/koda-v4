import type { Interest } from "../../../lib/interests";
import { preferInterests, seededRandom, type Pace } from "../../kit";
import { createMixer, nextId, type Mixer, type RoundQuestion } from "../../kit/early";

/*
 * M09 · Does everyone fit? Some things go into holders that take the same number each. A question
 * is two numbers and what is asked about them; every answer is worked out here, never written down.
 */

/** What goes into what. */
export const PLACES = {
  ride: { things: ["boy", "girl"], holder: "van" },
  egg: { things: ["egg"], holder: "bowl" },
  mango: { things: ["mango"], holder: "basket" },
  book: { things: ["book"], holder: "box" },
} as const;
export type Place = keyof typeof PLACES;
/** What a child may like about each. */
const LIKED: Readonly<Record<Place, readonly Interest[]>> = { ride: ["places", "family"], egg: ["food", "animals"], mango: ["food", "nature"], book: ["drawing", "numbers"] };

export type Kind =
  /** How many holders; how many in each holder. */
  | "groups" | "each"
  /** A times fact and its division, nothing left over. */
  | "exact"
  /** Full holders, and what is left. `fix` starts from Koda's work, stopped too soon. */
  | "left" | "fix"
  /** Everything needs a place; only full holders count. */
  | "need" | "full"
  /** All of it: full ones, what is left, and how many holders are needed. */
  | "plan";

export const BOXES = { groups: ["holders"], each: ["inEach"], exact: ["fact", "holders"], left: ["fullOnes", "left"], fix: ["fullOnes", "left"], need: ["holders"], full: ["fullOnes"], plan: ["fullOnes", "left", "holders"] } as const satisfies Record<Kind, readonly string[]>;
export type BoxName = (typeof BOXES)[Kind][number];

export interface Sum {
  kind: Kind;
  place: Place;
  /** How many things there are. */
  n: number;
  /** How many one holder takes. For `each` it is the answer, and `holders` is known instead. */
  size: number;
  /** Holders on the table before the child starts: all of them for `each`, Koda's for `fix`. */
  begin: number;
}
export interface Question extends RoundQuestion, Sum {
  mode: string;
  want: string[];
  /** The holders are out from the start; later they wait behind a button. */
  shown: boolean;
  demo?: boolean;
}

export const fullOnes = ({ n, size }: Pick<Sum, "n" | "size">) => Math.floor(n / size);
export const leftOver = ({ n, size }: Pick<Sum, "n" | "size">) => n % size;
export const needed = ({ n, size }: Pick<Sum, "n" | "size">) => Math.ceil(n / size);

export function wantOf(sum: Sum): string[] {
  const of: Record<BoxName, number> = { holders: needed(sum), inEach: sum.size, fact: needed(sum), fullOnes: fullOnes(sum), left: leftOver(sum) };
  return BOXES[sum.kind].map((box) => String(of[box]));
}

interface Tools { step: number; size: 0 | 1 | 2; pick(lo: number, hi: number): number; one<T>(items: readonly T[]): T; place(from: readonly Place[]): Place; by<T>(...sizes: [T, T, T]): T }
type Maker = (tools: Tools) => Omit<Sum, "begin"> & { begin?: number };

/** More than this many pictures is a crowd, not a picture. */
export const MOST = 56;
const ANY: readonly Place[] = ["ride", "egg", "mango", "book"];
/** How many holders, and how many each takes, never too many to draw. */
function shares({ by, pick }: Tools, from = 2): [holders: number, size: number] {
  const size = pick(by(3, 4, 6), by(5, 7, 9));
  return [pick(from, Math.min(by(5, 7, 9), Math.floor(MOST / size) - 1)), size];
}
const withLeft = (tools: Tools, kind: Kind, place: Place) => {
  const [q, size] = shares(tools);
  return { kind, place, size, n: q * size + tools.pick(1, size - 1) };
};

/** Every kind of question, by the lesson that teaches it. */
export const MAKERS: Readonly<Record<string, Maker>> = {
  // One kind, then the other: the same two numbers can ask either.
  "m09-01": (t) => { const [q, size] = shares(t); return { kind: t.step % 2 ? "groups" : "each", place: t.place(ANY), size, n: q * size }; },
  "m09-02": (t) => { const [q, size] = shares(t, t.by(2, 4, 5)); return { kind: "exact", place: t.place(ANY), size, n: q * size }; },
  "m09-03": (t) => withLeft(t, "left", t.place(ANY)),
  // Sometimes the last one still goes, sometimes only full ones do, and sometimes nothing is left at all.
  "m09-04": (t) => {
    const everyone = t.step === 3 ? false : t.step === 5 ? t.one([true, false]) : true, place = everyone ? t.place(["ride", "ride", "egg"]) : t.place(["mango", "book"]);
    if (t.step === 4) { const [q, size] = shares(t); return { kind: "need", place, size, n: q * size }; }
    return withLeft(t, everyone ? "need" : "full", place);
  },
  "m09-05": (t) => { const size = t.pick(t.by(3, 4, 6), t.by(5, 7, 8)), q = t.pick(3, Math.min(t.by(5, 6, 7), Math.floor(MOST / size) - 1)); return { kind: "fix", place: t.place(ANY), size, n: q * size + t.pick(1, size - 1), begin: q - t.pick(1, t.by(1, 2, 2)) }; },
  "m09-challenge": (t) => { const size = t.pick(6, 8), q = t.pick(4, 5); return { kind: "plan", place: "ride", size, n: q * size + t.pick(1, size - 1) }; },
};

/** The lesson whose hint and praise a mode uses. */
export const lessonOf = (mode: string) => (mode === "m09-challenge" ? "m09-04" : mode);
export const askKey = ({ kind, place }: Pick<Sum, "kind" | "place">): string => (kind === "exact" || kind === "fix" ? `ask.${kind}` : `ask.${kind}.${place}`);
export const signature = ({ kind, place, n, size }: Sum): string => `${kind} ${place} ${n} ${size}`;

/** `liked` is off where everyone gets the same question: a race, and Koda's example. */
function toolsFor(step: number, size: 0 | 1 | 2, random: () => number, liked = false): Tools {
  const pick = (lo: number, hi: number) => lo + Math.floor(random() * (Math.max(lo, hi) - lo + 1));
  const one = <T,>(items: readonly T[]): T => items[pick(0, items.length - 1)];
  return { step, size, pick, one, place: (from) => one(liked ? preferInterests(from, (p) => LIKED[p], { random, skillId: "grade3-math" }) : from), by: (...sizes) => sizes[size] };
}
const made = (mode: string, tools: Tools): Sum => { const sum = MAKERS[mode](tools); return { begin: sum.kind === "each" ? sum.n / sum.size : 0, ...sum }; };

const demos = new Map<string, Sum>();
function exampleFor(mode: string): Sum {
  const known = demos.get(mode) ?? made(mode, toolsFor(1, 0, seededRandom(`koda-${mode}`)));
  demos.set(mode, known);
  return known;
}
const finish = (mode: string, sum: Sum, more: Partial<Question> = {}): Question => {
  const want = wantOf(sum);
  return { id: nextId(mode), taskKind: `g3_${mode}`, expected: want.join(", "), mode, want, shown: true, ...sum, ...more };
};
/** Koda's own example: always the same one, and a child is never asked it. */
export const demoOf = (mode: string): Question => finish(mode, exampleFor(mode), { id: `demo-${mode}`, demo: true });

const mixer = createMixer();
const seen = new Map<string, string[]>();
function fresh(mode: string, step: number, size: 0 | 1 | 2, mix: Mixer, from: Map<string, string[]>, liked = false): Sum {
  const last = from.get(mode) ?? [], example = signature(exampleFor(mode)), tools = toolsFor(step, size, mix.random, liked);
  let sum = made(mode, tools);
  for (let i = 0; i < 120 && (last.includes(signature(sum)) || signature(sum) === example); i += 1) sum = made(mode, tools);
  from.set(mode, [...last, signature(sum)].slice(-10));
  return sum;
}

export interface Setup {
  mode?: string; modes?: string[]; practice?: boolean; questionsPerRound?: number;
  /** The unit's challenge, asked last in practice. */
  challenge?: string;
  /** A group race: everybody gets the same questions. */
  seed?: string;
  path?: "core" | "extra";
}
/** A lesson's settings: authored under `question`, or flat from the activity's defaults. */
export interface Params extends Setup { question?: Setup }
export const setupOf = (params: Params): Setup => ({ ...params, ...params.question });

const SIZES = [0, 1, 1, 2, 2] as const;
/** The picture steps back: from here on the child asks for it. */
const ALONE = 4;

/** Question `index` of a round: harder as it goes on, and `pace` moves it one step sooner or later. */
export function questionFor(params: Params, index: number, pace: Pace = 0): Question {
  const { mode = "m09-01", modes = [], practice, seed, challenge, questionsPerRound = 5 } = setupOf(params);
  const mix = seed ? createMixer(seededRandom(`${seed}-${mode}-${index}`)) : mixer, from = seed ? new Map<string, string[]>() : seen;
  if (practice && modes.length) {
    if (challenge && index === questionsPerRound) return finish(challenge, fresh(challenge, 1, 1, mix, from, !seed), { shown: false });
    const turn = index + modes.length - 1, kind = modes[turn % modes.length], again = index > modes.length;
    // The second time round asks how many in each. The challenge is about everyone, so here only full ones count.
    return finish(kind, fresh(kind, kind === "m09-04" ? 3 : again ? 2 : 1, again ? 2 : 1, mix, from, !seed), { shown: false });
  }
  // A worksheet counts from 0.
  const step = ((index + 4) % 5) + 1, size = Math.min(2, Math.max(0, SIZES[step - 1] + (seed ? 0 : pace))) as 0 | 1 | 2;
  return finish(mode, fresh(mode, step, size, mix, from, !seed), { shown: mode !== "m09-02" && (step < ALONE || pace < 0) || mode === "m09-05" });
}
