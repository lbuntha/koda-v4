import { afterEach, expect, it, vi } from "vitest";
import { readChildProfile, readPlanningProfile } from "./childProfile";
import { LearningLog, setActiveLearner } from "./learning/learningLog";
import { applyDoc } from "./sync/apply";
import { SessionAPI } from "./sync/session";
import { saveMemory } from "../world/kodaSuggest";
import { EMPTY_MEMORY } from "../skills/kit/world3d/brain/suggest";

const saturday = new Date(2026, 11, 19, 12);
const monday = new Date(2026, 11, 21, 12);
const puzzle = { skillId: "tangram", lessonId: "learn-the-controls", activityId: "board", conceptKey: "tg-g1-learn-the-controls" };

function pulled(kind: string, body: Record<string, unknown>, rev = 1) {
  expect(applyDoc({ kind, key: "mia", learnerId: "mia", body, rev, serverSeq: rev })).toBe(true);
}

function finish(learnerId: string, correct: boolean) {
  const base = { ...puzzle, learnerId, sessionId: "round", tzOffsetMinutes: 0 };
  for (let seq = 1; seq <= 8; seq++) {
    const localDay = seq <= 4 ? "2026-12-15" : "2026-12-16";
    LearningLog.record({
      ...base, id: learnerId + seq, seq, localDay, ts: localDay + "T08:00:00Z",
      type: "answer_submitted", questionId: String(seq), attempt: 1, correct, responseMs: 1000, supportsUsed: 0,
    });
  }
  LearningLog.record({
    ...base, id: learnerId + "end", seq: 9, localDay: "2026-12-16", ts: "2026-12-16T08:01:00Z",
    type: "lesson_completed", questionsAnswered: 8, correctFirstTry: correct ? 8 : 0,
    firstTryAccuracy: correct ? 1 : 0, supportsUsed: 0, medianResponseMs: 1000, durationMs: 8000,
  });
}

afterEach(() => {
  vi.restoreAllMocks();
  setActiveLearner(null);
  LearningLog.clear();
  localStorage.clear();
  sessionStorage.clear();
});

it("defaults safely for a new or legacy learner and reads no preview age", () => {
  setActiveLearner({ id: "mia" });
  pulled("interests", { topics: "legacy" });
  const profile = readChildProfile(saturday);
  expect(profile).toMatchObject({
    learner: "mia", age: null, learningGrade: null, schedule: { sessionMinutes: null },
    learning: { mastery: [], strengths: [], needsSupport: [], daysAway: null },
    engagement: { skills: [], interests: [], suggestions: {} },
  });
  expect(profile.interfaceLanguage).toBeTruthy();
  expect(profile).not.toHaveProperty("history");
});

it("reflects pulled preferences and weekend overrides on the next offline read", () => {
  setActiveLearner({ id: "mia" });
  pulled("childSettings", { sessionMinutes: 25, schoolGrade: 3, goals: ["read"],
    weekend: { allowedHours: { from: 8, to: 18 }, sessionMinutes: 55 } });
  pulled("learningGrade", { grade: 2 });
  pulled("interests", { topics: ["animals", "unknown", "animals"] });
  expect(readChildProfile(saturday)).toMatchObject({
    learningGrade: 2, settings: { schoolGrade: 3, goals: ["read"] },
    schedule: { sessionMinutes: 55, allowedHours: { from: 8, to: 18 } },
    engagement: { interests: ["animals"] },
  });
  pulled("interests", { topics: ["drawing"] }, 2);
  expect(readChildProfile(monday)).toMatchObject({
    schedule: { sessionMinutes: 25, allowedHours: null }, engagement: { interests: ["drawing"] },
  });
});

it("keeps mastery, activity, world responses and age separate during a sibling switch", () => {
  vi.spyOn(SessionAPI, "current").mockReturnValue({
    learnerId: "mia", learnerBirthYear: 2018, role: "child", deviceId: "device",
    accessToken: "", refreshToken: "", expiresAt: 0,
  });
  setActiveLearner({ id: "mia" });
  finish("mia", true);
  saveMemory("mia", { ...EMPTY_MEMORY, diary: { play: { yes: ["2026-12-16"], no: [] } } });
  pulled("interests", { topics: ["shapes"] });
  expect(readChildProfile(saturday)).toMatchObject({
    age: 8, teachingBand: "guided", learning: { strengths: [puzzle.conceptKey], daysAway: 3 },
    engagement: { skills: [{ skillId: "tangram", completed: 1 }], suggestions: { play: { yes: ["2026-12-16"] } } },
  });
  setActiveLearner({ id: "sam" });
  finish("sam", false);
  expect(readChildProfile(saturday)).toMatchObject({
    learner: "sam", age: null, learning: { strengths: [], needsSupport: [puzzle.conceptKey] },
    engagement: { interests: [], suggestions: {}, skills: [{ completed: 1 }] },
  });
  expect(readPlanningProfile(saturday).history.every(e => e.learnerId === "sam")).toBe(true);
  setActiveLearner({ id: "mia" });
  expect(readChildProfile(saturday).learning.strengths).toEqual([puzzle.conceptKey]);
});

it("recognizes activity from a second device without claiming a particular lesson", () => {
  setActiveLearner({ id: "mia" });
  applyDoc({ kind: "coinDevice", key: "mia:tablet", learnerId: "mia", rev: 1, serverSeq: 1,
    body: { earned: 30, spent: 0, days: { "2026-12-16": 10, "2026-12-17": 10, "2026-12-18": 10 } } });
  expect(readChildProfile(saturday).engagement.companion).toEqual({
    stage: "regular", daysAway: 1, activeDays: 3,
  });
  setActiveLearner({ id: "sam" });
  expect(readChildProfile(saturday).engagement.companion.stage).toBe("starting");
});
