import { BOXES, fullOnes, leftOver, needed, type Question } from "./question";

/** What the child has done: what is in each holder, and what is typed. */
export interface Work {
  /** How many are in each holder that is out. */
  out: number[];
  boxes: string[];
  /** The box the next digit goes in. */
  at: number;
  /** The holders are on the table, not behind their button. */
  open: boolean;
}
type Sum = Pick<Question, "kind" | "n" | "size" | "begin">;

const total = (list: readonly number[]) => list.reduce((a, b) => a + b, 0);
export const waiting = (q: Pick<Question, "n">, work: Pick<Work, "out">) => q.n - total(work.out);

export const startOf = (q: Question): Work => ({ out: Array<number>(q.begin).fill(q.kind === "each" ? 0 : q.size), boxes: q.want.map(() => ""), at: 0, open: q.shown });

/** One more holder with as many as it takes, or one more into every holder. `null` cannot be done. */
export function put(q: Sum, work: Work): Work | null {
  const left = waiting(q, work);
  if (q.kind === "each") return left >= work.out.length ? { ...work, out: work.out.map((n) => n + 1) } : null;
  // When only full ones count, the last few stay where they are.
  const fills = q.kind === "left" || q.kind === "fix" ? left >= q.size : left > 0;
  return fills ? { ...work, out: [...work.out, Math.min(q.size, left)] } : null;
}
export function takeBack(q: Sum, work: Work): Work | null {
  if (q.kind === "each") return work.out[0] ? { ...work, out: work.out.map((n) => n - 1) } : null;
  return work.out.length ? { ...work, out: work.out.slice(0, -1) } : null;
}
const ROOM = 2;
export function type(work: Work, digit: string): Work | null {
  const now = work.boxes[work.at];
  if (now.length >= ROOM || now === "0") return null;
  return { ...work, boxes: work.boxes.map((b, i) => (i === work.at ? now + digit : b)) };
}
/** Rubs out the last digit; in an empty box it goes back to the one before. */
export function rubOut(work: Work): Work | null {
  if (work.boxes[work.at]) return { ...work, boxes: work.boxes.map((b, i) => (i === work.at ? b.slice(0, -1) : b)) };
  return work.at ? { ...work, at: work.at - 1 } : null;
}
export const ready = (work: Work) => work.boxes.every(Boolean);
export const isRight = (q: Pick<Question, "want">, work: Work) => work.boxes.every((b, i) => b === q.want[i]);

/** A question about what the child's own numbers say. `null`: the lesson's hint says it better. */
export function tipFor(q: Question, work: Work): "another" | "waiting" | "onlyFull" | "count" | null {
  const typed = Object.fromEntries(BOXES[q.kind].map((box, i) => [box, Number(work.boxes[i])])), full = fullOnes(q), left = leftOver(q);
  if ("left" in typed && typed.left >= q.size) return "another";
  if ((q.kind === "need" || q.kind === "plan") && left > 0 && typed.holders === full) return "waiting";
  if ((q.kind === "full" || q.kind === "left" || q.kind === "plan") && left > 0 && typed.fullOnes === needed(q)) return "onlyFull";
  if ((q.kind === "groups" || q.kind === "each") && (typed.holders ?? typed.inEach) === (q.kind === "each" ? needed(q) : q.size)) return "count";
  return null;
}

/** All of it done. */
export function solutionOf(q: Question): Work {
  let work: Work = { ...startOf(q), open: true };
  const stop = q.kind === "full" ? fullOnes(q) : Infinity;
  for (let next = put(q, work); next && (q.kind === "each" || work.out.length < stop); next = put(q, work)) work = next;
  return { ...work, boxes: [...q.want], at: q.want.length - 1 };
}
/** Fill them one at a time; what to write stays with the child. A times fact has no holders to fill. */
export function walkOf(q: Question): string[] {
  if (q.kind === "exact") return [];
  const start = startOf(q), end = solutionOf(q), puts = q.kind === "each" ? end.out[0] : end.out.length - start.out.length;
  return [...(start.open ? [] : ["open"]), ...Array<string>(puts).fill("put")];
}
/** Koda's own example: one tap before the end, and after it. */
export function exampleOf(q: Question, done: boolean): Work {
  const end = solutionOf(q);
  if (done) return end;
  if (q.kind === "exact") return { ...end, boxes: [q.want[0], ""], at: 1 };
  return { ...(takeBack(q, end) ?? end), boxes: q.want.map(() => ""), at: 0 };
}
/** What the hand taps in the example. */
export const demoTap = (q: Question) => (q.kind === "exact" ? `key-${q.want[1]}` : "put");
