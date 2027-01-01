import { describe, expect, it } from "vitest";
import { cellsOf, judge, solutionOf, startOf, walkOf, waysToPay } from "../kit/board/answers";
import { inWords, toLatin } from "../kit/board/numerals";
import { checkBoard, eachQuestion } from "../kit/testing/board";
import { skill } from ".";
import { boardSheet } from "./activities/Board";
import { ask } from "./internal/ask";
import { tx } from "./internal/i18n";
import { BOARD_MAKERS } from "./internal/units";
import { voiceLines } from "./internal/voiceLines";
import en from "./locales/en.json";
import km from "./locales/km.json";

checkBoard({ skill, makers: BOARD_MAKERS, ask, sheet: boardSheet, t: tx, lines: voiceLines, en, km, most: 20000 });

const MODES = Object.keys(BOARD_MAKERS);
describe("Grade 3 board", () => {
  it("keeps the sizes Grade 3 works with", () => {
    eachQuestion(ask, MODES, 120, ({ reply, art, mode }) => {
      const at = `${mode} ${JSON.stringify([art, reply])}`;
      if (reply.type === "column") {
        const answer = reply.op === "+" ? reply.a + reply.b : reply.a - reply.b;
        expect(answer > 0 && answer < 10000, at).toBe(true);
        expect(cellsOf(reply).some((c) => c.top && c.want), at).toBe(true);
      }
      if (reply.type === "blocks") expect(Math.max(...reply.start, ...solutionOf(reply).list), at).toBeLessThanOrEqual(10);
      if (reply.type === "pay") { expect(reply.want, at).toBeGreaterThan(0); expect(waysToPay(reply).length, at).toBeGreaterThanOrEqual(reply.ways); if (reply.ways > 1) expect(waysToPay(reply), at).toHaveLength(reply.ways); }
      for (const n of JSON.stringify(reply).match(/-\d+/g) ?? []) expect(n, at).toBe("-1");
    });
  });
  it("rounds to the nearer one, and sorts by what is true", () => {
    eachQuestion(ask, ["m02-03", "m02-04"], 200, ({ reply }) => {
      if (reply.type !== "write") return;
      const n = Number(reply.lines[1].split(" ")[0].replace(",", "")), [lo, hi, to] = reply.want.map(Number);
      expect(Math.abs(n - to)).toBeLessThan(Math.abs(n - (to === lo ? hi : lo)));
    });
    eachQuestion(ask, ["m02-01", "m02-challenge"], 200, ({ reply, mode }) => {
      if (reply.type !== "sort") return;
      const edge = Number(String(reply.bins[0].vars!.n).replace(",", ""));
      for (const { art, bin } of reply.cards) {
        const n = Number((art as { text: string }).text.replace(",", ""));
        expect(bin).toBe(mode === "m02-01" ? (n < edge ? 0 : 1) : Math.round(n / 1000) * 1000 === edge ? 0 : 1);
      }
    });
  });
  it("marks a receipt, a sum and a check by its own numbers", () => {
    eachQuestion(ask, ["m03-04", "m04-04", "m05-04"], 200, ({ art, reply, mode }) => {
      if (reply.type !== "write") return;
      if (art?.is === "receipt") { const sum = art.items.reduce((a, i) => a + i.price, 0); expect(reply.verdict).toBe(art.total === sum && art.change === art.paid! - sum); return; }
      const [a, b, shown] = (art as { text: string }).text.split(/ [+−=] /).map((n) => Number(n.replace(/,/g, "")));
      expect(reply.verdict).toBe(shown === (mode === "m03-04" ? a + b : a - b));
    });
  });
  it("works through the start of it together, and leaves the end to the child", () => {
    const walked = new Set<string>();
    eachQuestion(ask, MODES, 20, ({ reply, mode }) => { if (walkOf(reply).length) walked.add(mode); });
    for (const mode of ["m01-01", "m01-04", "m02-02", "m03-02", "m03-03", "m04-02", "m04-03", "m05-01", "m05-03"]) expect([...walked]).toContain(mode);
  });
  it("wants every ten traded, even when the number is 10,000", () => {
    const reply = { type: "blocks", goal: "trade", start: [9, 9, 9, 10], n: 10000, total: 10000 } as const;
    expect(judge({ ...reply, start: [...reply.start] }, { ...startOf({ ...reply, start: [...reply.start] }), boxes: ["10000"] })).toEqual({ is: "almost", tip: "trade" });
  });
  it("says thousands in both languages", () => {
    expect([inWords(3042, "en"), inWords(10000, "en"), inWords(3042, "km"), inWords(10000, "km")]).toEqual(["three thousand forty two", "ten thousand", "បីពាន់សែសិបពីរ", "មួយម៉ឺន"]);
    expect(toLatin("៧០៤០")).toBe("7040");
  });
});
