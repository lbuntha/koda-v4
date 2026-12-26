import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { companionLine, companionMemory, companionMoment } from "./companion";
import type { LearningEvent, LessonCompletedEvent } from "./learning/events";
import type { TodayPlan } from "./todayPlan";

const today = "2026-12-16";
const plan: TodayPlan = {
  day: today, createdAt: today + "T01:00:00Z", reviewOn: true,
  steps: [{ kind: "continue", ref: "counting/count-in-a-row" }, { kind: "new", ref: "counting/quick-dice-patterns" }],
};
const row = (seq: number, extra: Partial<LessonCompletedEvent> = {}): LessonCompletedEvent => ({
  type: "lesson_completed", seq, learnerId: "mia", localDay: today, ts: today + "T03:00:00Z",
  skillId: "counting", lessonId: "count-in-a-row", questionsAnswered: 5, correctFirstTry: 3,
  supportsUsed: 0, ...extra,
} as LessonCompletedEvent);
const input = { learner: "mia", plan, done: [true, false], today, age: 8 };
const read = (history: LearningEvent[]) => companionMoment({ ...input, history });

describe("Counting companion", () => {
  it("recognises progress on comparable rounds even out of order", () => {
    const history = [row(2, { correctFirstTry: 4 }), row(1)];
    expect(read(history)).toEqual({ kind: "improved", band: "guided" });
    expect(companionMoment({ ...input, history, age: 5 })?.band).toBe("early");
    expect(companionMoment({ ...input, history, age: 12 })?.band).toBe("independent");
    expect(companionMoment({ ...input, history, age: null })?.band).toBe("guided");
    expect(companionMoment({ ...input, history, age: 15 })?.band).toBe("independent");
  });

  it("quantifies a comparable gain for older children and keeps early praise simple", () => {
    const history = [row(1), row(2, { correctFirstTry: 5 })];
    expect(read(history)).toEqual({ kind: "improved", count: "2", band: "guided" });
    expect(companionMoment({ ...input, history, age: 5 })).toEqual({ kind: "improved", band: "early" });
    expect(read([row(1), row(2, { correctFirstTry: 6 })])).toBeNull();
  });

  it("ignores previews, siblings, unrelated lessons, old results and changed round sizes", () => {
    // Not the same lesson before: no comparison, so this round is a new lesson learned.
    for (const patch of [{ learnerId: "leo" }, { entry: "preview" as const }, { lessonId: "quick-dice-patterns" },
      { skillId: "other" }]) {
      expect(read([row(1, patch), row(2, { correctFirstTry: 4 })])?.kind).toBe("learned");
    }
    // The same lesson, but too old or a different size to compare: known, so nothing to say.
    for (const patch of [{ localDay: "2026-11-01" }, { questionsAnswered: 4 }]) {
      expect(read([row(1, patch), row(2, { correctFirstTry: 4 })])).toBeNull();
    }
    expect(read([row(1, { supportsUsed: 1, entry: "preview" })])).toBeNull();
    expect(read([row(1, { supportsUsed: 1, learnerId: "leo" })])).toBeNull();
  });

  it("welcomes a return, acknowledges persistence and avoids inventing success", () => {
    const paused = { ...row(1), type: "lesson_abandoned" as const };
    expect(companionMoment({ ...input, done: [false, false], history: [paused] })?.kind).toBe("resume");
    expect(read([paused, row(2)])?.kind).toBe("returned");
    expect(read([row(1, { supportsUsed: 1 })])?.kind).toBe("supported");
    expect(read([row(1, { supportsUsed: 1, questionsAnswered: 0 })])).toBeNull();
    expect(companionMoment({ ...input, done: [true, true], history: [] })?.kind).toBe("finished");
    expect(companionMoment({ ...input, history: [], done: [], plan: { ...plan, welcomeBack: true } })?.kind).toBe("welcome");
    expect(companionMoment({ ...input, history: [], plan: null })).toBeNull();
  });
});

describe("perfect rounds", () => {
  const all = { correctFirstTry: 5 };
  it("cheers all right first try: new lesson is perfect, known lesson is mastered", () => {
    expect(read([row(1, all)])?.kind).toBe("perfect");
    expect(read([row(1, { ...all, localDay: "2026-10-01", ts: "2026-10-01T03:00:00Z" }), row(2, all)])?.kind).toBe("mastered");
    expect(read([row(1, { ...all, learnerId: "leo" }), row(2, all)])?.kind).toBe("perfect");
    expect(read([row(1, { ...all, lessonId: "quick-dice-patterns" }), row(2, all)])?.kind).toBe("perfect");
  });

  it("keeps the bigger story and skips lucky or helped rounds", () => {
    expect(read([row(1), row(2, all)])).toEqual({ kind: "improved", count: "2", band: "guided" });
    expect(read([{ ...row(1), type: "lesson_abandoned" } as LearningEvent, row(2, all)])?.kind).toBe("returned");
    expect(read([row(1, { ...all, supportsUsed: 1 })])?.kind).toBe("learned"); // helped: not "perfect"
    expect(read([row(1, { questionsAnswered: 1, correctFirstTry: 1 })])).toBeNull();
    expect(read([row(1, { questionsAnswered: 2, correctFirstTry: 2 })])?.kind).toBe("perfect");
  });

  it("notices a new lesson finished, but not a known one or a one-question round", () => {
    expect(read([row(1)])?.kind).toBe("learned");
    expect(read([row(1, { localDay: "2026-12-01", ts: "2026-12-01T03:00:00Z" }), row(2)])).toBeNull();
    expect(read([row(1, { questionsAnswered: 1, correctFirstTry: 0 })])).toBeNull();
    expect(read([row(1, { correctFirstTry: 0 })])?.kind).toBe("learned");
  });
});

describe("improved needs a real round", () => {
  it("does not call one lucky answer an improvement", () => {
    const one = (seq: number, correctFirstTry: number) => row(seq, { questionsAnswered: 1, correctFirstTry, ts: `${today}T0${seq}:00:00Z` });
    expect(read([one(1, 0), one(2, 1)])).toBeNull();
    const two = (seq: number, correctFirstTry: number) => row(seq, { questionsAnswered: 2, correctFirstTry, ts: `${today}T0${seq}:00:00Z` });
    expect(read([two(1, 1), two(2, 2)])?.kind).toBe("mastered");
    const three = (seq: number, correctFirstTry: number) => row(seq, { questionsAnswered: 3, correctFirstTry, ts: `${today}T0${seq}:00:00Z` });
    expect(read([three(1, 1), three(2, 2)])?.kind).toBe("improved");
  });
});

describe("help used", () => {
  it("names the help, unless a new lesson went well anyway", () => {
    expect(read([row(1, { supportsUsed: 1, correctFirstTry: 4 })])?.kind).toBe("learned");
    expect(read([row(1, { supportsUsed: 2, correctFirstTry: 3 })])?.kind).toBe("supported");
    const known = row(0, { localDay: "2026-12-10", ts: "2026-12-10T03:00:00Z", correctFirstTry: 4 });
    expect(read([known, row(1, { supportsUsed: 1, correctFirstTry: 4 })])?.kind).toBe("supported");
    expect(read([row(1, { questionsAnswered: 1, correctFirstTry: 1, supportsUsed: 1 })])?.kind).toBe("supported");
  });
});

describe("busy day", () => {
  const lesson = (seq: number, extra: Partial<LessonCompletedEvent> = {}) =>
    row(seq, { lessonId: `lesson-${seq}`, ts: `${today}T0${seq}:00:00Z`, ...extra });
  const day = (n: number) => Array.from({ length: n }, (_, i) => lesson(i + 1));
  it("counts the 3rd, 5th and 10th lesson finished today", () => {
    expect(read(day(2))?.kind).toBe("learned");
    expect(read(day(3))).toEqual({ kind: "busy", count: "3", band: "guided" });
    expect(read(day(4))?.kind).toBe("learned");
    expect(read(day(5))?.count).toBe("5");
  });

  it("counts only today's finished rounds, and lets improving or coming back speak first", () => {
    expect(read([lesson(1, { localDay: "2026-12-15" }), ...day(3).slice(1)])?.kind).toBe("learned");
    expect(read([{ ...lesson(1), type: "lesson_abandoned" } as LearningEvent, ...day(3).slice(1)])?.kind).toBe("learned");
    expect(read([lesson(1, { learnerId: "leo" }), ...day(3).slice(1)])?.kind).toBe("learned");
    const better = [lesson(1, { lessonId: "x" }), lesson(2), lesson(3, { lessonId: "x", correctFirstTry: 5 })];
    expect(read(better)?.kind).toBe("improved");
  });
});

describe("leaving a lesson", () => {
  const left = (seq: number, extra: Partial<LessonCompletedEvent> = {}) =>
    ({ ...row(seq, { ts: `${today}T0${seq}:00:00Z`, ...extra }), type: "lesson_abandoned" } as LearningEvent);
  const away = input; // this lesson's plan step is done, so no "pick it up"
  const say = (history: LearningEvent[]) => companionMoment({ ...away, history });
  it("is quiet the first time and gentle from the second", () => {
    expect(say([left(1)])).toBeNull();
    expect(say([left(1), left(2)])).toEqual({ kind: "gentle", count: "2", band: "guided" });
    expect(say([left(1), left(2), left(3)])?.count).toBe("3");
  });

  it("counts only since the lesson was last finished, this child and this lesson, within two weeks", () => {
    expect(say([left(1), row(2, { ts: `${today}T02:00:00Z` }), left(3)])).toBeNull();
    expect(say([left(1, { learnerId: "leo" }), left(2)])).toBeNull();
    expect(say([left(1, { lessonId: "quick-dice-patterns" }), left(2)])).toBeNull();
    expect(say([left(1, { localDay: "2026-11-20", ts: "2026-11-20T01:00:00Z" }), left(2)])).toBeNull();
  });

  it("asks to pick a plan step up only the first time", () => {
    const open = { ...input, done: [false, false] };
    expect(companionMoment({ ...open, history: [left(1)] })?.kind).toBe("resume");
    expect(companionMoment({ ...open, history: [left(1), left(2)] })?.kind).toBe("gentle");
  });
});

describe("relationship stages", () => {
  const yesterday = row(1, { localDay: "2026-12-15", ts: "2026-12-15T10:00:00Z" });
  const start = { ...input, done: [false], plan: { ...plan, steps: [plan.steps[1]] } };
  const memory = (days: string[]) => companionMemory("mia", today, [], { days, ever: days.length > 0 });

  it("never fabricates a relationship from empty, future, preview or sibling records", () => {
    const history = [row(1), { ...yesterday, learnerId: "sam" }, { ...yesterday, entry: "preview" as const },
      { ...yesterday, questionsAnswered: 0 }];
    expect(companionMemory("mia", today, history, { days: ["2026-12-17", "invalid", today], ever: true })).toEqual({
      stage: "starting", activeDays: 0, daysAway: null,
    });
    expect(companionMoment({ ...start, history: [] })).toBeNull();
  });

  it("says hello on a first day only when their record is empty (a new phone has no log)", () => {
    expect(companionMemory("mia", today, [], { days: [], ever: false })).toEqual({ stage: "starting", activeDays: 0, daysAway: null, firstDay: true });
    expect(companionMemory("mia", today, [], { days: [], ever: true }).firstDay).toBeUndefined();
    expect(companionMemory("mia", today, [], { days: ["2026-12-15"], ever: true }).firstDay).toBeUndefined();
    expect(companionMoment({ ...start, history: [], memory: companionMemory("mia", today, [], { days: [], ever: false }) })?.kind).toBe("first");
    expect(companionMoment({ ...start, history: [], memory: companionMemory("mia", today, [], { days: [], ever: true }) })).toBeNull();
  });

  it("names only yesterday’s latest completed lesson, even with out-of-order events", () => {
    const latest = { ...yesterday, seq: 2, lessonId: "quick-dice-patterns" };
    expect(companionMoment({ ...start, history: [latest, yesterday] })).toEqual({
      kind: "yesterday", band: "guided", ref: "counting/quick-dice-patterns",
    });
    expect(companionMoment({ ...start, history: [], memory: memory(["2026-12-15"]) })?.kind).toBe("building");
  });

  it("counts distinct days and gives a return after a break precedence over routine", () => {
    const regular = memory(["2026-12-09", "2026-12-14", "2026-12-14", "2026-12-15", "2026-12-08"]);
    expect(regular).toEqual({ stage: "regular", daysAway: 1, activeDays: 3 });
    expect(companionMoment({ ...start, history: [], memory: regular })).toMatchObject({ kind: "regular", count: "3" });
    const returning = memory(["2026-12-09", "2026-12-12", "2026-12-13"]);
    expect(companionMoment({ ...start, history: [], memory: returning })?.kind).toBe("welcome");
    expect(companionMoment({ ...start, history: [row(2, { supportsUsed: 1 })], memory: regular })?.kind).toBe("supported");
    expect(companionMoment({ ...input, done: [], history: [yesterday] })?.kind).toBe("resume");
  });
});

describe("companion wordings", () => {
  const en = JSON.parse(readFileSync("src/lib/i18n/locales/en.json", "utf8")).companion;
  const km = JSON.parse(readFileSync("src/lib/i18n/locales/km.json", "utf8")).companion;
  const kinds = ["welcome", "resume", "returned", "improved", "improvedBy", "perfect", "mastered", "learned", "busy", "gentle", "first", "supported", "finished", "yesterday", "building", "regular"];
  const slots = (s: string) => (s.match(/\{\w+\}/g) ?? []).sort().join();

  it("has every wording in English and Khmer, with the same blanks", () => {
    for (const band of ["early", "guided", "independent"]) for (const kind of kinds) {
      for (const k of [kind, kind + "2", kind + "3"]) {
        expect(en[band][k], `${band}.${k}`).toBeTruthy();
        expect(km[band][k], `km ${band}.${k}`).toBeTruthy();
        expect(slots(en[band][k])).toBe(slots(en[band][kind]));
        expect(slots(km[band][k])).toBe(slots(en[band][kind]));
      }
    }
  });

  it("keeps one wording for the day and uses all of them across days", () => {
    const moment = { kind: "welcome", band: "early" };
    const line = (day: string) => companionLine(moment, () => undefined, String, day).key;
    expect(line("2026-12-16")).toBe(line("2026-12-16"));
    const seen = new Set(Array.from({ length: 30 }, (_, i) => line(`2026-12-${String(i + 1).padStart(2, "0")}`)));
    expect(seen).toEqual(new Set(["companion.early.welcome", "companion.early.welcome2", "companion.early.welcome3"]));
    expect(companionLine(moment, () => undefined, String).key).toBe("companion.early.welcome");
  });
});
