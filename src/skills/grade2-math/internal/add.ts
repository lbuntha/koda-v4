import { seededRandom, type Pace, type RoundQuestion } from "../../kit";
import { createMixer, nextId, type Mixer } from "../../kit/early";
import { CHALLENGES, EXAMPLE, EXCHANGE, keyOf, onesIn, PAPER, POOLS, sized, total, type Pool, type Sum } from "./sums";

/*
 * Two-digit addition: the questions, and the rules of every board, with nothing drawn.
 */

export const MODES = ["jumps", "combine", "exchange", "record", "mental", "check"] as const;
export type Mode = (typeof MODES)[number];
/** What is being added: blocks, or beads on strings of ten. */
export type Look = "blocks" | "beads";
export type Place = "tens" | "ones";

export interface Setup {
  mode?: Mode; modes?: Mode[]; practice?: boolean; questionsPerRound?: number;
  /** A group race: everybody gets the same questions. */
  seed?: string;
}
/** A lesson's settings: authored under `question`, or flat from the activity's defaults. */
export interface Params extends Setup { question?: Setup }
export const setupOf = (params: Params): Setup => ({ ...params, ...params.question });

export interface AddQuestion extends RoundQuestion {
  mode: Mode;
  a: number;
  b: number;
  look: Look;
  demo?: boolean;
  /** Koda's work, with a mistake to put right. */
  fix?: boolean;
  /** The size of one jump, when there is a line to jump on. */
  hop?: number;
  /** A small story: the picture of the things being added. */
  story?: "mango" | "egg" | "shell";
  /** The blocks are drawn beside the sum. */
  drawn?: boolean;
  /** `check`: what Koda says the total is. */
  claim?: number;
}

/* ------------------------------------------------------------ the work */

export type Side = "a" | "b" | "new";
/** Tens that belong together, or loose ones. The new ten remembers the ones it was made from. */
export interface Piece { id: string; side: Side; kind: Place; at: Place | "waiting"; count: number; units: string[] }
export const BOXES = ["total", "carry-tens", "carry-ones", "sum-tens", "sum-ones", "left"] as const;
export type Box = (typeof BOXES)[number];
export interface Work {
  pieces: Piece[];
  /** Picked up, waiting for a column. */
  picked: string | null;
  jumps: number;
  boxes: Partial<Record<Box, string>>;
  /** The box the next digit goes into. */
  box: Box;
  /** `check`: Koda is right, or not. */
  agrees: boolean | null;
}

const tensOf = (n: number) => Math.floor(n / 10);
const onesOf = (n: number) => n % 10;

function pieceOf(side: "a" | "b", kind: Place, n: number, waiting: boolean): Piece {
  const count = kind === "tens" ? tensOf(n) : onesOf(n);
  return { id: `${side}-${kind}`, side, kind, at: waiting ? "waiting" : kind, count, units: kind === "ones" ? Array.from({ length: count }, (_, i) => `${side}${i}`) : [] };
}

/** The boxes a question has, first the one to start in. */
export const boxesOf = ({ mode }: AddQuestion): Box[] =>
  mode === "record" ? ["sum-ones", "carry-ones", "carry-tens", "sum-tens"] : mode === "check" ? ["left"] : ["total"];

export const usesMat = (mode: Mode) => mode === "combine" || mode === "exchange";

export function startOf(q: AddQuestion): Work {
  const { mode, a, b, fix } = q;
  const waiting = mode === "combine" && !fix;
  const pieces = usesMat(mode) || q.drawn
    ? [pieceOf("a", "tens", a, waiting), pieceOf("a", "ones", a, waiting), pieceOf("b", "tens", b, waiting), pieceOf("b", "ones", b, waiting)].filter((p) => p.count > 0)
    : [];
  const work: Work = { pieces, picked: null, jumps: 0, boxes: {}, box: boxesOf(q)[0], agrees: null };
  if (!fix) return work;
  // Koda put one pile in the wrong column, or left the new ten out.
  if (mode === "combine") return { ...work, pieces: pieces.map((p) => (p.id === "b-tens" ? { ...p, at: "ones" } : p)), boxes: { total: String(tensOf(a) * 10 + onesOf(a) + onesOf(b) + tensOf(b)) } };
  const short = String(a + b - 10);
  if (mode === "exchange") return { ...bundle(work)!, boxes: { total: short } };
  return { ...work, boxes: { "sum-tens": short[0], "sum-ones": short[1] } };
}

export const looseOnes = (work: Work) => work.pieces.filter((p) => p.kind === "ones" && p.at === "ones").flatMap((p) => p.units);

/** Ten loose ones become one new ten. It waits: the child decides which column it goes in. */
export function bundle(work: Work): Work | null {
  const ten = looseOnes(work).slice(0, 10);
  if (ten.length < 10) return null;
  const left = work.pieces.flatMap((p) => {
    if (p.kind !== "ones") return [p];
    const units = p.units.filter((id) => !ten.includes(id));
    return units.length ? [{ ...p, units, count: units.length }] : [];
  });
  return { ...work, picked: null, pieces: [...left, { id: "new-tens", side: "new", kind: "tens", at: "waiting", count: 1, units: ten }] };
}
export const pick = (work: Work, id: string): Work => ({ ...work, picked: work.picked === id ? null : id });
export function place(work: Work, id: string | null, at: Place): Work | null {
  const piece = work.pieces.find((p) => p.id === id);
  return piece && piece.at !== at ? { ...work, picked: null, pieces: work.pieces.map((p) => (p === piece ? { ...p, at } : p)) } : null;
}
export const jump = (q: AddQuestion, work: Work): Work | null => (work.jumps < lineOf(q).stops ? { ...work, jumps: work.jumps + 1 } : null);
/** The line starts at the first number and has room to go too far. */
export const lineOf = ({ b, hop = 10 }: AddQuestion) => ({ hop, stops: Math.min(8, b / hop + 2) });

const roomFor = (box: Box) => (box === "total" || box === "left" ? 2 : 1);
/** A full box starts again: no need to rub out first. */
export function typeDigit(work: Work, digit: string): Work {
  const now = work.boxes[work.box] ?? "";
  return { ...work, boxes: { ...work.boxes, [work.box]: now.length < roomFor(work.box) ? now + digit : digit } };
}
export function rubOut(work: Work): Work | null {
  const now = work.boxes[work.box] ?? "";
  return now ? { ...work, boxes: { ...work.boxes, [work.box]: now.slice(0, -1) } } : null;
}

/* ------------------------------------------------------------ judging */

export type Tip = "waiting" | "mixed" | "loose" | "show" | "where" | "place" | "digit" | "tooFew" | "carry" | "carryPlace" | "ones" | "tens" | "jumps" | "mental" | "left" | "agree";
export type Verdict = { is: "right" } | { is: "wrong" | "almost"; tip: Tip };
const RIGHT: Verdict = { is: "right" };
const wrong = (tip: Tip): Verdict => ({ is: "wrong", tip });
/** Not a mistake: something is left to do. */
const almost = (tip: Tip): Verdict => ({ is: "almost", tip });

/** Something to check: the answer is written, right or not. */
export const ready = (q: AddQuestion, { boxes, agrees }: Work): boolean =>
  q.mode === "record" ? Boolean(boxes["sum-tens"] && boxes["sum-ones"]) : q.mode === "check" ? Boolean(boxes.left) && agrees !== null : Boolean(boxes.total);

export function judge(q: AddQuestion, work: Work): Verdict {
  const { a, b, mode, claim = 0 } = q;
  const { pieces, boxes } = work;
  const sum = a + b;
  const answer = Number(boxes.total);
  if (usesMat(mode)) {
    const made = pieces.find((p) => p.side === "new");
    if (made?.at === "waiting") return almost("where");
    if (pieces.some((p) => p.at === "waiting")) return almost("waiting");
    if (made?.at === "ones") return wrong("place");
    if (pieces.some((p) => p.at !== p.kind)) return wrong("mixed");
    // The total alone does not show where the new ten came from.
    if (looseOnes(work).length >= 10) return answer === sum ? almost("show") : wrong("loose");
    return answer === sum ? RIGHT : wrong("digit");
  }
  if (mode === "record") {
    if (Number(boxes["sum-ones"]) !== sum % 10) return wrong("ones");
    if (boxes["carry-ones"]) return wrong("carryPlace");
    if (Number(boxes["sum-tens"]) !== tensOf(sum)) return wrong(boxes["carry-tens"] === "1" ? "tens" : "carry");
    return boxes["carry-tens"] === "1" ? RIGHT : almost("carry");
  }
  if (mode === "check") {
    if (Number(boxes.left) !== claim - b) return wrong("left");
    return work.agrees === (claim === sum) ? RIGHT : wrong("agree");
  }
  return answer === sum ? RIGHT : wrong(q.hop ? "jumps" : "mental");
}

/* ------------------------------------------------------------ questions */

const mix = createMixer();
/** A sum not asked lately. */
function fresh(from: Mixer, name: string, sums: readonly Sum[]): Sum {
  // Written either way round it is the same sum: 25 + 18 is not fresh after 18 + 25.
  const keys = [...new Set(sums.map(keyOf))];
  const key = from.pick(name, keys, Math.min(14, keys.length - 1));
  const ways = sums.filter((sum) => keyOf(sum) === key);
  return ways[Math.floor(from.random() * ways.length)];
}

const ask = (mode: Mode, [a, b]: Sum, more: Partial<AddQuestion> = {}): AddQuestion => ({
  id: nextId(`add-${mode}`), taskKind: `g2-add-${mode}`, prompt: `${a} + ${b}`, expected: String(mode === "check" ? (more.claim ?? a + b) - b : a + b), mode, a, b, look: "blocks", ...more,
});

/** A wrong total for Koda that can still be checked with no ten to open. */
export function wrongTotal([a, b]: Sum, from: Mixer): number {
  const sum = a + b;
  const near = [sum - 1, sum - 10, sum + 1, sum + 10].filter((n) => n < 100 && n % 10 >= b % 10 && tensOf(n) > tensOf(b));
  return from.pick("near", near, 0);
}

/** The five steps of a lesson: a first success, one small change, a mistake to mend, one more, and somewhere new. */
export function lessonQuestion(mode: Mode, index: number, pace: Pace = 0, from: Mixer = mix, paper = false): AddQuestion {
  const step = (index - 1) % 5;
  const steady = pace >= 0;
  const from5 = (pool: Pool) => fresh(from, mode, sized(POOLS[pool], pace));
  switch (mode) {
    case "jumps": {
      const most = [20, 30, 40, 50, 30][step];
      return ask(mode, fresh(from, mode, POOLS.jumps.filter((s) => s[1] === most)), { hop: 10, ...(step === 4 && { story: "shell" as const }) });
    }
    case "combine":
      return ask(mode, from5("combine"), { fix: step === 2 && steady && !paper, look: step === 4 ? "beads" : "blocks" });
    case "exchange": {
      const sums = paper ? (index <= PAPER.length ? [PAPER[index - 1]] : POOLS.exchange) : [...EXCHANGE[step], ...sized(POOLS.exchange, pace).filter((s) => (onesIn(s) === 10) === (step === 1))];
      // On paper the mistake is in the fourth.
      return ask(mode, fresh(from, mode, sums), { fix: step === (paper ? 3 : 2) && steady, look: step === 4 ? "beads" : "blocks" });
    }
    case "record":
      return ask(mode, from5("record"), { drawn: step === 0, fix: step === 2 && steady, ...(step === 4 && { story: "mango" as const }) });
    case "mental":
      return step < 2 ? ask(mode, fresh(from, "fives", POOLS.fives), { hop: 5 }) : ask(mode, from5("mental"), step === 4 ? { story: "egg" } : {});
    case "check": {
      const sum = from5("check");
      // The first is right and the second is not; then it could be either, but the last two differ.
      const right = [true, false, from.random() < 0.5, true, false][step];
      return ask(mode, sum, { claim: right ? total(sum) : wrongTotal(sum, from) });
    }
  }
}

const PRACTICE: Partial<Record<Mode, Pool>> = { combine: "practice-combine", exchange: "practice-exchange", record: "practice-record", mental: "practice-mental" };

export function addQuestion(params: Params, index: number, pace: Pace = 0, paper = false): AddQuestion {
  const { mode = "exchange", modes = [], practice, seed, questionsPerRound = 5 } = setupOf(params);
  const from = seed ? createMixer(seededRandom(`${seed}-${index}`)) : mix;
  if (!practice) return lessonQuestion(mode, index, seed ? 0 : pace, from, paper);
  // The last one is the unit's challenge: beads to pack, with a new ten to show.
  if (index === questionsPerRound) return ask("exchange", fresh(from, "challenge", CHALLENGES), { look: "beads" });
  const asked = modes[(index - 1) % modes.length];
  return ask(asked, fresh(from, `practice-${asked}`, POOLS[PRACTICE[asked]!]));
}

/* ------------------------------------------------------------ Koda's example */

export function demoQuestion(mode: Mode): AddQuestion {
  const more: Partial<Record<Mode, Partial<AddQuestion>>> = { jumps: { hop: 10 }, record: { drawn: true }, mental: { hop: 5 }, check: { claim: total(EXAMPLE.check) } };
  return ask(mode, mode === "mental" ? EXAMPLE.fives : EXAMPLE[mode], { demo: true, ...more[mode] });
}
/** Koda's board, one tap before the end, or done. */
export function demoBoard(q: AddQuestion, finished: boolean): Work {
  const { mode, a, b } = q;
  const work = startOf(q);
  const sum = String(a + b);
  switch (mode) {
    case "combine": {
      const pieces = work.pieces.map((p) => (p.id === "b-ones" && !finished ? p : { ...p, at: p.kind }));
      return { ...work, pieces, picked: finished ? null : "b-ones", boxes: finished ? { total: sum } : {} };
    }
    case "exchange":
      return finished ? { ...place(bundle(work)!, "new-tens", "tens")!, boxes: { total: sum } } : work;
    case "record": {
      const boxes = { "sum-ones": sum[1], "sum-tens": sum[0] };
      return finished ? { ...work, boxes: { ...boxes, "carry-tens": "1" }, box: "carry-tens" } : { ...work, boxes: { "sum-ones": sum[1] }, box: "carry-tens" };
    }
    case "check":
      return { ...work, boxes: { left: String((q.claim ?? 0) - b) }, agrees: finished ? true : null };
    default: {
      const jumps = b / (q.hop ?? 10);
      return { ...work, jumps: finished ? jumps : jumps - 1, boxes: finished ? { total: sum } : {} };
    }
  }
}
/** The one thing the hand taps in the example. */
export const demoTap = ({ mode }: AddQuestion): string =>
  ({ jumps: "jump", mental: "jump", combine: "column-ones", exchange: "bundle", record: "key-1", check: "agree-yes" })[mode];
