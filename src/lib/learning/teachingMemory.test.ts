import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { readChildProfile } from "../childProfile";
import { newEntry } from "../teachingLibrary";
import type { TeachingUse } from "./events";
import { LearningLog, setActiveLearner } from "./learningLog";
import { preferProven, teachingResults, togetherHelped } from "./teachingMemory";
import { LessonTracker } from "./tracker";

const lesson = {
  skillId: "counting", lessonId: "quick-dice-patterns", activityId: "subitize", conceptKey: "perceptual-subitizer",
};
const task = { ...lesson, taskKind: "subitize_grid" };
const aid: TeachingUse = { strategyId: "pairs", version: 2, language: "en", method: "demonstration" };
const strategies = ["rows", "pairs"].map(id => ({ ...newEntry().strategy, id, version: 2 }));
const results = () => teachingResults(LearningLog.profile().teaching);
const preferred = () => preferProven(strategies, LearningLog.profile().teaching, task, "en")[0].id;
const day = (n: number) => vi.setSystemTime(new Date(2026, 10, n, 10));
const tracker = () => {
  const log = new LessonTracker(lesson);
  log.startLesson();
  return log;
};

// Activities can reuse their local question IDs. The tracker gives each presentation its own ID.
function question(log: LessonTracker, taskKind = task.taskKind) {
  log.present({ questionId: "dots", index: 1, taskKind });
  return (correct: boolean) => log.answered({ questionId: "dots", correct });
}
function helped(log: LessonTracker) {
  const answer = question(log);
  answer(false);
  log.supportUsed("walkthrough", 3, aid);
  answer(true);
}

beforeEach(() => {
  vi.useFakeTimers();
  day(1);
  setActiveLearner({ id: "mia" });
});
afterEach(() => {
  vi.useRealTimers();
  setActiveLearner(null);
  LearningLog.clear();
});

it("separates an assisted retry from the next independent question and later recall", () => {
  const log = tracker();
  helped(log);
  expect(results()).toMatchObject([{ ...aid, shown: 1, helpedCorrect: 1, checks: 0, reviews: 0 }]);
  question(log, "subitize_points")(true);
  expect(results()[0].checks).toBe(0);
  question(log)(true);
  question(log)(true);
  expect(results()[0]).toMatchObject({ checks: 1, independent: 1, reviews: 0 });
  for (let i = 2; i <= 8; i++) {
    day(i);
    question(log, "subitize_points")(true);
  }
  expect(LearningLog.all().some(e => e.type === "support_used")).toBe(false);
  day(9);
  question(tracker())(true);
  expect(readChildProfile().learning.teaching[0]).toMatchObject({ reviews: 1, retained: 1 });
  expect(preferred()).toBe("rows");
});

it("scores first answers only and never promotes a retry or another assisted answer to independent success", () => {
  const log = tracker();
  helped(log);
  const retry = question(log);
  retry(false);
  retry(true);
  helped(log);
  const assisted = question(log);
  log.supportUsed("hint", 1);
  assisted(true);
  expect(results()[0]).toMatchObject({ checks: 2, independent: 0, helpedCorrect: 2 });
  day(2);
  question(log)(true);
  expect(results()[0].reviews).toBe(0);
});

it("credits only the last visible method and ignores superseded or unanswered help", () => {
  const log = tracker();
  const answer = question(log);
  log.supportUsed("hint", 1, { language: "en", method: "hint" });
  log.supportUsed("walkthrough", 3, aid);
  answer(true);
  expect(results().map(row => row.helpedCorrect)).toEqual([0, 1]);
  const another = question(log);
  log.supportUsed("walkthrough", 3, aid);
  log.supportUsed("reveal");
  another(true);
  question(log);
  log.supportUsed("walkthrough", 3, aid);
  log.abandonLesson();
  expect(results()[1]).toMatchObject({ shown: 3, helpedCorrect: 1 });
});

it("promotes a method only after three checks and later recall in the same scope", () => {
  for (let i = 1; i <= 3; i++) {
    day(i);
    const log = tracker();
    helped(log);
    question(log)(true);
    if (i < 3) expect(preferred()).toBe("rows");
    day(i + 1);
    question(log)(true);
  }
  expect(preferred()).toBe("pairs");
  const memory = LearningLog.profile().teaching;
  expect(preferProven(strategies, memory, task, "km")[0].id).toBe("rows");
  expect(preferProven(strategies, memory, { ...task, lessonId: "quick-dot-groups" }, "en")[0].id).toBe("rows");
  expect(preferProven(strategies.map(s => ({ ...s, version: 3 })), memory, task, "en")[0].id).toBe("rows");
  expect(strategies[0].id).toBe("rows");
  setActiveLearner({ id: "sam" });
  expect(preferred()).toBe("rows");
  expect(results()).toEqual([]);
  setActiveLearner({ id: "mia" });
  expect(preferred()).toBe("pairs");
  LearningLog.clearActive();
  expect(results()).toEqual([]);
});

it("excludes practice, preview, group play and stale answers after switching children", () => {
  for (const flags of [{ practice: true }, { group: true }, {}]) {
    const log = new LessonTracker({ ...lesson, ...flags });
    log.startLesson(Object.keys(flags).length ? "path" : "preview");
    helped(log);
  }
  expect(results()).toEqual([]);
  const log = tracker();
  const answer = question(log);
  log.supportUsed("hint", 1, aid);
  setActiveLearner({ id: "sam" });
  answer(true);
  expect(results()).toEqual([]);
  setActiveLearner({ id: "mia" });
  expect(results()[0].helpedCorrect).toBe(0);
});


it("does not promote a strategy when later independent recall fails", () => {
  const log = tracker();
  for (let i = 0; i < 3; i++) {
    helped(log);
    question(log)(true);
  }
  day(2);
  const answer = question(log);
  answer(false);
  answer(true);
  expect(results()[0]).toMatchObject({ checks: 3, independent: 3, reviews: 1, retained: 0 });
  expect(preferred()).toBe("rows");
});

it("counts how often working it through together led this child to a right answer, per lesson", () => {
  const together: TeachingUse = { strategyId: "together", language: "en", method: "together" };
  const log = tracker();
  const memory = () => LearningLog.profile().teaching;
  expect(togetherHelped(memory(), "counting", "quick-dice-patterns")).toBe(0);
  for (let i = 0; i < 2; i++) {
    const answer = question(log);
    answer(false);
    log.supportUsed("walkthrough", undefined, together);
    answer(true);
  }
  helped(log);
  expect(togetherHelped(memory(), "counting", "quick-dice-patterns")).toBe(2);
  expect(togetherHelped(memory(), "counting", "making-10")).toBe(0);
});
