import { describe, expect, it } from "vitest";
import course from "../../curriculum/course.json";
import { givenAs, solutionOf } from "../kit/board/answers";
import { edgesOf, finishSides, hasFourSides } from "../kit/board/geometry";
import { inWords } from "../kit/board/numerals";
import { setupOf, type Params } from "../kit/board";
import { checkBoard, eachQuestion } from "../kit/testing/board";
import { skill } from ".";
import { boardSheet } from "./activities/Board";
import { ask } from "./internal/ask";
import { tx } from "./internal/i18n";
import { voiceLines } from "./internal/spoken";
import { MAKERS } from "./internal/units";
import en from "./locales/en.json";
import km from "./locales/km.json";

checkBoard({ skill, makers: MAKERS, ask, sheet: boardSheet, t: tx, lines: voiceLines, en, km, most: 1000 });

describe("Grade 2 board: the lessons", () => {
  it("is on the path once, in the plan's order, with practice in a unit of its own", () => {
    const refs = course.units.map((u) => u.lessons.filter((id) => id.startsWith("grade2-math/"))).filter((l) => l.length);
    expect(refs.map((l) => l.length)).toEqual(Array.from({ length: 23 }, () => [6, 1]).flat());
    expect(refs.flat()).toEqual(skill.lessons.map((l) => `grade2-math/${l.id}`));
    for (const l of skill.lessons) expect(setupOf(l.params as Params).questionsPerRound, l.id).toBe(l.id.endsWith("practice") ? 8 : 5);
  });

  it("never lets a core lesson wait for an extra one", () => {
    const extra = new Set(skill.lessons.filter((l) => setupOf(l.params as Params).path === "extra").map((l) => l.conceptKey));
    for (const l of skill.lessons) if (!extra.has(l.conceptKey)) expect((l.requires ?? []).filter((r) => extra.has(r)), l.id).toEqual([]);
  });
});

describe("Grade 2 board: the questions", () => {
  it("keeps the sizes Grade 2 works with", () => {
    eachQuestion(ask, Object.keys(MAKERS), 80, ({ reply, mode }) => {
      const at = `${mode} ${JSON.stringify(reply)}`;
      if (reply.type === "column") { expect(reply.a, at).toBeLessThanOrEqual(999); expect(reply.op === "+" ? reply.a + reply.b : reply.a - reply.b, at).toBeGreaterThanOrEqual(0); expect(reply.op === "+" ? reply.a + reply.b : reply.a, at).toBeLessThanOrEqual(1000); }
      if (reply.type === "share") expect(reply.things, at).toBeLessThanOrEqual(30);
      if (reply.type === "mark") expect(reply.want >= reply.from && reply.want <= reply.to, at).toBe(true);
      if (reply.type === "chart") expect(Math.max(...reply.want) / reply.each, at).toBeLessThanOrEqual(10);
      if (reply.type === "dots") expect(hasFourSides(finishSides(reply.begin)), at).toBe(true);
      if (reply.type === "edges") expect(edgesOf(reply.cols, reply.rows, reply.bite).some((e) => !e.outside), at).toBe(true);
    });
  });

  it("says numbers in words", () => {
    expect(inWords(305)).toMatch(/three hundred/i);
    expect(inWords(1000)).toMatch(/thousand/i);
  });
  it("logs odd and even by name", () => {
    expect(givenAs({ type: "pairs", name: "duck", n: 7 }, solutionOf({ type: "pairs", name: "duck", n: 7 }))).toBe("odd");
  });
});
