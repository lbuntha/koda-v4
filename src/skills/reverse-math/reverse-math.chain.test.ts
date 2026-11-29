import { describe, expect, it } from "vitest";
import { skill } from ".";
import {
  apply,
  classifyUndo,
  generateChain,
  isValidChain,
  needsBrackets,
  runForward,
  seededRandom,
  undoValues,
  type Chain,
  type ChainSpec,
} from "./internal/chain";
import { acceptKey, deleteKey, parseEntry, plain, resolveDisplay, sameValue, undoLabel, type Region } from "./internal/format";
import { buildQuestion, equationText, modeOf, type ReverseQuestion, type ReverseSetup } from "./internal/questions";

/* ---------- an independent calculator, so the answer key is not checked against itself ---------- */

/** Evaluates "3x + 5", "(x + 4) × 3", "x ÷ 4 − 3" for a value of x, with real precedence. */
function evaluateEquation(text: string, x: number): { left: number; right: number } {
  const [lhs, rhs] = text.split("=").map((s) => s.trim());
  const js = lhs
    .replace(/(\d)x/g, "$1*x")
    .replace(/×/g, "*")
    .replace(/÷/g, "/")
    .replace(/−/g, "-")
    .replace(/,/g, "")
    .replace(/[$£]/g, "");
  // eslint-disable-next-line no-new-func
  const left = new Function("x", `return ${js};`)(x) as number;
  return { left, right: Number(rhs.replace(/,/g, "")) };
}

/** Undo by hand, from the output back, with no help from chain.ts. */
function undoByHand(chain: Chain): number[] {
  const out: number[] = [];
  let v = chain.output;
  for (const s of [...chain.steps].reverse()) {
    if (s.op === "+") v -= s.n;
    else if (s.op === "-") v += s.n;
    else if (s.op === "*") v /= s.n;
    else if (s.op === "/") v *= s.n;
    else v = (v * s.n) / (s.n - 1);
    out.push(v);
  }
  return out;
}

const lessons = skill.lessons;
const setupOf = (id: string): ReverseSetup => (lessons.find((l) => l.id === id)!.params as { question: ReverseSetup }).question;

describe("the chain generator", () => {
  const spec: ChainSpec = { ops: ["+", "-", "*", "/"], steps: [2, 3], start: [2, 30], max: 200, operand: [1, 40] };

  it("keeps every value whole and inside 1..max, and never cancels a step", () => {
    const rand = seededRandom("bounds");
    for (let i = 0; i < 500; i += 1) {
      const c = generateChain(spec, rand);
      let v = c.start;
      for (let k = 0; k < c.steps.length; k += 1) {
        const s = c.steps[k];
        v = apply(v, s);
        expect(Number.isInteger(v)).toBe(true);
        expect(v).toBeGreaterThanOrEqual(1);
        expect(v).toBeLessThanOrEqual(200);
        if (k > 0) {
          const p = c.steps[k - 1];
          const undoes = { "+": "-", "-": "+", "*": "/", "/": "*" } as Record<string, string>;
          expect(undoes[p.op] === s.op && p.n === s.n).toBe(false);
        }
        if (s.op === "*" || s.op === "/") expect(s.n).toBeGreaterThan(1);
      }
      expect(v).toBe(c.output);
      expect(c.output).not.toBe(c.start);
    }
  });

  it("undoes back to the start, matching a hand calculation", () => {
    const rand = seededRandom("undo");
    for (let i = 0; i < 300; i += 1) {
      const c = generateChain(spec, rand);
      const rows = undoValues(c);
      expect(rows).toEqual(undoByHand(c));
      expect(rows[rows.length - 1]).toBe(c.start);
      expect(runForward(rows[rows.length - 1], c.steps)).toBe(c.output);
    }
  });

  it("honours mustUse and both bracket rules", () => {
    const rand = seededRandom("rules");
    for (let i = 0; i < 200; i += 1) {
      expect(generateChain({ ...spec, mustUse: ["*"] }, rand).steps.some((s) => s.op === "*")).toBe(true);
      expect(needsBrackets(generateChain({ ...spec, steps: [2, 2], brackets: "never" }, rand).steps)).toBe(false);
      expect(needsBrackets(generateChain({ ...spec, steps: [2, 2], brackets: "require" }, rand).steps)).toBe(true);
    }
  });

  it("avoids repeats within a round while it can, then allows one rather than hang", () => {
    const tiny: ChainSpec = { ops: ["+"], steps: [1, 1], start: [1, 2], max: 4, operand: [1, 2] };
    const seen = new Set<string>();
    const rand = seededRandom("tiny");
    const keys = Array.from({ length: 4 }, () => generateChain(tiny, rand, seen)).map((c) => `${c.start}${c.steps[0].n}`);
    expect(new Set(keys).size).toBe(4);
    expect(() => generateChain(tiny, rand, seen)).not.toThrow();
  });

  it("throws on a spec nothing can satisfy", () => {
    expect(() => generateChain({ ops: ["/"], steps: [1, 1], start: [7, 7], max: 7, factors: [2] }, seededRandom("x"))).toThrow(/no chain fits/);
  });

  it("only accepts chains that meet the spec", () => {
    expect(isValidChain(spec, { start: 5, steps: [{ op: "+", n: 3 }, { op: "-", n: 3 }], output: 5 })).toBe(false);
    expect(isValidChain(spec, { start: 5, steps: [{ op: "*", n: 2 }, { op: "+", n: 3 }], output: 13 })).toBe(true);
  });
});

describe("naming a mistake", () => {
  const chain: Chain = { start: 7, steps: [{ op: "*", n: 2 }, { op: "+", n: 3 }], output: 17 };
  it("spots doing the step again, the wrong order, an unchanged number and a slip", () => {
    expect(classifyUndo(chain, 0, 17, 20)).toBe("same_op");
    expect(classifyUndo(chain, 0, 17, 8.5)).toBe("wrong_order");
    expect(classifyUndo(chain, 0, 17, 17)).toBe("kept_output");
    expect(classifyUndo(chain, 0, 17, 15)).toBe("off_by_one");
    expect(classifyUndo(chain, 1, 14, 28)).toBe("same_op");
  });
});

describe("display and typing", () => {
  it("shows money in the learner's currency", () => {
    expect(plain(15, resolveDisplay({ kind: "money", rielUnit: 500 }, "KH"))).toBe("7,500");
    expect(plain(250, resolveDisplay({ kind: "money", rielUnit: 100 }, "KH"))).toBe("25,000");
    expect(plain(25, resolveDisplay({ kind: "money", unit: 0.1 }, "KH"))).toBe("2.50");
    expect(resolveDisplay({ kind: "money" }, "GB").currency).toBe("pound");
    expect(resolveDisplay({ kind: "money" }, "US").currency).toBe("dollar");
  });

  it("reads typed money, decimals and times back into chain units", () => {
    const riel = resolveDisplay({ kind: "money", rielUnit: 500 }, "KH");
    expect(parseEntry("7500", riel)).toBe(15);
    expect(parseEntry("7550", riel)).toBeNull();
    const dec = resolveDisplay({ unit: 0.1 }, "INTL");
    expect(parseEntry("4.8", dec)).toBe(48);
    expect(parseEntry("4.", dec)).toBeNull();
    const time = resolveDisplay({ kind: "time" }, "INTL");
    expect(parseEntry("9:10", time)).toBe(110);
    expect(parseEntry("9:07", time)).toBeNull();
    expect(sameValue(parseEntry("2:15", time)!, 171, time)).toBe(true); // 2:15 pm = 14:15
  });

  it("types the way a child types: no leading zero, a colon for times, one point", () => {
    const n = resolveDisplay(undefined, "INTL");
    expect(acceptKey("0", "5", n)).toBeNull();
    expect(acceptKey("", ".", n)).toBeNull();
    const time = resolveDisplay({ kind: "time" }, "INTL");
    expect(["9", "1", "0"].reduce((t, k) => acceptKey(t, k, time)!, "")).toBe("9:10");
    expect(deleteKey("9:10", time)).toBe("91");
    const dec = resolveDisplay({ unit: 0.1 }, "INTL");
    expect(acceptKey("4.8", "1", dec)).toBeNull();
    expect(acceptKey("4.8", ".", dec)).toBeNull();
  });
});

/* ---------- every lesson, many plays ---------- */

const REGIONS: Region[] = ["INTL", "KH", "GB"];
const PLAYS = 40;

function checkQuestion(q: ReverseQuestion, label: string) {
  const { chain, display: d } = q;
  /** x as the child sees it: in riel, dollars or plain numbers. */
  const shown = (v: number) => Number(plain(v, d).replace(/,/g, ""));
  expect(q.expected, label).toBeTruthy();
  switch (q.mode) {
    case "forward":
      expect(q.rows[q.rows.length - 1], label).toBe(chain.output);
      break;
    case "pick-undo": {
      const s = chain.steps[0];
      const sym = { "+": "−", "-": "+", "*": "÷", "/": "×" }[s.op as "+"];
      expect(q.choices![q.answer!].label.startsWith(sym), label).toBe(true);
      expect(new Set(q.choices!.map((c) => c.label)).size, label).toBe(q.choices!.length);
      break;
    }
    case "undo-order":
      expect(q.order!.map((i) => q.choices![i].label), label).toEqual([...chain.steps].reverse().map((s) => undoLabel(s, d)));
      expect(q.order!.every((v, i) => v === i), `${label} starts unsolved`).toBe(false);
      break;
    case "find-rule": {
      // Apply each card's written rule to every pair: only the answer fits all.
      const fitsAll = (labelText: string) => q.pairs!.every(([a, b]) => {
        let v = a;
        for (const part of labelText.split(" then ")) {
          const [op, nText] = part.trim().split(" ");
          const n = Number(nText);
          v = op === "+" ? v + n : op === "−" ? v - n : op === "×" ? v * n : v / n;
        }
        return v === b;
      });
      expect(q.choices!.map((c) => fitsAll(c.label)), label).toEqual(q.choices!.map((_, i) => i === q.answer));
      expect(q.pairs!.length, label).toBe(3);
      for (const [a, b] of q.pairs!) expect(Math.min(a, b), `${label} keeps pairs above 0`).toBeGreaterThanOrEqual(1);
      break;
    }
    case "check":
      expect(q.claim!.right, label).toBe(q.claim!.value === chain.start);
      expect(q.answer, label).toBe(q.claim!.right ? 0 : 1);
      if (q.equation) expect(evaluateEquation(q.equation, shown(chain.start)).left, label).toBeCloseTo(shown(chain.output));
      break;
    default: {
      expect(q.rows, label).toEqual(undoByHand(chain));
      expect(q.rows[q.rows.length - 1], label).toBe(chain.start);
      if (q.equation) {
        const { left, right } = evaluateEquation(q.equation, shown(chain.start));
        expect(left, label).toBeCloseTo(right);
      }
      if (q.mode === "think") {
        expect(q.order!.map((i) => q.choices![i].label).length, label).toBe(chain.steps.length);
        expect(new Set(q.choices!.map((c) => c.label)).size, label).toBe(q.choices!.length);
      }
      if (q.setupStage === "pick-equation") {
        const right = q.choices![q.answer!].label;
        expect(evaluateEquation(right, shown(chain.start)).left, label).toBeCloseTo(shown(chain.output));
        for (const c of q.choices!) {
          if (c.label === right) continue;
          // A wrong equation must not also be solved by the answer.
          expect(evaluateEquation(c.label, shown(chain.start)).left, `${label}: ${c.label}`).not.toBeCloseTo(shown(chain.output));
        }
      }
    }
  }
  if (q.words && q.mode === "story") {
    // The story states the end, in the display's own terms.
    expect(q.words, label).toContain(plain(chain.output, d));
  }
}

describe("every lesson's questions", () => {
  for (const lesson of lessons) {
    it(`${lesson.id}: ${PLAYS} plays have one right answer and match an independent check`, () => {
      const setup = setupOf(lesson.id);
      for (const region of REGIONS) {
        const seen = new Set<string>();
        for (let i = 1; i <= PLAYS; i += 1) {
          const q = buildQuestion(setup, i, `${lesson.id}-${region}-${i > (setup.questionsPerRound ?? 6) ? "b" : "a"}`, region, seen);
          expect(q.mode).toBe(modeOf(setup, i));
          checkQuestion(q, `${lesson.id} ${region} #${i}`);
        }
      }
    });
  }

  it("draws different numbers on a new play of the same lesson", () => {
    const setup = setupOf("two-boxes");
    const a = Array.from({ length: 6 }, (_, i) => buildQuestion(setup, i + 1, "play-one").expected);
    const b = Array.from({ length: 6 }, (_, i) => buildQuestion(setup, i + 1, "play-two").expected);
    expect(a).not.toEqual(b);
  });

  it("gives the same question for the same seed and index (StrictMode, resume)", () => {
    const setup = setupOf("think-harder");
    expect(buildQuestion(setup, 3, "same")).toEqual(buildQuestion(setup, 3, "same"));
  });

  it("does not repeat a question inside one round", () => {
    for (const lesson of lessons) {
      const setup = setupOf(lesson.id);
      const seen = new Set<string>();
      const n = setup.questionsPerRound ?? 6;
      const keys = Array.from({ length: n }, (_, i) => buildQuestion(setup, i + 1, "round", "INTL", seen))
        .map((q) => `${q.chain.start}|${q.chain.steps.map((s) => s.op + s.n).join()}`);
      expect(new Set(keys).size, lesson.id).toBe(n);
    }
  });

  it("practice cycles through every mode in its mix", () => {
    for (const lesson of lessons.filter((l) => setupOf(l.id).practice)) {
      const setup = setupOf(lesson.id);
      const modes = new Set(Array.from({ length: setup.questionsPerRound! }, (_, i) => `${modeOf(setup, i + 1)}`));
      const wanted = new Set(setup.mix!.map((m) => m.mode));
      expect(modes, lesson.id).toEqual(wanted);
    }
  });
});

describe("equations", () => {
  it("writes the order of operations the chain really uses", () => {
    const d = resolveDisplay(undefined, "INTL");
    expect(equationText([{ op: "*", n: 3 }, { op: "+", n: 5 }], 26, d)).toBe("3x + 5 = 26");
    expect(equationText([{ op: "+", n: 4 }, { op: "*", n: 3 }], 27, d)).toBe("(x + 4) × 3 = 27");
    expect(equationText([{ op: "/", n: 4 }, { op: "-", n: 3 }], 5, d)).toBe("x ÷ 4 − 3 = 5");
    expect(equationText([{ op: "*", n: 2 }, { op: "+", n: 3 }, { op: "*", n: 4 }], 44, d)).toBe("(2x + 3) × 4 = 44");
  });
});
