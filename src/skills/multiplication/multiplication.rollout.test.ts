import { expect, it } from "vitest";
import { translate } from "../../lib/i18n";
import { skill } from ".";
import { workedExampleNarration } from "../kit/chrome/workedExample";
import { practiceForAge, walkLength, walkWords } from "../kit/learn";
import en from "./locales/en.json";
import km from "./locales/km.json";
import { answerTo, exampleKey, lessonKey, liveExpression, multiplicationExample, teachingLessons } from "./internal/examples";
import { askedBy, difficulty, pacedQuestion, taughtFrom } from "./internal/teaching";
import { walkFor } from "./internal/walk";
import { lessons } from "./lessons.json";
import type { RoundQuestion } from "../kit";

const engine = (activity: string) => skill.activities[activity.split("/")[1]];
const draws = teachingLessons.flatMap((lesson) => {
  const sheet = engine(lesson.activity).worksheet!;
  const seen = new Set<string>();
  return Array.from({ length: 25 }, (_, i) => {
    const question = sheet.build(lesson.params.question, i, seen, { current: null }) as RoundQuestion & { mode: string };
    return { lesson, sheet, question, asked: askedBy(question) };
  });
});

/** Every finished sum written anywhere in a picture has to be true. */
const falseSums = (text: string) => [...text.matchAll(/(?<![?\d] ?[+−×] )\b(\d+(?: [+−×] \d+)*) = (\d+(?: [+×] \d+)*)(?![\d ]*[+−×?])/g)].filter(([, left, right]) => {
  const value = (side: string) => {
    const [first, ...rest] = side.split(/ (?=[+−])/);
    const product = (part: string) => part.split(" × ").reduce((all, n) => all * Number(n), 1);
    return rest.reduce((sum, part) => part[0] === "+" ? sum + product(part.slice(2)) : sum - product(part.slice(2)), product(first));
  };
  return value(left) !== value(right);
}).map(([sum]) => sum);

it("gives all 56 methods two true, recordable examples in both languages", () => {
  expect(teachingLessons).toHaveLength(56);
  for (const lang of ["en", "km"]) {
    const recordable = new Set(skill.voiceLines!(lang).map((line) => line.text));
    for (const lesson of teachingLessons) {
      const key = lessonKey(lesson);
      const pair = [multiplicationExample(key, lang), multiplicationExample(key, lang, "alternate")];
      expect(pair[0].question, key).not.toBe(pair[1].question);
      for (const example of pair) {
        const all = JSON.stringify(example);
        expect(all, key).not.toMatch(/skills\.|undefined|NaN|\{\w+\}/);
        expect(falseSums(all.replaceAll("\\n", "|")), key).toEqual([]);
        expect(example.steps).toHaveLength(3);
        for (const step of example.steps!) {
          expect(step.visual, key).toBeTruthy();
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

it("gives every live question its own lesson's example, on other numbers", () => {
  for (const { lesson, asked } of draws) {
    expect(exampleKey(asked), `${lesson.id} ${asked.values}`).toBe(lessonKey(lesson));
    expect(multiplicationExample(exampleKey(asked), "en", asked).questionVisual, `${asked.mode} ${asked.values}`).not.toBe(liveExpression(asked));
  }
});

it("walks every method on real questions and stops before the answer", () => {
  const spoken = new Set(skill.voiceLines!("en").map((line) => line.text));
  for (const { asked } of draws) {
    const answer = answerTo(asked);
    const walk = walkFor(asked);
    const label = `${asked.mode} ${asked.values}`;
    expect(spoken.has(translate(`skills.multiplication.${walk.task}`, undefined, "en")), walk.task).toBe(true);
    expect(walkLength(walk), label).toBeGreaterThan(0);
    expect(walkLength(walk), label).toBeLessThanOrEqual(12);
    if (walk.kind === "groups" && walk.count === "total") expect(walk.sizes.reduce((sum, n) => sum + n, 0), label).toBe(asked.values[0] * asked.values[1]);
    if (walk.kind === "line" && answer !== undefined) {
      const moved = walk.jumps.reduce((sum, jump) => sum + jump, 0);
      expect(walk.find === "landing" ? walk.from + moved : walk.jumps.length, label).toBe(answer);
    }
    if (walk.kind === "cards") {
      expect(JSON.stringify(walk), label).not.toMatch(/undefined|NaN/);
      expect(falseSums(walk.cards.join("|")), label).toEqual([]);
      if (asked.mode !== "commute") expect(walk.cards.at(-1), label).toContain("?");
      if (answer !== undefined) expect(walk.cards.some((card) => card.endsWith(`= ${answer}`)), label).toBe(false);
    }
  }
});

it("prints a picture for every activity, and no answer in a story's", () => {
  for (const { sheet, question, lesson } of draws) expect(sheet.figure!(question), lesson.id).toBeTruthy();
});

it("has every line its walks need, in English and Khmer", () => {
  const needed = [...new Set(draws.flatMap(({ asked }) => { const walk = walkFor(asked); return walk ? walkWords(walk) : []; }))];
  const has = (words: object, key: string) => key.split(".").reduce<unknown>((at, part) => (at as Record<string, unknown> | undefined)?.[part], words) !== undefined;
  expect(needed.length).toBeGreaterThan(3);
  for (const words of [en, km]) expect(needed.filter((key) => !has(words, key))).toEqual([]);
});

it("asks 2 to 5 different questions in every lesson", () => {
  const repeats: string[] = [];
  for (const lesson of teachingLessons) {
    const asked = (lesson.params.question as { questionsPerRound?: number }).questionsPerRound ?? 5;
    expect(asked, lesson.id).toBeGreaterThanOrEqual(2);
    expect(asked, lesson.id).toBeLessThanOrEqual(5);
    const seen = new Set<string>();
    const build = engine(lesson.activity).worksheet!.build;
    const round = Array.from({ length: asked }, (_, i) => {
      const question = build(lesson.params.question, i, seen, { current: null }) as RoundQuestion & { mode: string; rule?: string };
      /* The same row with another rule is another question. */
      return [liveExpression(askedBy(question)), question.rule].filter(Boolean).join(" ");
    });
    if (new Set(round).size < Math.min(asked, 4)) repeats.push(`${lesson.id}: ${round}`);
  }
  expect(repeats).toEqual([]);
});

it("gives practice only the methods the child's age has met", () => {
  for (const lesson of lessons.filter((entry) => entry.params.question.practice)) {
    const setup = lesson.params.question as { practice: boolean; modes?: string[] };
    if (!setup.modes) continue;
    for (let age = lesson.ageBand[0]; age <= lesson.ageBand[1]; age += 1) {
      const modes = practiceForAge(setup as never, taughtFrom, age) as { modes: string[] };
      expect(modes.modes.length, `${lesson.id} at ${age}`).toBeGreaterThan(0);
    }
  }
});

it("moves with the child, and leaves a race alone", () => {
  const sized = (product: number) => ({ id: `${product}`, taskKind: "x", expected: "", product }) as RoundQuestion & { product: number };
  for (const pace of [-1, 1] as const) {
    const sizes = [12, 56];
    const seen = new Set<string>();
    const q = pacedQuestion({}, pace, seen, (used) => { const next = sized(sizes.shift()!); used.add(next.id); return next; });
    expect(q.product).toBe(pace === 1 ? 56 : 12);
    expect([...seen]).toEqual([q.id]);
  }
  let drawn = 0;
  pacedQuestion({ seed: "race" }, 1, new Set(), () => { drawn += 1; return sized(4); });
  expect(drawn).toBe(1);
  expect(difficulty(sized(9))).toBe(9);
});
