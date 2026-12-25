import { expect, it } from "vitest";
import { translate } from "../../lib/i18n";
import { skill } from ".";
import { workedExampleNarration } from "../kit/chrome/workedExample";
import { answerTo, liveExpression, subtractionExample, teachingLessons } from "./internal/examples";
import { difficulty, pacedQuestion } from "./internal/pace";
import { practiceForAge } from "./internal/practice";
import { blockMoves, columnCards, jumpsBack, jumpsUp, walkFor, walkLength } from "./internal/walk";
import { buildQuestion as trayQuestion, equationChoicesFor } from "./activities/RemoveTray";
import { buildQuestion as blockQuestion } from "./activities/BlockExchange";
import { buildQuestion as storyQuestion } from "./activities/StoryBoard";
import { lessons } from "./lessons.json";

type Drawn = { minuend: number; subtrahend: number; difference: number; values?: number[]; id: string; taskKind: string; expected: string };

/** The numbers each question states, as the activities hand them to the teaching. */
const statedBy = (mode: string, q: Drawn): number[] =>
  mode === "compare_difference" ? [q.values![1], q.values![0]]
    : q.values ?? (mode === "minuend_unknown" ? [q.subtrahend, q.difference]
      : [q.minuend, mode === "subtrahend_unknown" ? q.difference : q.subtrahend]);

const draws = teachingLessons.flatMap((lesson) => {
  const mode = lesson.params.question.mode!;
  const build = skill.activities[lesson.activity.split("/")[1]].worksheet!.build;
  return Array.from({ length: 25 }, (_, i) => ({ mode, values: statedBy(mode, build(lesson.params.question, i, new Set(), { current: null }) as unknown as Drawn) }));
});

/** Every finished sum written anywhere in a picture has to be true. */
const falseSums = (text: string) => [...text.matchAll(/(?<!\? [+−] )\b(\d+(?: [+−×] \d+)*) = (\d+(?: \+ \d+)*)(?![\d ]*[+−×?])/g)].filter(([, left, right]) => {
  const value = (side: string) => {
    const [first, ...rest] = side.split(/ (?=[+−×])/);
    return rest.reduce((sum, part) => part[0] === "+" ? sum + Number(part.slice(2)) : part[0] === "−" ? sum - Number(part.slice(2)) : sum * Number(part.slice(2)), Number(first));
  };
  return value(left) !== value(right);
}).map(([sum]) => sum);

it("gives all 52 methods two true, recordable examples in both languages", () => {
  expect(teachingLessons).toHaveLength(52);
  for (const lang of ["en", "km"]) {
    const recordable = new Set(skill.voiceLines!(lang).map((line) => line.text));
    for (const key of ["countLeft", "countUnmatched", "landing", "jumps", "cards", "choose"]) {
      expect(recordable.has(translate(`skills.subtraction.walk.${key}`, undefined, lang)), key).toBe(true);
    }
    for (const lesson of teachingLessons) {
      const mode = lesson.params.question.mode!;
      const pair = [subtractionExample(mode, lang), subtractionExample(mode, lang, "alternate")];
      expect(pair[0].question, mode).not.toBe(pair[1].question);
      for (const example of pair) {
        const all = JSON.stringify(example);
        expect(all, mode).not.toMatch(/skills\.|undefined|NaN|\{\w+\}/);
        expect(falseSums(all.replaceAll("\\n", "|")), mode).toEqual([]);
        expect(example.steps).toHaveLength(3);
        for (const step of example.steps!) {
          expect(step.visual, mode).toBeTruthy();
          expect(step.text.split(/\s+/).length, step.text).toBeLessThanOrEqual(16);
          expect(recordable.has(step.text)).toBe(true);
          if (lang === "km") expect(step.text).toMatch(/[ក-៿]/);
        }
        expect(recordable.has(example.question)).toBe(true);
        expect(recordable.has(workedExampleNarration(example))).toBe(true);
      }
    }
  }
});

it("never works the child's own numbers in the example", () => {
  for (const { mode, values } of draws) {
    const shown = subtractionExample(mode, "en", values);
    expect(shown.questionVisual, `${mode} ${values}`).not.toBe(liveExpression(mode, values));
  }
});

it("walks every method on real questions and stops before the answer", () => {
  for (const { mode, values } of draws) {
    const answer = answerTo(mode, values);
    const walk = walkFor(mode, values, { unit: 100, claim: 5 });
    const label = `${mode} ${values}`;
    if (["remainder", "count_back", "path_back"].includes(mode)) { expect(walk).toBeUndefined(); continue; }
    expect(walk, label).toBeDefined();
    expect(walkLength(walk!), label).toBeGreaterThan(0);
    expect(walkLength(walk!), label).toBeLessThanOrEqual(12);
    if (walk!.kind === "objects") expect(walk!.total - walk!.take, label).toBe(answer);
    if (walk!.kind === "line") {
      const moved = walk!.jumps.reduce((sum, jump) => sum + jump, 0);
      expect(walk!.find === "landing" ? walk!.from + moved : moved, label).toBe(answer);
      // One labelled jump of the whole gap would print the answer on itself.
      if (walk!.find === "jumps" && moved > 1) expect(walk!.jumps.length, label).toBeGreaterThan(1);
    }
    if (walk!.kind === "cards") {
      expect(falseSums(walk!.cards.join("|")), label).toEqual([]);
      if (!walk!.choose) expect(walk!.cards.at(-1), label).toContain("?");
    }
  }
});

it("steps through tens, keeps a trade's worth, and pays every place", () => {
  expect(jumpsBack(34, 17)).toEqual([-10, -4, -3]);
  expect(jumpsBack(26, 4)).toEqual([-1, -1, -1, -1]);
  expect(jumpsUp(28, 53)).toEqual([2, 10, 10, 3]);
  expect(columnCards(402, 185)).toEqual(["402 = 300 + 100 + 2", "402 = 300 + 90 + 12", "12 − 5 = ?", "9 − 8 = ?", "3 − 1 = ?"]);
  expect(columnCards(423, 187)).toEqual(["423 = 400 + 10 + 13", "423 = 300 + 110 + 13", "13 − 7 = ?", "11 − 8 = ?", "3 − 1 = ?"]);
  expect(blockMoves(52, 18)).toEqual([
    { move: "break", place: "tens", count: 1 }, { move: "take", place: "ones", count: 8 }, { move: "take", place: "tens", count: 1 },
  ]);
});

it("offers four different equations, only one of which matches the picture", () => {
  for (let whole = 1; whole <= 10; whole += 1) for (let part = 1; part <= whole; part += 1) {
    const q = trayQuestion({ mode: "equation_match", minuendRange: [whole, whole], subtrahendRange: [part, part] }, 1, new Set());
    const choices = equationChoicesFor(q);
    expect(new Set(choices).size, `${whole} − ${part}`).toBe(4);
    expect(choices).toContain(q.expected);
    expect(choices.filter((choice) => choice.startsWith(`${whole} − ${part} =`) && choice.endsWith(` ${whole - part}`))).toHaveLength(1);
  }
});

it("does not tell the same story twice in a round", () => {
  for (let run = 0; run < 20; run += 1) {
    const seen = new Set<string>();
    const told = Array.from({ length: 5 }, (_, i) => storyQuestion({ mode: "remove_result", startRange: [5, 7], changeRange: [1, 3] }, i, seen).values.join());
    expect(new Set(told).size).toBe(5);
  }
});

it("gives practice only the methods the child's age has met, and loses none overall", () => {
  const ages = new Map(teachingLessons.map((lesson) => [lesson.params.question.mode, lesson.ageBand[0]]));
  const all = new Set<string>();
  for (const lesson of lessons.filter((entry) => entry.params.question.practice)) {
    const setup = lesson.params.question as { practice: boolean; modes: string[] };
    setup.modes.forEach((mode) => all.add(mode));
    for (let age = lesson.ageBand[0]; age <= lesson.ageBand[1]; age += 1) {
      const modes = practiceForAge(setup, age).modes;
      expect(modes.length, `${lesson.id} at ${age}`).toBeGreaterThan(0);
      for (const mode of modes) expect(ages.get(mode), `${mode} at ${age}`).toBeLessThanOrEqual(age);
    }
    expect(practiceForAge({ ...setup, seed: "race" }, 5).modes).toEqual(setup.modes);
  }
  expect(all.size).toBe(52);
});

it("moves with the child, remembers only what was asked, and leaves a race alone", () => {
  const sized = (difference: number) => ({ id: `${difference}`, taskKind: "subtract_line_count_up", minuend: 20, subtrahend: 20 - difference, difference, expected: "" });
  for (const pace of [-1, 1] as const) {
    const sizes = [3, 9];
    const seen = new Set<string>();
    const q = pacedQuestion({}, pace, seen, (used) => { const next = sized(sizes.shift()!); used.add(next.id); return next; });
    expect(q.difference).toBe(pace === 1 ? 9 : 3);
    expect([...seen]).toEqual([q.id]);
  }
  let drawn = 0;
  pacedQuestion({ seed: "race" }, 1, new Set(), () => { drawn += 1; return sized(4); });
  expect(drawn).toBe(1);
  expect(difficulty({ ...sized(0), taskKind: "subtract_column_standard", minuend: 52, subtrahend: 18, difference: 34 }))
    .toBeGreaterThan(difficulty({ ...sized(0), taskKind: "subtract_column_standard", minuend: 99, subtrahend: 88, difference: 11 }));
});

it("lays out one hundred as ten rods while only rods are being taught", () => {
  const q = blockQuestion({ mode: "multiples_ten", minuendRange: [100, 100], subtrahendRange: [30, 30] }, 0, new Set());
  expect(q.start).toEqual({ hundreds: 0, tens: 10, ones: 0 });
  const walk = walkFor("multiples_ten", [100, 30]);
  expect(walk?.kind === "blocks" && walk.moves.some((step) => step.move === "break")).toBe(false);
});
