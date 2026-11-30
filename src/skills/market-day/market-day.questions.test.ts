import { describe, expect, it } from "vitest";
import { skill } from ".";
import { MODES, buildQuestion, pairFits, setupFor, type MarketQuestion, type MarketSetup } from "./internal/questions";
import { NOTES, RIEL_STEPS_PER_DOLLAR, fewestFrom, money, parseTyped, sum, typed, waysToPay } from "./internal/money";
import { marketHints } from "./internal/hints";

const setups = skill.lessons.map((l) => [l.id, (l.params as { question: MarketSetup }).question] as const);
const live = { tray: [], counted: 0, placed: [], days: 0 };

describe("money", () => {
  it("writes riel with a separator and the ៛ sign, dollars with $", () => {
    expect(money(15, "KHR")).toBe("1,500 ៛");
    expect(money(100, "KHR")).toBe("10,000 ៛");
    expect(money(15, "USD")).toBe("$15");
  });

  it("reads back what it types", () => {
    for (const c of ["KHR", "USD"] as const) for (const s of [1, 7, 15, 99, 100]) expect(parseTyped(typed(s, c), c)).toBe(s);
    expect(parseTyped("150", "KHR")).toBeNull(); // not a whole 100 ៛
  });

  it("finds the fewest notes from a wallet, not from notes the child does not have", () => {
    expect(fewestFrom(15, [10, 5, 1])).toEqual([10, 5]);
    expect(fewestFrom(15, [5, 5, 5, 1])).toEqual([5, 5, 5]);
    expect(fewestFrom(15, [10, 1])).toBeNull();
  });

  it("$1 is 4,000 ៛", () => {
    expect(money(RIEL_STEPS_PER_DOLLAR, "KHR")).toBe("4,000 ៛");
  });
});

describe.each(setups)("%s", (id, setup) => {
  const qs: MarketQuestion[] = [];
  for (let s = 0; s < 40; s += 1) for (let i = 1; i <= 6; i += 1) qs.push(buildQuestion(setup, i, `${id}-${s}`));

  it("alternates riel and dollars", () => {
    const exchange = qs.every((q) => ["convert", "pay-dollar", "mix-total"].includes(q.mode));
    const cs = new Set(qs.map((q) => q.currency));
    expect(cs.size).toBe(exchange ? 1 : 2);
  });

  it("asks only answerable questions", () => {
    for (const q of qs) {
      const where = `${q.mode} ${q.id}`;
      expect(q.prompt, where).not.toMatch(/[{}]|skills\./);
      expect(q.prompt, where).not.toContain("NaN");
      switch (q.kind) {
        case "choice": {
          const values = q.choices.map((c) => c.value);
          expect(new Set(values).size, where).toBe(values.length);
          expect(values, where).toContain(q.answer);
          for (const c of q.choices) expect(Number.isNaN(Number(c.value)) || Number(c.value) >= 0, where).toBe(true);
          break;
        }
        case "order":
          expect([...q.order!].sort(), where).toEqual(q.choices.map((c) => c.value).sort());
          break;
        case "tray": {
          expect(fewestFrom(q.target!, q.wallet), where).not.toBeNull();
          expect(sum(q.wallet), where).not.toBe(q.target);
          if (q.mode === "two-ways") expect(waysToPay(q.target!, q.wallet).length, where).toBeGreaterThan(1);
          if (q.mode === "fewest") expect(q.fewest, where).toBe(fewestFrom(q.target!, q.wallet)!.length);
          break;
        }
        case "select":
          if (q.mode === "budget") expect(q.select!.length, where).toBeGreaterThan(0);
          else {
            const keys = q.items.map((s) => s.key);
            const fits = keys.flatMap((a, i) => keys.slice(i + 1).map((b) => [a, b])).filter((p) => pairFits(q, p));
            expect(fits.length, where).toBeGreaterThan(0);
          }
          break;
        case "pad":
          expect(q.answerSteps, where).toBeGreaterThan(0);
      }
    }
  });

  it("checks answers by its own rules, not the generator's", () => {
    for (const q of qs) {
      const prices = q.items.map((s) => s.price);
      if (q.mode === "total") expect(Number(q.answer)).toBe(sum(prices));
      if (q.mode === "change") expect(Number(q.answer)).toBe(q.paid! - q.price!);
      if (q.mode === "pay-dollar") expect(Number(q.answer)).toBe(RIEL_STEPS_PER_DOLLAR - q.price!);
      if (q.mode === "estimate") expect(Math.abs(Number(q.answer) - sum(prices))).toBeLessThan(5);
      if (q.mode === "deal") expect(q.answer).toBe(q.deal!.bundle.price < q.deal!.each * 2 ? "bundle" : "each");
      if (q.mode === "enough") expect(q.answer).toBe(prices[0] <= q.have! ? "yes" : "no");
      if (q.mode === "save") expect(Number(q.answer)).toBe(Math.ceil(q.jar!.goal / q.jar!.per));
      if (q.mode === "compare" || q.mode === "read") expect(q.items.map((s) => s.price).length).toBe(new Set(prices).size);
    }
  });

  it("gives teaching lessons a hint ladder", () => {
    if (setup.practice) return;
    for (const q of qs.slice(0, 12)) {
      const rungs = marketHints(q, live);
      expect(rungs.length).toBeGreaterThan(1);
      for (const r of rungs) expect(r).not.toMatch(/[{}]|undefined|NaN|skills\./);
    }
  });
});

it("every mode builds with its practice defaults", () => {
  for (const mode of MODES) {
    const s = setupFor({ modes: [mode], practice: true }, mode);
    for (let i = 1; i <= 50; i += 1) expect(() => buildQuestion({ ...s, modes: [mode] }, i, `p-${mode}-${i}`), mode).not.toThrow();
  }
});

it("uses only real notes", () => {
  for (const [, setup] of setups) for (const n of setup.notes ?? []) expect(NOTES).toContain(n);
});
