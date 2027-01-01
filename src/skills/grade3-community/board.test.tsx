import { describe, expect, it } from "vitest";
import type { Art, Reply } from "../kit/board";
import { judge, MOVES, slipOf, startOf, walkOf } from "../kit/board/answers";
import { bestLength, joined, shortest, type Plan } from "../kit/board/maps/streets";
import { checkBoard, eachQuestion } from "../kit/testing/board";
import { skill } from ".";
import { boardSheet } from "./activities/Board";
import { ask } from "./internal/ask";
import { tx } from "./internal/i18n";
import { MAKERS } from "./internal/units";
import { HEROES, TEMPLES } from "./internal/units/past";
import { DIAGONALS, TRIPS } from "./internal/units/places";
import { voiceLines } from "./internal/voiceLines";
import en from "./locales/en.json";
import km from "./locales/km.json";

checkBoard({ skill, makers: MAKERS, ask, sheet: boardSheet, t: tx, lines: voiceLines, en, km, most: 20000 });

const MODES = Object.keys(MAKERS);
type Of<K extends Reply["type"]> = Extract<Reply, { type: K }>;
type Report = Extract<Art, { is: "report" }>;
const num = (cell: unknown) => Number(String(cell).replace(/[^0-9]/g, ""));
const flat = (o: object, at = ""): [string, string][] => Object.entries(o).flatMap(([k, v]) => (typeof v === "string" ? [[`${at}${k}`, v] as [string, string]] : flat(v as object, `${at}${k}.`)));

describe("streets", () => {
  const plan: Plan = { cols: 3, rows: 2, places: [], closed: [[0, 1]], river: { after: 0, bridges: [0, 2], under: [2] } };
  it("only lets a child walk where there is a street", () => {
    expect(joined(plan, 1, 2)).toBe(true);
    for (const [a, b] of [[0, 1], [2, 5], [1, 4], [2, 3], [0, 4]]) expect(joined(plan, a, b), `${a}-${b}`).toBe(false);
    expect(shortest(plan, 0, 5)).toEqual([3, 4, 5]);
    expect(shortest(plan, 1, 5)).toBeNull();
  });
  it("takes any way that is short enough, and goes back to a crossing passed before", () => {
    const reply: Of<"route"> = { type: "route", plan: { cols: 3, rows: 3, places: [] }, start: 0, end: 8, most: 4 }, walk = (way: number[]) => way.reduce((m, n) => MOVES.walk(reply, n)(m) ?? m, startOf(reply));
    for (const way of [[1, 2, 5, 8], [3, 6, 7, 8], [1, 4, 7, 8]]) expect(judge(reply, walk(way))).toEqual({ is: "right" });
    expect(walk([1, 2, 5, 1]).list).toEqual([1]);
    expect(walk([4]).list).toEqual([]);
    const long = { ...reply, end: 2, most: 2 };
    expect(judge(long, { ...startOf(long), list: [3, 4, 1, 2] }).is).not.toBe("right");
  });
});

describe("Grade 3 World Explorers is true", () => {
  it("draws every way on open streets, and never asks for one that is not there", () => {
    eachQuestion(ask, MODES.filter((m) => ask.demoOf(m).reply.type === "route"), 120, ({ reply, mode }) => {
      const r = reply as Of<"route">, best = bestLength(r);
      expect(Number.isFinite(best), mode).toBe(true);
      if (r.most !== undefined) expect(r.most, mode).toBe(best);
      expect(walkOf(r).length, mode).toBeLessThan((r.exact ?? best));
    });
  });
  it("says what the two ways on the map show", () => {
    eachQuestion(ask, ["c01-04"], 200, ({ art, reply }) => {
      if (art?.is !== "streets" || reply.type !== "choose") throw new Error();
      const [a, b] = art.maps.map(({ plan, path }) => ({ open: path!.every((n, i) => !i || joined(plan, path![i - 1], n)), long: path!.length, market: path!.includes(plan.places[2].at) }));
      const right = reply.options[reply.right];
      if (right.is !== "words") throw new Error();
      const [mine, other] = right.line.vars!.x === "@map.a" ? [a, b] : [b, a];
      expect(mine.open).toBe(true);
      if (right.line.key === "way.short") { expect(other.open).toBe(true); expect(mine.long).toBeLessThan(other.long); }
      if (right.line.key === "way.open") expect(other.open).toBe(false);
      if (right.line.key === "way.pass") { expect(mine.market).toBe(true); expect(other.market).toBe(false); }
    });
  });
  it("has one row of a table that fits", () => {
    const fits: Record<string, (rows: number[][], n: number[]) => boolean[]> = {
      "c02-04": (r, [h, n]) => r.map(([up, walk]) => up > h && walk <= n), "c12-challenge": (r, [n]) => r.map(([, bus]) => bus <= n), "c07-05": (r, [n]) => r.map(([, on]) => on >= n), "c06-02": (r, [n]) => r.map(([cost]) => cost <= n),
    };
    eachQuestion(ask, Object.keys(fits), 200, ({ art, reply, mode }) => {
      if (reply.type !== "choose" || !reply.keep) return;
      const t = art as Report, vars = Object.values((t.title as { vars: object }).vars).map(num), rows = t.rows.map((r) => r.slice(1).map((c) => (typeof c === "object" && "vars" in c ? num((c.vars as { n: number }).n) : num(c)))), ok = fits[mode](rows, vars);
      expect(ok[reply.right], mode).toBe(true);
      const worth = rows.map((r, i) => (!ok[i] ? -Infinity : mode === "c07-05" ? -r[0] : mode === "c12-challenge" ? r[0] : mode === "c06-02" ? ((t.rows[i][2] as { key: string }).key === "yes" ? 1 : -1) : 1));
      expect(worth.filter((w) => w === Math.max(...worth)), mode).toHaveLength(1);
      expect(worth.indexOf(Math.max(...worth)), mode).toBe(reply.right);
    });
  });
  it("finds only one person alive in the year asked", () => {
    eachQuestion(ask, ["c11-01"], 200, ({ art, reply }) => {
      const t = art as Report, year = num(t.title!.vars!.n), alive = t.rows.map(([, a, b]) => num(a) < year && year < num(b));
      expect(alive.filter(Boolean)).toHaveLength(1);
      expect(alive.indexOf(true)).toBe((reply as Of<"choose">).right);
    });
    for (const [a, b] of Object.values(HEROES)) expect(b - a).toBeGreaterThan(40);
  });
  it("gives one temple for a note, by place and date or by date alone", () => {
    for (const t of Object.values(TEMPLES)) expect(Object.values(TEMPLES).filter((o) => o.p === t.p && o.c === t.c)).toHaveLength(1);
    eachQuestion(ask, ["c09-03"], 150, ({ art, reply }) => {
      if (reply.type !== "pin") return;
      const wanted = String(reply.find.vars!.c).slice(1), dates = (art as Report).rows.map((r) => (r[2] as { key: string }).key);
      expect(dates.filter((d) => d === wanted)).toHaveLength(1);
      expect(Object.values(TEMPLES).find((t) => t.at === reply.pins[reply.right])!.c).toBe(wanted);
    });
  });
  it("lets the smallest step decide how much rice gets through", () => {
    const seen = new Set<number>();
    eachQuestion(ask, ["c07-04"], 200, ({ reply }) => {
      const r = reply as Of<"trial">, flow = r.sides.map(({ scene }) => { if (scene.is !== "supply") throw new Error(); return Math.min(...scene.steps.map((s, i) => (s.have - (s.off ?? 0)) * [4, 12, 6][i])); });
      seen.add(r.want);
      expect(r.want).toBe(flow[0] === flow[1] ? 2 : flow[0] > flow[1] ? 0 : 1);
      const [a, b] = r.sides.map((s) => (s.results as number[]).reduce((x, y) => x + y, 0));
      expect(r.want).toBe(a === b ? 2 : a > b ? 0 : 1);
    });
    expect([...seen].sort()).toEqual([0, 1, 2]);
  });
  it("has enough trips and directions, and each trip names its countries once", () => {
    expect(DIAGONALS.length).toBeGreaterThan(12);
    expect(new Set(DIAGONALS.map((d) => d.dir)).size).toBe(4);
    for (const t of TRIPS) expect(new Set(t.lands).size).toBe(t.lands.length);
  });
  it("leaves a child's own choice open, and never more than that", () => {
    for (const mode of ["c04-05", "c06-05", "c09-05", "c12-05"]) {
      const reply = ask.demoOf(mode).reply as Of<"parts">, free = reply.rows.findIndex((r) => r.right === undefined), right = reply.rows.map((r) => r.right ?? 0);
      expect(reply.checks, mode).toHaveLength(3);
      for (let i = 0; i < 3; i += 1) expect(judge(reply, { ...startOf(reply), list: right.map((v, at) => (at === free ? i : v)) }), mode).toEqual({ is: "right" });
      expect(judge(reply, { ...startOf(reply), list: right.map((v, at) => (at === free ? v : (v + 1) % reply.rows[at].options.length)) }).is, mode).not.toBe("right");
    }
  });
  it("does not give one place, or one card, away as the answer", () => {
    for (const mode of MODES) {
      const seen = new Set<string>();
      eachQuestion(ask, [mode], 60, ({ reply }) => seen.add((reply.type === "choose" && reply.keep) || reply.type === "pin" ? String(reply.right) : JSON.stringify(reply)));
      expect(seen.size, mode).toBeGreaterThan(1);
    }
  });
  it("does not let the longest sentence give the answer away", () => {
    const longest: string[] = [];
    for (const mode of MODES) {
      let long = 0, all = 0;
      eachQuestion(ask, [mode], 80, ({ reply }) => {
        if (reply.type !== "choose" || reply.keep || !reply.options.every((o) => o.is === "words")) return;
        const size = reply.options.map((o) => (o.is === "words" ? tx(o.line.key, o.line.vars && Object.fromEntries(Object.entries(o.line.vars).map(([k, v]) => [k, typeof v === "string" && v.startsWith("@") ? tx(v.slice(1)) : v]))).length : 0));
        all += 1; if (size.every((n, i) => i === reply.right || n < size[reply.right])) long += 1;
      });
      if (all && long / all > 0.7) longest.push(`${mode} ${long}/${all}`);
    }
    expect(longest).toEqual([]);
  });
  it("says everything in both languages, with the same blanks", () => {
    const a = new Map(flat(en)), b = new Map(flat(Object.fromEntries(Object.entries(km).filter(([k]) => k !== "lessons")))), blanks = (s: string) => (s.match(/\{\w+\}/g) ?? []).sort().join();
    expect([...b.keys()].sort()).toEqual([...a.keys()].sort());
    for (const [k, v] of a) expect(blanks(b.get(k)!), k).toBe(blanks(v));
    for (const v of b.values()) expect(v).not.toMatch(/ឯង(?!\S*”)(?<!ម្នាក់ឯង)(?<!ខ្លួនឯង)/);
  });
  it("lets Koda slip in some lessons", () => { expect(MODES.filter((m) => slipOf(ask.demoOf(m))).length).toBeGreaterThan(8); });
});
