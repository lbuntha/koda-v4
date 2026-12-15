import { render } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { getSkillLessons } from "../../curriculum";
import { LearningLog, setActiveLearner } from "../../lib/learning/learningLog";
import type { KodaSDK } from "../types";
import { SkillHost } from "./SkillHost";

const viewer = vi.hoisted(() => ({ age: 7, isDeveloper: true, showAllSkills: true }));
let sdk: KodaSDK;

vi.mock("../viewer", async importOriginal => ({
  ...await importOriginal<typeof import("../viewer")>(),
  useAudienceViewer: () => viewer,
}));
vi.mock("../registry", async importOriginal => ({
  ...await importOriginal<typeof import("../registry")>(),
  useLoadedSkill: () => true,
  resolveActivity: () => ({
    component: ({ koda }: { koda: KodaSDK }) => {
      sdk = koda;
      return null;
    },
  }),
}));

afterEach(() => {
  setActiveLearner(null);
  LearningLog.clear();
});

it("uses the completed round and checks the current learner and study gate again on open", () => {
  const path = getSkillLessons("cross-math", viewer);
  const current = path.find(l => l.id === "up-to-fifteen")!;
  const next = path.find(l => l.id === "up-to-twenty")!;
  const start = vi.fn();
  let closed = false;
  setActiveLearner({ id: "mia" });
  render(
    <SkillHost
      activityRef={current.activity}
      level={current.levelNumber}
      lesson={{ lessonId: current.id, conceptKey: current.conceptKey! }}
      snapshot={{ xp: 0, level: 1, streakDays: 0, problemsSolved: 0, dailyGoal: 5, dailySolved: 0 }}
      onAwardXp={vi.fn()} onComplete={vi.fn()} onExit={vi.fn()}
      onStartLesson={start} timeUp={() => closed}
    />,
  );
  function finish() {
    sdk.learning.startLesson("path", current.levelNumber);
    for (let index = 1; index <= 5; index++) {
      const questionId = String(index);
      sdk.learning.present({ index, questionId, taskKind: "sum" });
      sdk.learning.answered({ questionId, correct: true });
    }
    return sdk.learning.completeLesson()?.challenge;
  }
  expect(finish()).toBeUndefined();
  const offer = finish();
  expect(offer?.direction).toBe("stretch");
  closed = true;
  offer?.open();
  expect(finish()).toBeUndefined();
  closed = false;
  setActiveLearner({ id: "sam" });
  offer?.open();
  expect(start).not.toHaveBeenCalled();
  setActiveLearner({ id: "mia" });
  offer?.open();
  expect(start).toHaveBeenCalledWith(next.levelNumber);
});
