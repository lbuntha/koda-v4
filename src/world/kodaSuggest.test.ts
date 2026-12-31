import { beforeEach, describe, expect, it } from "vitest";
import { CHILD_SETTINGS_DEFAULTS, type ChildSettings } from "../lib/childSettings";
import type { StudyGate } from "../lib/sessionTime";
import type { TodayPlan } from "../lib/todayPlan";
import { DECLINE_MS, EMPTY_MEMORY, decline } from "../skills/kit/world3d/brain/suggest";
import { closingHour, contextFrom, loadMemory, markBreak, nearGoal, planProgress, saveMemory, studiedSinceBreak, studyHourFor } from "./kodaSuggest";
import type { GoalStand } from "../lib/rewards";

const settings = (patch: Partial<ChildSettings>): ChildSettings => ({ ...CHILD_SETTINGS_DEFAULTS, ...patch });
const MONDAY = new Date(2026, 11, 14, 16, 0);
const SATURDAY = new Date(2026, 11, 19, 16, 0);

beforeEach(() => sessionStorage.clear());

describe("study hour", () => {
  it("is the parent's reminder hour when set", () => {
    expect(studyHourFor(settings({ reminderHour: 18 }), MONDAY)).toBe(18);
    expect(studyHourFor(settings({ reminderHour: 18, reminderDays: [2] }), MONDAY)).toBeNull();
  });
  it("falls back to the school shift", () => {
    expect(studyHourFor(settings({ reminderHour: null, schoolShift: "morning" }), MONDAY)).toBe(14);
    expect(studyHourFor(settings({ schoolShift: "afternoon" }), MONDAY)).toBe(8);
    expect(studyHourFor(settings({ schoolShift: "fullDay" }), MONDAY)).toBe(17);
    expect(studyHourFor(settings({ schoolShift: "flexible" }), MONDAY)).toBeNull();
    expect(studyHourFor(settings({}), MONDAY)).toBeNull();
  });
  it("follows the weekend's own reminder on a weekend", () => {
    const s = settings({ reminderHour: 18, weekend: { sessionMinutes: null, allowedHours: null, reminderHour: 10 } });
    expect(studyHourFor(s, SATURDAY)).toBe(10);
    expect(studyHourFor(s, MONDAY)).toBe(18);
  });
});

describe("closing hour", () => {
  it("is the end of the allowed hours, overnight windows too", () => {
    expect(closingHour({ from: 16, to: 20 })).toBe(20);
    expect(closingHour({ from: 20, to: 7 })).toBe(7);
    expect(closingHour(null)).toBeNull();
  });
});

describe("breaks", () => {
  it("counts minutes studied since the last break", () => {
    expect(studiedSinceBreak("l1", 22)).toBe(22);
    markBreak("l1", 10);
    expect(studiedSinceBreak("l1", 22)).toBe(12);
    expect(studiedSinceBreak("l2", 22)).toBe(22);
  });
});

describe("memory", () => {
  it("keeps a declined need across visits, and survives garbage", () => {
    saveMemory("l1", decline(EMPTY_MEMORY, "studyTime", 5));
    expect(loadMemory("l1").declined.studyTime).toBe(5);
    expect(loadMemory("l1").shown).toBe(0);
    sessionStorage.setItem("koda.suggest.memory.l1", "{nope");
    expect(loadMemory("l1")).toEqual(EMPTY_MEMORY);
  });

  it("keeps the diary on the device across days (a new tab), per child", () => {
    saveMemory("l2", decline(EMPTY_MEMORY, "fun", 5, "wardrobe", "2026-12-14"));
    sessionStorage.clear();
    expect(loadMemory("l2").diary).toEqual({ "fun:wardrobe": { yes: [], no: ["2026-12-14"] } });
    expect(loadMemory("l2").declined).toEqual({});
    expect(loadMemory("l3").diary).toBeUndefined();
    localStorage.setItem("koda.suggest.diary.l2", "[1,2]");
    expect(loadMemory("l2").diary).toBeUndefined();
  });
});

describe("plan progress", () => {
  const plan = { day: "2026-12-14", steps: [{ kind: "fix", ref: "a/1" }, { kind: "fix", ref: "a/2" }, { kind: "new", ref: "b/1" }] } as unknown as TodayPlan;
  it("counts steps done and mistakes still waiting", () => {
    expect(planProgress(plan, [true, false, false])).toMatchObject({ total: 3, done: 1, fixesLeft: 1 });
    expect(planProgress(null, [])).toBeNull();
  });
  it("adds up the minutes left, and says what the first waiting mistakes are about and when", () => {
    const why = {
      subjectOf: (skillId: string) => (skillId === "a" ? "Math" : undefined),
      lastWrongDay: (ref: string) => (ref === "a/2" ? "2026-12-13" : undefined),
      today: "2026-12-14",
    };
    expect(planProgress(plan, [true, false, false], why)).toEqual({ total: 3, done: 1, fixesLeft: 1, minutesLeft: 7, fixAbout: "Math", fixWhen: "yesterday" });
    expect(planProgress(plan, [true, false, false], { ...why, lastWrongDay: () => "2026-12-14" })?.fixWhen).toBe("today");
    expect(planProgress(plan, [true, false, false], { ...why, lastWrongDay: () => "2026-12-02" })?.fixWhen).toBe("earlier");
    const nothingKnown = planProgress(plan, [true, false, false], { subjectOf: () => undefined, lastWrongDay: () => undefined, today: "2026-12-14" });
    expect(nothingKnown).not.toHaveProperty("fixAbout");
    expect(nothingKnown).not.toHaveProperty("fixWhen");
  });
});

describe("the parent's goal that is close", () => {
  const plan = (patch: Partial<GoalStand>): GoalStand => ({ id: "plan", met: false, coins: 20, done: 2, total: 4, percent: 70, ...patch });
  it("is the plan goal a step or two away", () => {
    expect(nearGoal([plan({})])).toEqual({ id: "plan", left: 1, coins: 20 });
    expect(nearGoal([plan({ done: 0, total: 6 })])).toBeNull();
    expect(nearGoal([plan({ met: true })])).toBeNull();
  });
  it("is the days goal when today would complete it", () => {
    const days: GoalStand = { id: "days", met: false, coins: 50, run: 4, need: 5 };
    expect(nearGoal([days])).toEqual({ id: "days", left: 1, coins: 50, need: 5 });
    expect(nearGoal([{ ...days, run: 2 }])).toBeNull();
  });
  it("prefers the plan goal; nothing when offline or off", () => {
    expect(nearGoal([{ id: "days", met: false, coins: 50, run: 4, need: 5 }, plan({})])?.id).toBe("plan");
    expect(nearGoal(null)).toBeNull();
    expect(nearGoal([{ id: "time", met: false, coins: 20, minutes: 10, cap: 15 }])).toBeNull();
  });
});

describe("context", () => {
  const gate: StudyGate = { cap: 20, capReason: "parent", spent: 15, left: 5, dayDone: false, hours: { from: 14, to: 20 }, outsideHours: false, closed: false };
  it("puts the gate, schedule and likes together for the brain", () => {
    const ctx = contextFrom({ now: MONDAY, gate, settings: settings({ schoolShift: "morning", goals: ["read"] }), opensAt: 14, plan: { total: 3, done: 1, fixesLeft: 1 }, studied: 4, likes: ["animals"], memory: EMPTY_MEMORY });
    expect(ctx).toMatchObject({ hour: 16, minutesLeft: 5, timeUp: false, closesAt: 20, studyHour: 14, studiedSinceBreak: 4, likes: ["animals"], plan: { fixesLeft: 1 } });
    expect(ctx.nowMs).toBe(MONDAY.getTime());
  });
  it("is time up when the gate is closed, naming when Koda opens again", () => {
    const outside = contextFrom({ now: MONDAY, gate: { ...gate, outsideHours: true, closed: true }, settings: settings({}), opensAt: 14, plan: null, studied: 0, likes: [], memory: EMPTY_MEMORY });
    expect(outside).toMatchObject({ timeUp: true, opensAt: 14 });
    /* Minutes spent: see you tomorrow, no hour. */
    const spent = contextFrom({ now: MONDAY, gate: { ...gate, dayDone: true, closed: true, left: 0 }, settings: settings({}), opensAt: 14, plan: null, studied: 0, likes: [], memory: EMPTY_MEMORY });
    expect(spent).toMatchObject({ timeUp: true, opensAt: null });
  });
  it("closes at the end of today's hours from the gate (the weekend's own on a weekend)", () => {
    const weekendGate = { ...gate, hours: { from: 8, to: 21 } };
    expect(contextFrom({ now: SATURDAY, gate: weekendGate, settings: settings({}), opensAt: null, plan: null, studied: 0, likes: [], memory: EMPTY_MEMORY }).closesAt).toBe(21);
    expect(contextFrom({ now: SATURDAY, gate: { ...gate, hours: null }, settings: settings({}), opensAt: null, plan: null, studied: 0, likes: [], memory: EMPTY_MEMORY }).closesAt).toBeNull();
  });
  it("keeps memory as given (the brain applies the ten minutes)", () => {
    const memory = decline(EMPTY_MEMORY, "rest", MONDAY.getTime() - DECLINE_MS);
    expect(contextFrom({ now: MONDAY, gate, settings: settings({}), opensAt: null, plan: null, studied: 0, likes: [], memory }).memory).toBe(memory);
  });
});
