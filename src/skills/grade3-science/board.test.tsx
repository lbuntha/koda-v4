import { describe, expect, it } from "vitest";
import type { Reply, Scene } from "../kit/board";
import { judge, slipOf, startOf, walkOf, MOVES } from "../kit/board/answers";
import { checkBoard, eachQuestion } from "../kit/testing/board";
import { skill } from ".";
import { boardSheet } from "./activities/Board";
import { ask } from "./internal/ask";
import { tx } from "./internal/i18n";
import { MAKERS } from "./internal/units";
import { voiceLines } from "./internal/voiceLines";
import en from "./locales/en.json";
import km from "./locales/km.json";

checkBoard({ skill, makers: MAKERS, ask, sheet: boardSheet, t: tx, lines: voiceLines, en, km, most: 20000 });

const MODES = Object.keys(MAKERS);
type Trial = Extract<Reply, { type: "trial" }>;
const sum = (list: (number | string)[]) => (list as number[]).reduce((a, b) => a + b, 0);
/** How well each side should do in real life: more is better at what the question asks. */
const TRUE: Record<string, (s: Scene) => number> = {
  roll: (s) => (s.is === "roll" ? ["sand", "grass", "mat", "smooth"].indexOf(s.ground) : 0),
  push: (s) => (s.is === "push" ? Math.abs(s.left - s.right) : 0),
  lift: (s) => (s.is === "lift" && ["iron-nail", "iron-ring", "iron-ball", "pin"].includes(s.name) ? 1 : 0),
  poles: (s) => (s.is === "poles" && s.left !== s.right ? 1 : 0),
  glass: (s) => (s.is === "glass" && ["salt", "sugar"].includes(s.grain) ? 1 : 0),
  shadow: (s) => (s.is === "shadow" ? 1 - s.at : 0),
  noise: (s) => (s.is === "noise" ? s.cover : 0),
  pond: (s) => (s.is === "pond" && s.state === "well" ? 1 : 0),
  wall: (s) => (s.is === "wall" ? s.high : 0),
  bridge: (s) => (s.is === "bridge" && (s.folded || s.near || s.layers === 2) ? 1 : 0),
};
describe("Grade 3 science is true", () => {
  const trials = MODES.filter((m) => ask.demoOf(m).reply.type === "trial");
  it("gives the result that real life gives, whichever side it is on", () => {
    const sides = new Map<string, Set<number>>();
    eachQuestion(ask, trials, 150, ({ reply, mode }) => {
      const { sides: [a, b], want } = reply as Trial, rule = TRUE[a.scene.is], at = `${mode} ${JSON.stringify(reply)}`;
      sides.set(mode, (sides.get(mode) ?? new Set()).add(want));
      if (rule) { const d = rule(a.scene) - rule(b.scene); expect(want, at).toBe(d === 0 ? 2 : d > 0 ? 0 : 1); }
      // What the numbers say is the answer, in every one of the three tests.
      if (typeof a.results[0] === "number") {
        const lower = ["s05-05", "s10-04", "s11-04"].includes(mode) ? -1 : 1;
        if (want === 2) expect(sum(a.results), at).toBe(sum(b.results));
        else a.results.forEach((n, i) => expect(Math.sign((Number(n) - Number(b.results[i])) * lower), at).toBe(want === 0 ? 1 : -1));
      }
    });
    for (const [mode, seen] of sides) expect(seen.size, mode).toBeGreaterThan(1);
  });
  it("does not give one place, or one card, away as the answer", () => {
    for (const mode of MODES) {
      const seen = new Set<string>();
      eachQuestion(ask, [mode], 60, ({ reply }) => seen.add(reply.type === "choose" && reply.keep ? String(reply.right) : JSON.stringify(reply.type === "trial" ? reply.want : reply)));
      expect(seen.size, mode).toBeGreaterThan(1);
    }
  });
  it("takes a guess without marking it, and wants the test before the answer", () => {
    const reply = ask.demoOf("s02-03").reply as Trial, start = startOf(reply);
    expect(MOVES.run(start)).toBeNull();
    const guessed = MOVES.side(reply.want ? 0 : 1)(start), ran = MOVES.run(guessed)!;
    expect(ran.list).toEqual([reply.want ? 0 : 1, 1, -1]);
    expect(judge(reply, MOVES.side(reply.want)(ran))).toEqual({ is: "right" });
    expect(walkOf(reply)).toEqual(["side-0", "run"]);
  });
  it("has one answer that the record supports", () => {
    eachQuestion(ask, ["s02-01", "s03-04", "s03-challenge", "s12-02", "s08-04"], 200, ({ art, reply, mode }) => {
      if (reply.type !== "choose") throw new Error(mode);
      if (art?.is === "race") { const far = art.rows.map((r) => r.to - r.from); expect(far.filter((n) => n === Math.max(...far))).toHaveLength(1); expect(far[reply.right]).toBe(Math.max(...far)); return; }
      if (art?.is !== "report") throw new Error(mode);
      const rows = art.rows.map((r) => r.slice(1).map((c) => parseInt(String(c), 10))), vars = (art.title as { vars?: { n: number } } | undefined)?.vars;
      if (mode === "s08-04") { const gain = rows.map(([a, b]) => b - a); expect(gain.indexOf(Math.max(...gain))).toBe(reply.right); expect(rows.map((r) => r[1]).indexOf(Math.max(...rows.map((r) => r[1])))).not.toBe(reply.right); return; }
      const fits = rows.map((r) => (mode === "s12-02" ? r[0] <= vars!.n : r.every((n) => n >= vars!.n)));
      if (mode === "s03-challenge") expect(fits.filter(Boolean)).toHaveLength(1);
      const best = rows.map((r, i) => (!fits[i] ? -1 : mode === "s12-02" ? r[1] : 1000 - r[0]));
      expect(best.indexOf(Math.max(...best))).toBe(reply.right);
    });
  });
  it("lets Koda slip in some lessons", () => { expect(MODES.filter((m) => slipOf(ask.demoOf(m))).length).toBeGreaterThan(8); });
});
