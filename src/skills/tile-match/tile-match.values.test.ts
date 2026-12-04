import { describe, expect, it } from "vitest";
import lessonsJson from "./lessons.json";
import { buildBoard } from "./internal/board";
import type { Face } from "./internal/faces";
import { specAt, type TileSetup } from "./internal/questions";
import { seededRandom } from "./internal/rng";
import { TOPICS } from "./internal/values";

/*
 * Every face is worked out again here, from its text or picture, without the
 * generator's help — so a group that only *says* it is equal fails.
 */

const lessons = lessonsJson.lessons as unknown as { id: string; params: { question: TileSetup } }[];

const VULGAR: Record<string, string> = { "½": "1/2", "⅓": "1/3", "⅔": "2/3", "¼": "1/4", "¾": "3/4", "⅕": "1/5", "⅖": "2/5", "⅗": "3/5", "⅘": "4/5", "⅙": "1/6", "⅚": "5/6", "⅛": "1/8", "⅜": "3/8", "⅝": "5/8", "⅞": "7/8" };

/** A face's value as a number, or null when it is words the test does not read. */
function evaluate(face: Face): number | null {
  switch (face.kind) {
    case "dots": case "tenframe": case "objects": case "word": return face.n;
    case "blocks": return face.hundreds * 100 + face.tens * 10 + face.ones;
    case "array": return face.rows * face.cols;
    case "pie": case "bar": return face.num / face.den;
    case "grid": return face.n / 100;
    case "area": return face.w * face.h;
    case "cubes": return face.l * face.w * face.h;
    case "numberline": return face.at;
    case "money": return face.notes.reduce((a, b) => a + b, 0);
    case "clock": case "picture": case "ratio": return null;
    default: return expression(face.text);
  }
}

function expression(raw: string): number | null {
  let t = raw.replace(/[៛$£,]/g, "").trim();
  if (/[a-wyz]/i.test(t.replace(/\b(of|r)\b/g, ""))) return null; // words, or algebra handled elsewhere
  if (/x/.test(t)) return null;
  t = t.replace(/(\d)\s+([½⅓⅔¼¾⅕⅖⅗⅘⅙⅚⅛⅜⅝⅞])/g, "($1+$2)"); // 1 ¼
  t = t.replace(/(\d+)\s+(\d+\/\d+)/g, "($1+$2)"); // 1 2/7
  for (const [v, f] of Object.entries(VULGAR)) t = t.split(v).join(`(${f})`);
  t = t.replace(/(\d+)%\s*of\s*/g, "($1/100)*").replace(/\)\s*of\s*/g, ")*").replace(/%/g, "/100");
  t = t.replace(/√(\d+)/g, "Math.sqrt($1)").replace(/(\d+)²/g, "($1**2)").replace(/(\d+)³/g, "($1**3)");
  t = t.replace(/×/g, "*").replace(/÷/g, "/").replace(/−/g, "-");
  t = t.replace(/(?<![\d.])(\d+)\/(\d+)/g, "($1/$2)");
  if (/\br\b/.test(t)) return null;
  if (!/^[\d\s+\-*/().Mathsqr]*$/.test(t)) return null;
  // eslint-disable-next-line no-new-func
  return Function(`"use strict"; return (${t});`)() as number;
}

const close = (a: number, b: number) => Math.abs(a - b) < 1e-9;

describe("every face in a group is worth the same", () => {
  for (const lesson of lessons) {
    it(lesson.id, () => {
      for (let s = 0; s < 25; s += 1) {
        const spec = specAt(lesson.params.question, (s % 5) + 1);
        const board = buildBoard(spec, seededRandom(`v-${lesson.id}-${s}`), s % 2 ? "KH" : "GB");
        if (board.kind === "property" || board.kind === "picture") continue;
        for (const g of board.groups) {
          const values = g.faces.map(evaluate).filter((v): v is number => v !== null);
          if (g.key.startsWith("bond")) {
            expect(values.reduce((a, b) => a + b, 0), `${lesson.id} ${g.value}`).toBe(Number(g.key.slice(4).split("-")[0]));
            continue;
          }
          if (g.key.startsWith("fam") || g.key.startsWith("m")) continue; // a family is three numbers; money is checked below
          if (/^r\d+-\d+$/.test(g.key) && g.faces.some((f) => f.text.includes(" r "))) {
            // A remainder: n ÷ d is q r r, and d × q + r is n.
            const [n, d] = g.key.slice(1).split("-").map(Number);
            const [q, r] = g.value.split(" r ").map(Number);
            expect(d * q + r, g.value).toBe(n);
            expect(r).toBeLessThan(d);
            continue;
          }
          for (const v of values) expect(close(v, values[0]), `${lesson.id}: ${g.faces.map((f) => f.text).join(" | ")}`).toBe(true);
        }
      }
    });
  }

  it("money: two handfuls and the written amount agree", () => {
    for (let s = 0; s < 50; s += 1) {
      for (const region of ["KH", "US", "GB"] as const) {
        const board = buildBoard({ topic: "money", groups: [5, 5] }, seededRandom(`m-${s}`), region);
        for (const g of board.groups) {
          const amount = Number(g.key.slice(1));
          for (const f of g.faces) if (f.kind === "money") expect(f.notes.reduce((a, b) => a + b, 0)).toBe(amount);
        }
      }
    }
  });

  it("property boards: every tile follows its group's rule", () => {
    const isPrime = (n: number) => n > 1 && Array.from({ length: n - 2 }, (_, i) => i + 2).every((d) => n % d !== 0);
    for (const id of ["odd-or-even", "multiples-of", "prime-or-not", "round-it"]) {
      const lesson = lessons.find((l) => l.id === id)!;
      for (let s = 0; s < 30; s += 1) {
        const board = buildBoard(specAt(lesson.params.question, 1), seededRandom(`p-${id}-${s}`));
        for (const t of board.tiles) {
          const n = Number(t.face.text);
          const rule = board.groups[t.group].property!;
          if (rule === "even") expect(n % 2).toBe(0);
          else if (rule === "odd") expect(n % 2).toBe(1);
          else if (rule === "prime") expect(isPrime(n)).toBe(true);
          else if (rule === "composite") expect(isPrime(n)).toBe(false);
          else if (rule.startsWith("multiple-")) {
            const k = Number(rule.split("-")[1]);
            expect(n % k).toBe(0);
            for (const other of [3, 4, 5].filter((o) => o !== k)) expect(n % other, `${n} is also a multiple of ${other}`).not.toBe(0);
          } else if (rule.startsWith("round-")) expect(Math.round(n / 10) * 10).toBe(Number(rule.slice(6)));
        }
      }
    }
  });

  it("algebra: substitution, like terms and equations hold", () => {
    for (let s = 0; s < 40; s += 1) {
      const sub = buildBoard({ topic: "substitute", groups: [6, 6] }, seededRandom(`a-${s}`));
      for (const g of sub.groups) {
        const x = Number(g.key.split("-")[1]);
        for (const f of g.faces) {
          const m = f.text.match(/^(.*), x = \d+$/);
          if (!m) continue;
          const value = Function("x", `return ${m[1].replace(/(\d)x/g, "$1*x").replace(/−/g, "-")};`)(x) as number;
          expect(value, f.text).toBe(Number(g.value.replace("−", "-")));
        }
      }
      const solve = buildBoard({ topic: "solve", groups: [6, 6] }, seededRandom(`s-${s}`));
      for (const g of solve.groups) {
        const x = Number(g.key.slice(2));
        for (const f of g.faces) {
          if (f.text.startsWith("x =")) continue;
          const [lhs, rhs] = f.text.split(" = ");
          const value = Function("x", `return ${lhs.replace(/(\d)x/g, "$1*x").replace(/÷/g, "/").replace(/−/g, "-")};`)(x) as number;
          expect(value, f.text).toBe(Number(rhs));
        }
      }
    }
  });
});

describe("new topics: every face is worth the group's value", () => {
  const groupsOf = (topic: string, n = 200) => {
    const rand = seededRandom(`new-${topic}`);
    const out = [];
    for (let i = 0; i < n; i += 1) {
      const g = TOPICS[topic].make({ rand, region: "INTL", p: {}, art: [] });
      if (g) out.push(g);
    }
    return out;
  };
  const minutes = (t: string) => {
    const [h, m] = t.split(":").map(Number);
    return h * 60 + m;
  };

  it("elapsed time: start ± minutes lands on the clock", () => {
    for (const g of groupsOf("elapsed")) {
      const at = minutes(g.value);
      for (const f of g.faces) {
        if (f.kind === "clock") expect(f.h * 60 + f.m, g.value).toBe(at);
        const m = f.text.match(/^(\d+:\d\d) ([+−]) (\d+) min$/);
        if (m) {
          let t = minutes(m[1]) + (m[2] === "+" ? 1 : -1) * Number(m[3]);
          t = ((t - 60) % 720 + 720) % 720 + 60; // 12-hour clock, hours 1–12
          expect(t, f.text).toBe(at);
        }
      }
    }
  });

  it("time to five minutes: clock, digits and words agree", () => {
    for (const g of groupsOf("clock-5")) {
      const at = minutes(g.value);
      for (const f of g.faces) {
        if (f.kind === "clock") expect(f.h * 60 + f.m).toBe(at);
        const past = f.text.match(/^(\d+) past (\d+)$/);
        if (past) expect(Number(past[2]) * 60 + Number(past[1])).toBe(at);
        const to = f.text.match(/^(\d+) to (\d+)$/);
        if (to) expect(((Number(to[2]) * 60 - Number(to[1]) - 60 + 720) % 720) + 60).toBe(at);
      }
      expect(at % 5).toBe(0);
    }
  });

  it("two-step equations solve to the group's x", () => {
    for (const g of groupsOf("solve2")) {
      const x = Number(g.value.replace("x = ", ""));
      for (const f of g.faces) {
        const lin = f.text.match(/^(\d+)x ([+−]) (\d+) = (\d+)$/);
        if (lin) expect(Number(lin[1]) * x + (lin[2] === "+" ? 1 : -1) * Number(lin[3]), f.text).toBe(Number(lin[4]));
        const br = f.text.match(/^(\d+)\(x \+ (\d+)\) = (\d+)$/);
        if (br) expect(Number(br[1]) * (x + Number(br[2])), f.text).toBe(Number(br[3]));
      }
    }
  });

  it("tallies and shapes show their own count", () => {
    for (const g of groupsOf("tally")) for (const f of g.faces) if (f.kind === "tally") expect(String(f.n)).toBe(g.value);
    for (const g of groupsOf("shapes")) {
      const n = Number(g.key.replace("sides", ""));
      for (const f of g.faces) {
        if (f.kind === "shape") expect(f.sides).toBe(n);
        const m = f.text.match(/^(\d+) (sides|corners)$/);
        if (m) expect(Number(m[1])).toBe(n);
      }
    }
  });
});
