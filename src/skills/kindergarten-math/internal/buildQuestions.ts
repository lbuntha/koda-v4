import { createMixer, nextId, type Line, type Mixer } from "../../kit/early";
import type { RoundQuestion } from "../../kit";
import type { BuildMode } from "./modes";
import { TOYS } from "./tapEveryday";
import { addLine, say, takeLine, withNumber, words } from "./say";
import { setupOf, type Params } from "./setup";

/** Leave exactly `n` things in the box, then press the tick. */
export interface BuildQuestion extends RoundQuestion {
  line: Line;
  n: number;
  thing: string;
  /** How many there are to move: more than are needed, so stopping is the child's choice. */
  ready: number;
  /** How many are in the box to begin with. The rest wait in the tray. */
  begin: number;
  /** Counting aloud goes on from here: "four, five" after three. */
  countFrom: number;
  /** Written under the picture once it is right. */
  sum?: string;
  /** The crate they go on to fill: `start` are in it already. */
  crate?: { start: number; capacity: number };
  /** The number to make, shown large. */
  target?: number;
  /** What the coins buy. */
  toy?: string;
  /** Lay the things along a pencil this many blocks long. */
  ruler?: boolean;
}

type Draft = Pick<BuildQuestion, "n" | "thing"> & Partial<Pick<BuildQuestion, "ready" | "begin" | "countFrom" | "sum" | "crate" | "target" | "toy" | "ruler">> & { line: string };
type Choose = (lo: number, hi: number) => number;

const fill = (capacity: number, thing: string, line: string, n: number): Draft => ({ line, n, thing, crate: { start: capacity - n, capacity }, sum: `${capacity - n} + ${n} = ${capacity}` });


const DRAFTS: Record<BuildMode, (pick: Choose, step: number, mix: Mixer) => Draft> = {
  "make-set": (pick, step) => { const n = pick(3, 5 + step); return { n, thing: "apple", target: n, line: withNumber(words.makeSet, n) }; },
  "fill-five": (pick, step) => fill(5, "apple", words.fillFive, pick(1, 1 + step)),
  "fill-ten": (pick, step) => fill(10, "mango", words.fillTen, pick(1, 3 + step)),
  "build-teen": (pick) => { const n = pick(1, 5); return { n, thing: "star", target: 10 + n, line: withNumber(words.buildTeen, 10 + n), crate: { start: 10, capacity: 20 }, sum: `10 + ${n} = ${10 + n}` }; },
  "fill-twenty": (pick, step) => fill(20, "star", words.fillTwenty, pick(1, 3 + step)),
  "add-more": (pick, step, mix) => {
    const n = pick(1, 2 + step), start = mix.pick("start", [1, 2, 3, 4, 5]);
    return { n, thing: "duck", countFrom: start, crate: { start, capacity: 10 }, line: addLine(n), sum: `${start} + ${n} = ${start + n}` };
  },
  "take-out": (pick, step, mix) => {
    const out = pick(1, 2 + step), n = mix.pick("left", [1, 2, 3, 4]);
    return { n, thing: "apple", ready: n + out, begin: n + out, line: takeLine(out), sum: `${n + out} − ${out} = ${n}` };
  },
  "measure-it": (pick, step) => ({ n: pick(3, 5 + step), thing: "cube-blue", ruler: true, line: words.measure }),
  "pay-coins": (pick, step, mix) => { const n = pick(3, 5 + step); return { n, target: n, thing: "counter", toy: mix.pick("toy", TOYS), line: words.pay }; },
};

const mixer = createMixer();

export function buildQuestion(params: Params, index: number, pace = 0, mix: Mixer = mixer): BuildQuestion {
  const mode = (setupOf(params).mode as BuildMode | undefined) ?? "make-set";
  const step = Math.min(3, Math.max(1, index + pace));
  const pick: Choose = (lo, hi) => mix.pick(mode, Array.from({ length: hi - lo + 1 }, (_, i) => lo + i));
  const { line, ...draft } = DRAFTS[mode](pick, step, mix);
  return { id: nextId(mode), taskKind: `build_${mode}`, expected: String(draft.n), itemCount: draft.n, line: say(line), ready: draft.n + 2, begin: 0, countFrom: 0, ...draft };
}
