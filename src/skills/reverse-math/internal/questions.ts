import type { RoundQuestion } from "../../kit";
import {
  apply,
  chainKey,
  generateChain,
  inverse,
  pick,
  randInt,
  seededRandom,
  shuffle,
  undo,
  undoValues,
  OP_SYMBOL,
  type Chain,
  type ChainSpec,
  type Step,
} from "./chain";
import { full, plain, resolveDisplay, stepLabel, undoLabel, type Display, type DisplaySpec, type Region } from "./format";
import { tx } from "./i18n";
import { storyText, type StoryKind } from "./stories";

/**
 * Every Reverse Math question, from a lesson's spec, an index and a seed.
 *
 * Pure: the same inputs give the same question, so StrictMode's double render,
 * a resumed practice round and a test all agree on what was asked.
 */

export type Mode =
  | "forward"      // what comes out?
  | "undo"         // what went in? one row per step, last step first
  | "pick-undo"    // which step undoes this one?
  | "undo-order"   // put the undo steps in order
  | "find-rule"    // which rule turns every input into its output?
  | "check"        // is this claimed start right?
  | "think"        // "I think of a number…": build the machine, then undo it
  | "equation"     // 3x + 5 = 26, undone like the machine under it
  | "story";       // a story, drawn as a timeline, undone from the end

export const MODES: readonly Mode[] = ["forward", "undo", "pick-undo", "undo-order", "find-rule", "check", "think", "equation", "story"];

/** One round's worth of a mode: what a lesson's `question` (or one `mix` entry) holds. */
export interface RoundSpec {
  mode?: Mode;
  chain?: ChainSpec;
  display?: DisplaySpec;
  /** Story shape, for `mode: "story"`. */
  story?: StoryKind;
  /** Show the undo step in each row ("17 − 3 ="), or make the child find it. */
  inverse?: "show" | "hide";
}

export interface ReverseSetup extends RoundSpec {
  questionsPerRound?: number;
  practice?: boolean;
  seed?: string;
  /** Practice: question n uses mix[(n − 1) % length], over the lesson's own spec. */
  mix?: RoundSpec[];
}

export interface Choice {
  label: string;
  /** Read by a screen reader where the label is symbols. */
  spoken: string;
}

export interface ReverseQuestion extends RoundQuestion {
  mode: Mode;
  chain: Chain;
  display: Display;
  showInverse: boolean;
  /** Story or "I think of a number" words. */
  words?: string;
  /** The equation being solved, in `equation` mode and once a story's equation is chosen. */
  equation?: string;
  /** A first stage the child must get right before undoing (think, write-equation). */
  setupStage?: "build" | "pick-equation";
  /** Cards for pick-undo, find-rule, check, write-equation and undo-order. */
  choices?: Choice[];
  /** The right choice — or, for undo-order and build, the right card order. */
  answer?: number;
  order?: number[];
  /** find-rule: input → output pairs. */
  pairs?: [number, number][];
  /** check: who claims what. */
  claim?: { name: string; value: number; right: boolean };
  /** Rows to fill, in order, and what each must be. */
  rows: number[];
}

const DEFAULT_CHAIN: ChainSpec = { ops: ["+"], steps: [1, 1], start: [1, 9], max: 10 };

const specAt = (setup: ReverseSetup, index: number): RoundSpec => {
  const mix = setup.mix;
  const own: RoundSpec = { mode: setup.mode, chain: setup.chain, display: setup.display, story: setup.story, inverse: setup.inverse };
  if (!mix || mix.length === 0) return own;
  return { ...own, ...mix[(index - 1) % mix.length] };
};

/** The mode a question uses — teaching lessons have one, practice cycles a mix. */
export const modeOf = (setup: ReverseSetup, index: number): Mode => specAt(setup, index).mode ?? "undo";

const opName = (step: Step): string =>
  step.op === "keep" ? tx("spoken.keep", { part: tx(`fraction.${step.n}`) }) : tx(`spoken.${step.op}`, { n: step.n });

/* ---------- equations ---------- */

/** The chain written with x: "3x + 5 = 26", "(x + 4) × 3 = 27", "x ÷ 4 − 3 = 5". */
export function equationText(steps: readonly Step[], output: number, d: Display, unknown = "x"): string {
  let expr = unknown;
  let loose = false; // a + or − at the top level, so × or ÷ needs brackets
  steps.forEach((s, i) => {
    const n = s.op === "+" || s.op === "-" ? plain(s.n, d) : String(s.n);
    if (s.op === "+" || s.op === "-") {
      expr = `${expr} ${s.op === "+" ? "+" : "−"} ${n}`;
      loose = true;
    } else if (s.op === "*") {
      expr = i === 0 ? `${n}${unknown}` : loose ? `(${expr}) × ${n}` : `${expr} × ${n}`;
      loose = false;
    } else if (s.op === "/") {
      expr = loose ? `(${expr}) ÷ ${n}` : `${expr} ÷ ${n}`;
      loose = false;
    }
  });
  return `${expr} = ${plain(output, d)}`;
}

/* ---------- choices ---------- */

const uniqueChoices = (correct: Choice, others: Choice[], rand: () => number, size = 4): { choices: Choice[]; answer: number } => {
  const seen = new Set([correct.label]);
  const picked: Choice[] = [];
  for (const c of others) {
    if (picked.length >= size - 1) break;
    if (seen.has(c.label)) continue;
    seen.add(c.label);
    picked.push(c);
  }
  const choices = shuffle(rand, [correct, ...picked]);
  return { choices, answer: choices.findIndex((c) => c.label === correct.label) };
};

const stepChoice = (s: Step, d: Display): Choice => ({ label: stepLabel(s, d), spoken: opName(s) });

function pickUndoChoices(step: Step, d: Display, rand: () => number) {
  const inv = inverse(step);
  const other: Step["op"] = step.op === "+" || step.op === "-" ? (step.op === "+" ? "*" : "/") : step.op === "*" ? "+" : "-";
  const near = Math.max(2, inv.n + (rand() < 0.5 ? 1 : -1));
  return uniqueChoices(stepChoice(inv, d), [
    stepChoice(step, d),
    stepChoice({ op: other, n: step.n }, d),
    stepChoice({ op: inv.op, n: near === inv.n ? inv.n + 2 : near }, d),
    stepChoice({ op: inverse({ op: other, n: 1 }).op, n: step.n }, d),
  ], rand);
}

const ruleLabel = (steps: Step[], d: Display): string => steps.map((s) => stepLabel(s, d)).join(tx("rule.then"));
const ruleSpoken = (steps: Step[]): string => steps.map(opName).join(tx("rule.thenSpoken"));
const fits = (steps: Step[], pairs: [number, number][]): boolean =>
  pairs.every(([a, b]) => steps.reduce((v, s) => apply(v, s), a) === b);

function findRule(spec: ChainSpec, d: Display, rand: () => number, seen: Set<string>) {
  // Three inputs the rule keeps whole and above 0; a rule with fewer is redrawn.
  const inputsFor = (rule: Step[], start: number): Set<number> => {
    const inputs = new Set<number>([start]);
    for (let tries = 0; inputs.size < 3 && tries < 200; tries += 1) {
      const a = randInt(rand, spec.start[0], spec.start[1]);
      let v = a;
      let ok = true;
      for (const s of rule) {
        v = apply(v, s);
        if (!Number.isInteger(v) || v < 1 || v > spec.max * 2) ok = false;
      }
      if (ok) inputs.add(a);
    }
    return inputs;
  };
  let chain = generateChain(spec, rand, seen);
  let inputs = inputsFor(chain.steps, chain.start);
  for (let i = 0; i < 30 && inputs.size < 3; i += 1) {
    chain = generateChain(spec, rand, seen);
    inputs = inputsFor(chain.steps, chain.start);
  }
  const rule = chain.steps;
  const pairs = [...inputs].sort((x, y) => x - y).map((a) => [a, rule.reduce((v, s) => apply(v, s), a)] as [number, number]);
  // Wrong rules that each break at least one pair.
  const wrongs: Step[][] = [];
  const first = rule[0];
  const alt = (s: Step): Step[] => [
    inverse(s),
    { op: s.op, n: s.n + 1 },
    { op: s.op, n: Math.max(2, s.n - 1) },
    { op: s.op === "+" ? "*" : s.op === "*" ? "+" : s.op === "-" ? "/" : "-", n: s.n },
  ];
  if (rule.length === 1) for (const w of alt(first)) wrongs.push([w]);
  else {
    wrongs.push([...rule].reverse());
    for (const w of alt(rule[0])) wrongs.push([w, ...rule.slice(1)]);
    for (const w of alt(rule[rule.length - 1])) wrongs.push([...rule.slice(0, -1), w]);
  }
  const usable = wrongs.filter((w) => w.every((s) => s.op === "keep" || s.n > 0) && !fits(w, pairs));
  const choice = (steps: Step[]): Choice => ({ label: ruleLabel(steps, d), spoken: ruleSpoken(steps) });
  return { chain, pairs, ...uniqueChoices(choice(rule), shuffle(rand, usable).map(choice), rand) };
}

/** A start a child might claim by a real mistake, never the right one. */
function wrongClaim(chain: Chain, rand: () => number): number {
  const last = chain.steps[chain.steps.length - 1];
  const candidates = [
    apply(chain.output, last),                       // did the last step again
    chain.steps.length > 1 ? undoValues({ ...chain, steps: [...chain.steps].reverse() }).at(-1)! : NaN, // wrong order
    chain.start + 1,
    chain.start - 1,
    chain.output,
  ].filter((v) => Number.isInteger(v) && v >= 1 && v !== chain.start);
  return candidates.length ? pick(rand, candidates.slice(0, 3)) : chain.start + 2;
}

const NAMES = (region: Region): string[] => tx(region === "KH" ? "names.kh" : "names.world").split(",").map((s) => s.trim());

/* ---------- the builder ---------- */

export function buildQuestion(
  setup: ReverseSetup,
  index: number,
  seed = "reverse-math",
  region: Region = "INTL",
  seen?: Set<string>,
): ReverseQuestion {
  const spec = specAt(setup, index);
  const mode = spec.mode ?? "undo";
  const rand = seededRandom(`${setup.seed ?? seed}:${index}`);
  const display = resolveDisplay(spec.display, region);
  const chainSpec = spec.chain ?? DEFAULT_CHAIN;
  const avoid = seen ?? new Set<string>();
  const showInverse = (spec.inverse ?? "show") === "show" && !setup.practice;
  const base = { id: `rm-${seed}-${index}`, mode, display, showInverse };
  const values = (chain: Chain) => undoValues(chain);
  const join = (vs: number[]) => vs.map((v) => plain(v, display)).join(",");

  switch (mode) {
    case "forward": {
      const chain = generateChain(chainSpec, rand, avoid);
      const rows = chain.steps.map((_, i) => chain.steps.slice(0, i + 1).reduce((v, s) => apply(v, s), chain.start));
      return {
        ...base, chain, rows,
        taskKind: "reverse_forward",
        prompt: tx("prompt.forward"),
        expected: join(rows),
        itemCount: rows.length,
      };
    }
    case "pick-undo": {
      const chain = generateChain({ ...chainSpec, steps: [1, 1] }, rand, avoid);
      const { choices, answer } = pickUndoChoices(chain.steps[0], display, rand);
      return {
        ...base, chain, rows: [], choices, answer,
        taskKind: "reverse_pick_undo",
        prompt: tx("prompt.pickUndo"),
        expected: choices[answer].label,
        itemCount: choices.length,
      };
    }
    case "undo-order": {
      let chain = generateChain(chainSpec, rand, avoid);
      // Cards with two equal labels have no single order; draw again.
      for (let i = 0; i < 20 && new Set(chain.steps.map((s) => undoLabel(s, display))).size < chain.steps.length; i += 1) {
        chain = generateChain(chainSpec, rand, avoid);
      }
      const correct = [...chain.steps].reverse().map((s) => ({ label: undoLabel(s, display), spoken: tx("spoken.undo", { step: opName(s) }) }));
      let choices = shuffle(rand, correct);
      if (choices.every((c, i) => c.label === correct[i].label)) choices = [...choices.slice(1), choices[0]];
      const order = correct.map((c) => choices.findIndex((x) => x.label === c.label));
      return {
        ...base, chain, rows: [], choices, order,
        taskKind: "reverse_undo_order",
        prompt: tx("prompt.undoOrder"),
        expected: correct.map((c) => c.label).join(" | "),
        itemCount: choices.length,
      };
    }
    case "find-rule": {
      const { chain, pairs, choices, answer } = findRule(chainSpec, display, rand, avoid);
      return {
        ...base, chain, rows: [], pairs, choices, answer,
        taskKind: "reverse_find_rule",
        prompt: tx("prompt.findRule"),
        expected: choices[answer].label,
        itemCount: choices.length,
      };
    }
    case "check": {
      const chain = generateChain(chainSpec, rand, avoid);
      const right = (index + randInt(rand, 0, 1)) % 2 === 0;
      const value = right ? chain.start : wrongClaim(chain, rand);
      const name = pick(rand, NAMES(region));
      const choices: Choice[] = [
        { label: tx("claim.yes"), spoken: tx("claim.yes") },
        { label: tx("claim.no"), spoken: tx("claim.no") },
      ];
      return {
        ...base, chain, rows: [], choices, answer: right ? 0 : 1,
        claim: { name, value, right },
        words: tx("claim.says", { name, value: full(value, display) }),
        equation: chainSpec.brackets ? equationText(chain.steps, chain.output, display) : undefined,
        taskKind: "reverse_check",
        prompt: tx("prompt.check"),
        expected: right ? "yes" : "no",
        itemCount: 2,
      };
    }
    case "think": {
      let chain = generateChain(chainSpec, rand, avoid);
      // Two cards that look the same would have no single order; draw again.
      for (let i = 0; i < 20 && new Set(chain.steps.map((s) => stepLabel(s, display))).size < chain.steps.length; i += 1) {
        chain = generateChain(chainSpec, rand, avoid);
      }
      const words = [tx("think.start"), ...chain.steps.map((s) => thinkLine(s)), tx("think.end", { n: plain(chain.output, display) })].join(" ");
      // The machine's steps, plus two that a careless reader would pick.
      const decoys = [inverse(chain.steps[0]), { op: chain.steps[chain.steps.length - 1].op, n: chain.steps[chain.steps.length - 1].n + 1 }];
      const right = chain.steps.map((s) => stepChoice(s, display));
      const labels = new Set(right.map((c) => c.label));
      const extra = decoys.map((s) => stepChoice(s, display)).filter((c) => !labels.has(c.label) && (labels.add(c.label), true));
      const choices = shuffle(rand, [...right, ...extra]);
      const order = right.map((c) => choices.findIndex((x) => x.label === c.label));
      const rows = values(chain);
      return {
        ...base, chain, rows, words, choices, order,
        setupStage: "build",
        taskKind: "reverse_think",
        prompt: tx("prompt.think"),
        expected: join(rows),
        itemCount: rows.length,
      };
    }
    case "equation": {
      const chain = generateChain(chainSpec, rand, avoid);
      const rows = values(chain);
      return {
        ...base, chain, rows,
        equation: equationText(chain.steps, chain.output, display),
        taskKind: "reverse_equation",
        prompt: tx("prompt.equation"),
        expected: join(rows),
        itemCount: rows.length,
      };
    }
    case "story": {
      const kind = spec.story ?? "start";
      const name = pick(rand, NAMES(region));
      const friend = pick(rand, NAMES(region).filter((n) => n !== name));
      const chainFor = kind === "write-equation" ? writeEquationSpec(chainSpec, rand) : chainSpec;
      const chain = generateChain(chainFor, rand, avoid);
      const words = storyText(kind, chain, display, rand, { name, friend });
      const rows = values(chain);
      const q: ReverseQuestion = {
        ...base, chain, rows, words,
        taskKind: `reverse_story_${kind.replace(/-/g, "_")}`,
        prompt: tx("prompt.story"),
        expected: join(rows),
        itemCount: rows.length,
      };
      if (kind === "write-equation") {
        const right = equationText(chain.steps, chain.output, display);
        const { choices, answer } = uniqueChoices(
          { label: right, spoken: right },
          equationDecoys(chain, display).map((e) => ({ label: e, spoken: e })),
          rand,
          3,
        );
        Object.assign(q, { setupStage: "pick-equation", choices, answer });
      }
      return q;
    }
    case "undo":
    default: {
      const chain = generateChain(chainSpec, rand, avoid);
      const rows = values(chain);
      return {
        ...base, mode: "undo", chain, rows,
        taskKind: rows.length > 1 ? "reverse_undo_chain" : "reverse_undo_one",
        prompt: tx("prompt.undo"),
        expected: join(rows),
        itemCount: rows.length,
      };
    }
  }
}

export function thinkLine(s: Step): string {
  if (s.op === "*" && s.n === 2) return tx("think.double");
  if (s.op === "/" && s.n === 2) return tx("think.halve");
  const key = { "+": "add", "-": "sub", "*": "mul", "/": "div", keep: "add" }[s.op];
  return tx(`think.${key}`, { n: s.n });
}

/** Write-equation stories come in three shapes; the lesson's ranges size them. */
function writeEquationSpec(spec: ChainSpec, rand: () => number): ChainSpec {
  const shape = pick(rand, ["mulAdd", "mulSub", "addMul"] as const);
  const base = { ...spec, steps: [2, 2] as [number, number] };
  if (shape === "addMul") return { ...base, ops: ["+", "*"], mustUse: ["+", "*"], brackets: "require" };
  if (shape === "mulSub") return { ...base, ops: ["*", "-"], mustUse: ["*", "-"], brackets: "never" };
  return { ...base, ops: ["*", "+"], mustUse: ["*", "+"], brackets: "never" };
}

function equationDecoys(chain: Chain, d: Display): string[] {
  const [a, b] = chain.steps;
  const swap = (s: Step, t: Step): Step[] => [{ op: s.op, n: t.n }, { op: t.op, n: s.n }];
  const flip = (s: Step): Step => (s.op === "+" ? { op: "-", n: s.n } : s.op === "-" ? { op: "+", n: s.n } : s);
  return [
    equationText(swap(a, b), chain.output, d),
    equationText([a, flip(b)], chain.output, d),
    equationText([flip(a), b], chain.output, d),
    equationText([b, a], chain.output, d),
  ].filter((e) => e !== equationText(chain.steps, chain.output, d));
}

/* ---------- hints ---------- */

/**
 * Hints built from the question on screen and the row the child is on. They
 * run nudge → the step to undo → the worked row, and never give the number.
 */
export function reverseHints(q: ReverseQuestion, row: number, from: number | null): string[] {
  const d = q.display;
  const steps = q.chain.steps;
  switch (q.mode) {
    case "forward": {
      const s = steps[Math.min(row, steps.length - 1)];
      return [tx("hint.forward1"), tx("hint.forward2", { from: plain(from ?? q.chain.start, d), step: stepLabel(s, d) })];
    }
    case "pick-undo":
      return [tx("hint.pick1"), tx("hint.pick2", { step: opName(steps[0]) })];
    case "undo-order":
      return [tx("hint.order1"), tx("hint.order2", { step: stepLabel(steps[steps.length - 1], d) })];
    case "find-rule": {
      const [a, b] = q.pairs![0];
      return [tx("hint.rule1", { a: plain(a, d), b: plain(b, d) }), tx("hint.rule2", { a: plain(a, d) })];
    }
    case "check":
      return [tx("hint.check1", { value: plain(q.claim!.value, d) }), tx("hint.check2", { out: plain(q.chain.output, d) })];
    default: {
      const i = Math.min(row, steps.length - 1);
      const s = steps[steps.length - 1 - i];
      const start = from ?? q.chain.output;
      return [
        row === 0 ? tx("hint.undo1", { out: plain(q.chain.output, d) }) : tx("hint.undoNext"),
        tx("hint.undo2", { step: stepLabel(s, d) }),
        tx("hint.undo3", { step: stepLabel(s, d), undo: undoLabel(s, d), from: plain(start, d) }),
      ];
    }
  }
}

/** "7 × 2 = 14, 14 + 3 = 17": the start run forward, shown when it is right. */
export function forwardCheck(chain: Chain, d: Display): string {
  const parts: string[] = [];
  let v = chain.start;
  for (const s of chain.steps) {
    const next = apply(v, s);
    // A sum is written in plain numbers, like the rows: no currency inside it.
    const label = d.kind === "money" && s.op !== "keep" ? `${OP_SYMBOL[s.op]} ${plain(s.n, d)}` : stepLabel(s, d);
    parts.push(s.op === "keep" ? `${plain(v, d)} ${label} → ${plain(next, d)}` : `${plain(v, d)} ${label} = ${plain(next, d)}`);
    v = next;
  }
  return parts.join(", ");
}

export { undo, chainKey };
