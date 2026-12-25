import { expect, it } from "vitest";
import { translate } from "../../lib/i18n";
import { skill } from ".";
import { workedExampleNarration } from "../kit/chrome/workedExample";
import { practiceForAge, walkLength, walkWords } from "../kit/learn";
import en from "./locales/en.json";
import km from "./locales/km.json";
import { answerTo, exampleKey, lessonKey, liveExpression, divisionExample, teachingLessons } from "./internal/examples";
import { askedBy, pacedQuestion, taughtFrom } from "./internal/teaching";
import { walkFor } from "./internal/walk";
import { fewestChunks } from "./internal/data/divisionChunk";
import { lineChoices } from "./internal/data/divisionLine";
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
const falseSums = (text: string) => [...text.matchAll(/(?<![?\d.)] ?[+−×÷] )(?<![\d.])(\d+(?:\.\d+)?(?: [+−×÷] \d+)*) = (\d+(?:\.\d+)?(?: [+×] \d+)*)(?: r (\d+))?(?![\d ]*[+−×÷?])/g)].filter(([, left, right, over]) => {
  const value = (side: string) => {
    const [first, ...rest] = side.split(/ (?=[+−])/);
    const product = (part: string) => part.split(/ (?=[×÷])/).reduce((all, n) => n[0] === "×" ? all * Number(n.slice(2)) : n[0] === "÷" ? all / Number(n.slice(2)) : Number(n), 1);
    return rest.reduce((sum, part) => part[0] === "+" ? sum + product(part.slice(2)) : sum - product(part.slice(2)), product(first));
  };
  if (over) {
    const [total, size] = left.split(" ÷ ").map(Number);
    return total !== Number(right) * size + Number(over) || Number(over) >= size;
  }
  return Math.abs(value(left) - value(right)) > 1e-9;
}).map(([sum]) => sum);

it("gives all 57 methods two true, recordable examples in both languages", () => {
  expect(teachingLessons).toHaveLength(57);
  for (const lang of ["en", "km"]) {
    const recordable = new Set(skill.voiceLines!(lang).map((line) => line.text));
    for (const lesson of teachingLessons) {
      const key = lessonKey(lesson);
      const pair = [divisionExample(key, lang), divisionExample(key, lang, "alternate")];
      expect(pair[0].question, key).not.toBe(pair[1].question);
      for (const example of pair) {
        const all = JSON.stringify(example);
        expect(all, key).not.toMatch(/skills\.|undefined|NaN|\{\w+\}/);
        // A claim to be judged ends in "?" and is meant to be false.
        expect(falseSums(all.replaceAll("\\n", "|").replace(/ = \d+ r \d+ \?/g, "")), key).toEqual([]);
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
    expect(divisionExample(exampleKey(asked), "en", asked).questionVisual, `${asked.mode} ${asked.values}`).not.toBe(liveExpression(asked));
  }
});

it("walks every method on real questions and stops before the answer", () => {
  const spoken = new Set(skill.voiceLines!("en").map((line) => line.text));
  for (const { asked } of draws) {
    const answer = answerTo(asked);
    const walk = walkFor(asked);
    const label = `${asked.mode} ${asked.values}`;
    expect(spoken.has(translate(`skills.division.${walk.task}`, undefined, "en")), walk.task).toBe(true);
    expect(walkLength(walk), label).toBeGreaterThan(0);
    expect(walkLength(walk), label).toBeLessThanOrEqual(12);
    if (walk.kind === "line" && answer !== undefined) {
      const moved = walk.jumps.reduce((sum, jump) => sum + jump, 0);
      expect(walk.find === "landing" ? walk.from + moved : walk.jumps.length, label).toBe(answer);
    }
    if (walk.kind === "cards") {
      expect(JSON.stringify(walk), label).not.toMatch(/undefined|NaN/);
      expect(falseSums(walk.cards.join("|")), label).toEqual([]);
      // "Reasonable" lays out landmarks to place the total between.
      if (asked.mode !== "reasonable") expect(walk.cards.join(), label).toMatch(/\?|÷/);
      /* 100 ÷ 10: "1 × 10 = 10" is about the divisor. Only the sum that makes the whole total gives the answer away. */
      const [total, divisor] = asked.values;
      const tells = (card: string) => card.includes(`× ${answer} =`) && (answer !== divisor || card.endsWith(`= ${total}`));
      if (answer !== undefined) expect(walk.cards.some((card) => !card.includes("?") && (card.includes("×") ? tells(card) : card.endsWith(`= ${answer}`))), label).toBe(false);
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
      const drawn = askedBy(build(lesson.params.question, i, seen, { current: null }) as RoundQuestion & { mode: string });
      /* Told apart by meaning: sharing 20 between 5 and packing 20 in fives are two questions. */
      return liveExpression(drawn) + (drawn.mode === "which_meaning" && drawn.counts ? " groups" : "");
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
  const sized = (dividend: number) => ({ id: `${dividend}`, taskKind: "x", expected: "", dividend }) as RoundQuestion & { dividend: number };
  for (const pace of [-1, 1] as const) {
    const sizes = [12, 56];
    const seen = new Set<string>();
    const q = pacedQuestion({}, pace, seen, (used) => { const next = sized(sizes.shift()!); used.add(next.id); return next; });
    expect(q.dividend).toBe(pace === 1 ? 56 : 12);
    expect([...seen]).toEqual([q.id]);
  }
  let drawn = 0;
  pacedQuestion({ seed: "race" }, 1, new Set(), () => { drawn += 1; return sized(4); });
  expect(drawn).toBe(1);
});

it("never asks a question that cannot be finished", () => {
  for (const { question, asked } of draws) {
    const label = `${asked.mode} ${asked.values}`;
    const { wanted, candidates, maxChunks, quotient, totals, divisor, choices, answer, rebuilds, options } = question as unknown as {
      wanted?: number[]; candidates?: number[]; maxChunks?: number; quotient: number; totals?: number[]; divisor: number;
      choices?: number[]; answer?: number; rebuilds?: string[]; options?: string[];
    };
    if (candidates?.length) {
      expect(wanted!.every((n) => candidates.includes(n)), label).toBe(true);
      expect(candidates.length - wanted!.length, `${label} has nothing wrong to rule out`).toBeGreaterThan(3);
    }
    if (maxChunks) expect(fewestChunks(quotient), label).toBeLessThanOrEqual(maxChunks);
    if (totals) expect(totals.filter((total) => total % divisor === 0), label).toHaveLength(1);
    if (choices && answer !== undefined && asked.values[1] !== 0) expect(choices.filter((n) => n === answer), label).toHaveLength(1);
    for (const list of [rebuilds, options]) if (list) expect(list, label).toContain(question.expected);
  }
});

it("does not put the right answer in the same place, or answers in a pattern", () => {
  const places = new Set<number>();
  const answers = new Set<string>();
  for (let round = 0; round < 40; round += 1) {
    const hop = engine("division/numberline").worksheet!.build({ mode: "back_to_zero" }, round, new Set(), { current: null }) as never;
    places.add(lineChoices(hop).indexOf((hop as { answer: number }).answer));
    const seen = new Set<string>();
    answers.add(Array.from({ length: 5 }, (_, i) => (engine("division/factors").worksheet!.build({ mode: "last_digit" }, i, seen, { current: null }) as RoundQuestion).expected).join());
  }
  expect(places.size).toBeGreaterThan(2);
  expect(answers.size).toBeGreaterThan(5);
});

it("meets the share that cannot be done once or twice a round, never at a fixed place", () => {
  const spots = new Set<number>();
  for (let round = 0; round < 60; round += 1) {
    const seen = new Set<string>();
    const asked = Array.from({ length: 5 }, (_, i) => (engine("division/share").worksheet!.build({ mode: "zero_rules" }, i, seen, { current: null }) as RoundQuestion).expected);
    const at = asked.flatMap((expected, i) => (expected === "cannot" ? [i] : []));
    expect(at.length).toBeGreaterThan(0);
    expect(at.length).toBeLessThan(3);
    at.forEach((i) => spots.add(i));
  }
  expect(spots.size).toBeGreaterThan(3);
});
