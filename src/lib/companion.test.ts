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
  });

  it("quantifies a comparable gain for older children and keeps early praise simple", () => {
    const history = [row(1), row(2, { correctFirstTry: 5 })];
    expect(read(history)).toEqual({ kind: "improved", count: "2", band: "guided" });
    expect(companionMoment({ ...input, history, age: 5 })).toEqual({ kind: "improved", band: "early" });
    expect(read([row(1), row(2, { correctFirstTry: 6 })])).toBeNull();
  });

  it("ignores previews, siblings, unrelated lessons, old results and changed round sizes", () => {
    for (const patch of [{ learnerId: "leo" }, { entry: "preview" as const }, { lessonId: "quick-dice-patterns" },
      { skillId: "other" }, { localDay: "2026-11-01" }, { questionsAnswered: 4 }]) {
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

describe("relationship stages", () => {
  const yesterday = row(1, { localDay: "2026-12-15", ts: "2026-12-15T10:00:00Z" });
  const start = { ...input, done: [false], plan: { ...plan, steps: [plan.steps[1]] } };
  const memory = (days: string[]) => companionMemory("mia", today, [], days);

  it("never fabricates a relationship from empty, future, preview or sibling records", () => {
    const history = [row(1), { ...yesterday, learnerId: "sam" }, { ...yesterday, entry: "preview" as const },
      { ...yesterday, questionsAnswered: 0 }];
    expect(companionMemory("mia", today, history, ["2026-12-17", "invalid", today])).toEqual({
      stage: "starting", activeDays: 0, daysAway: null,
    });
    expect(companionMoment({ ...start, history: [] })).toBeNull();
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
  const kinds = ["welcome", "resume", "returned", "improved", "improvedBy", "supported", "finished", "yesterday", "building", "regular"];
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
