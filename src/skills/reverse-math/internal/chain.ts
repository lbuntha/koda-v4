/**
 * Reverse Math's one idea, as data: a start number goes through a chain of
 * steps and comes out as the output. The child is shown the output and undoes
 * the steps, last one first, to find the start.
 *
 * Everything here is pure and seeded, so a lesson is new on every play but a
 * test can pin a seed and know exactly what was asked.
 *
 * Numbers are whole *units*. A lesson that shows money in riel uses a unit of
 * 100, one that shows dollars and cents a unit of 0.1 — the chain never holds a
 * fraction, and only the display multiplies by the unit.
 */

/**
 * `keep` is "spent a third": the value keeps (d−1)/d of itself, `n` being d.
 * It only appears in fraction stories; undoing it is "÷ (d−1), then × d".
 */
export type Op = "+" | "-" | "*" | "/" | "keep";

export interface Step {
  op: Op;
  n: number;
}

export interface Chain {
  start: number;
  steps: Step[];
  output: number;
}

export interface ChainSpec {
  /** The operations a step may use. */
  ops: Op[];
  /** How many steps, inclusive. */
  steps: [number, number];
  /** Range for the start, inclusive. */
  start: [number, number];
  /** Every value along the chain stays in 1..max. */
  max: number;
  /** Range for n on + and −. */
  operand?: [number, number];
  /** + and − only use multiples of this (10 for "add tens"). */
  operandStep?: number;
  /** n for × and ÷. */
  factors?: number[];
  /** d for `keep` ("spent a third" is d = 3). */
  keeps?: number[];
  /** At least one step of each. */
  mustUse?: Op[];
  /**
   * How the chain may be written as an equation. "never" refuses a × or ÷
   * after a + or −, which would need brackets; "require" insists on one.
   */
  brackets?: "never" | "require";
}

export const OP_SYMBOL: Record<Exclude<Op, "keep">, string> = { "+": "+", "-": "−", "*": "×", "/": "÷" };

/* ---------- arithmetic ---------- */

export function apply(value: number, step: Step): number {
  switch (step.op) {
    case "+": return value + step.n;
    case "-": return value - step.n;
    case "*": return value * step.n;
    case "/": return value / step.n;
    case "keep": return (value / step.n) * (step.n - 1);
  }
}

/** The value before `step`, given the value after it. */
export function undo(value: number, step: Step): number {
  switch (step.op) {
    case "+": return value - step.n;
    case "-": return value + step.n;
    case "*": return value / step.n;
    case "/": return value * step.n;
    case "keep": return (value / (step.n - 1)) * step.n;
  }
}

/** The step that undoes this one. `keep` has no single inverse; it stays `keep`. */
export function inverse(step: Step): Step {
  const flip: Record<Op, Op> = { "+": "-", "-": "+", "*": "/", "/": "*", keep: "keep" };
  return { op: flip[step.op], n: step.n };
}

export const runForward = (start: number, steps: readonly Step[]): number =>
  steps.reduce((v, s) => apply(v, s), start);

/**
 * The values the child writes, in the order they write them: the value before
 * the last step, then the one before that, ending with the start.
 */
export function undoValues(chain: Chain): number[] {
  const out: number[] = [];
  let v = chain.output;
  for (let i = chain.steps.length - 1; i >= 0; i -= 1) {
    v = undo(v, chain.steps[i]);
    out.push(v);
  }
  return out;
}

/** Values along the chain going forward: start, after step 1, …, output. */
export function forwardValues(chain: Chain): number[] {
  const out = [chain.start];
  for (const s of chain.steps) out.push(apply(out[out.length - 1], s));
  return out;
}

/** True for a × or ÷ straight after a + or − — written, it needs brackets. */
export const needsBrackets = (steps: readonly Step[]): boolean =>
  steps.some((s, i) => i > 0 && (s.op === "*" || s.op === "/") && (steps[i - 1].op === "+" || steps[i - 1].op === "-"));

/* ---------- mistakes ---------- */

/**
 * Why an undo value is wrong, in this skill's own words:
 *
 * - `same_op`: did the step again instead of undoing it (17 + 3 for "undo + 3")
 * - `wrong_order`: undid the first step first
 * - `kept_output`: wrote the number they started this row from
 * - `off_by_one`: one away
 */
export type UndoMistake = "same_op" | "wrong_order" | "kept_output" | "off_by_one" | "other";

/**
 * Classify the value typed for undo row `row` (0 = the row that undoes the
 * last step). `from` is the value that row starts from, as the child sees it.
 */
export function classifyUndo(chain: Chain, row: number, from: number, typed: number): UndoMistake {
  const step = chain.steps[chain.steps.length - 1 - row];
  const right = undo(from, step);
  if (typed === right) return "other";
  if (row === 0 && chain.steps.length > 1 && typed === undo(from, chain.steps[0]) && chain.steps[0].op !== step.op) {
    return "wrong_order";
  }
  if (step.op !== "keep" && typed === apply(from, step)) return "same_op";
  if (typed === from) return "kept_output";
  if (Math.abs(typed - right) === 1) return "off_by_one";
  return "other";
}

/* ---------- random ---------- */

/** Mulberry32 from a string hash: small, fast, and the same everywhere. */
export function seededRandom(seed: string): () => number {
  let h = 1779033703 ^ seed.length;
  for (let i = 0; i < seed.length; i += 1) {
    h = Math.imul(h ^ seed.charCodeAt(i), 3432918353);
    h = (h << 13) | (h >>> 19);
  }
  let a = h >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const randInt = (rand: () => number, lo: number, hi: number): number =>
  lo + Math.floor(rand() * (hi - lo + 1));

export const pick = <T>(rand: () => number, items: readonly T[]): T => items[Math.floor(rand() * items.length)];

export function shuffle<T>(rand: () => number, items: readonly T[]): T[] {
  const out = items.slice();
  for (let i = out.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rand() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

/* ---------- generation ---------- */

const DEFAULT_FACTORS = [2, 3, 4, 5, 6, 7, 8, 9, 10];

/** Every n this op could use from `value`, keeping the chain inside the spec. */
function choicesFor(spec: ChainSpec, op: Op, value: number): number[] {
  const [lo, hi] = spec.operand ?? [1, Math.max(1, Math.floor(spec.max / 2))];
  const every = spec.operandStep ?? 1;
  const out: number[] = [];
  switch (op) {
    case "+":
    case "-":
      for (let n = Math.ceil(lo / every) * every; n <= hi; n += every) {
        const next = op === "+" ? value + n : value - n;
        if (n > 0 && next >= 1 && next <= spec.max) out.push(n);
      }
      return out;
    case "*":
      return (spec.factors ?? DEFAULT_FACTORS).filter((f) => f > 1 && value * f <= spec.max);
    case "/":
      return (spec.factors ?? DEFAULT_FACTORS).filter((f) => f > 1 && value % f === 0 && value / f >= 1);
    case "keep":
      return (spec.keeps ?? [2, 3, 4]).filter((d) => d > 1 && value % d === 0);
  }
}

const cancels = (a: Step, b: Step): boolean => {
  if (a.op === "keep" || b.op === "keep") return false;
  const inv = inverse(a);
  return inv.op === b.op && inv.n === b.n;
};

const bracketed = (prev: Step | undefined, op: Op): boolean =>
  Boolean(prev && (op === "*" || op === "/") && (prev.op === "+" || prev.op === "-"));

/** A chain that meets the spec, or null. */
export function isValidChain(spec: ChainSpec, chain: Chain): boolean {
  const [minSteps, maxSteps] = spec.steps;
  if (chain.steps.length < minSteps || chain.steps.length > maxSteps) return false;
  if (chain.start < spec.start[0] || chain.start > spec.start[1]) return false;
  const values = forwardValues(chain);
  if (values.some((v) => !Number.isInteger(v) || v < 1 || v > spec.max)) return false;
  if (values[values.length - 1] !== chain.output || chain.output === chain.start) return false;
  for (let i = 0; i < chain.steps.length; i += 1) {
    const s = chain.steps[i];
    if (!spec.ops.includes(s.op)) return false;
    if ((s.op === "*" || s.op === "/") && s.n <= 1) return false;
    if ((s.op === "+" || s.op === "-") && s.n <= 0) return false;
    if (i > 0 && cancels(chain.steps[i - 1], s)) return false;
  }
  for (const op of spec.mustUse ?? []) if (!chain.steps.some((s) => s.op === op)) return false;
  if (spec.brackets === "never" && needsBrackets(chain.steps)) return false;
  if (spec.brackets === "require" && !needsBrackets(chain.steps)) return false;
  return true;
}

function attempt(spec: ChainSpec, rand: () => number): Chain | null {
  const start = randInt(rand, spec.start[0], Math.min(spec.start[1], spec.max));
  const length = randInt(rand, spec.steps[0], spec.steps[1]);
  // Ops the chain still owes, placed at random positions so `mustUse` is met.
  const owed = shuffle(rand, (spec.mustUse ?? []).filter((op) => spec.ops.includes(op)));
  const slots = shuffle(rand, Array.from({ length }, (_, i) => i)).slice(0, owed.length);
  const forced = new Map(slots.map((slot, i) => [slot, owed[i]]));
  const steps: Step[] = [];
  let value = start;
  for (let i = 0; i < length; i += 1) {
    const prev = steps[i - 1];
    const ops = forced.has(i) ? [forced.get(i)!] : shuffle(rand, spec.ops);
    let placed = false;
    for (const op of ops) {
      if (spec.brackets === "never" && bracketed(prev, op)) continue;
      const ns = choicesFor(spec, op, value).filter((n) => !prev || !cancels(prev, { op, n }));
      if (ns.length === 0) continue;
      const step = { op, n: pick(rand, ns) };
      steps.push(step);
      value = apply(value, step);
      placed = true;
      break;
    }
    if (!placed) return null;
  }
  const chain = { start, steps, output: value };
  return isValidChain(spec, chain) ? chain : null;
}

/** Brute-force fallback, so a narrow spec still gets a chain: the first valid one, in order. */
function search(spec: ChainSpec): Chain | null {
  const [lo, hi] = spec.start;
  const ops = spec.ops;
  const walk = (start: number, steps: Step[], value: number, budget: { n: number }): Chain | null => {
    if (budget.n-- <= 0) return null;
    if (steps.length >= spec.steps[0]) {
      const chain = { start, steps, output: value };
      if (isValidChain(spec, chain)) return chain;
    }
    if (steps.length >= spec.steps[1]) return null;
    for (const op of ops) {
      for (const n of choicesFor(spec, op, value)) {
        const found = walk(start, [...steps, { op, n }], apply(value, { op, n }), budget);
        if (found) return found;
      }
    }
    return null;
  };
  for (let start = lo; start <= Math.min(hi, spec.max); start += 1) {
    const found = walk(start, [], start, { n: 20000 });
    if (found) return found;
  }
  return null;
}

/**
 * A fresh chain for this spec. `avoid` is the round's seen set: a repeat is
 * refused while there is anything else to give, then allowed rather than hang.
 * An impossible spec throws, so a bad lesson fails its test, not a child.
 */
export function generateChain(spec: ChainSpec, rand: () => number, avoid?: Set<string>): Chain {
  let fallback: Chain | null = null;
  for (let i = 0; i < 400; i += 1) {
    const chain = attempt(spec, rand);
    if (!chain) continue;
    if (!avoid || !avoid.has(chainKey(chain))) {
      avoid?.add(chainKey(chain));
      return chain;
    }
    fallback ??= chain;
  }
  const chain = fallback ?? search(spec);
  if (!chain) throw new Error(`Reverse Math: no chain fits ${JSON.stringify(spec)}`);
  avoid?.add(chainKey(chain));
  return chain;
}

export const chainKey = (chain: Chain): string =>
  `${chain.start}|${chain.steps.map((s) => `${s.op}${s.n}`).join(",")}`;
