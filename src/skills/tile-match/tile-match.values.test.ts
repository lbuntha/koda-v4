import { describe, expect, it } from "vitest";
import lessonsJson from "./lessons.json";
import { buildBoard } from "./internal/board";
import type { Face } from "./internal/faces";
import { specAt, type TileSetup } from "./internal/questions";
import { seededRandom } from "./internal/rng";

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
