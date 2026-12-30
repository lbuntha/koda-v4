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
      snapshot={{ streakDays: 0, problemsSolved: 0, dailyGoal: 5, dailySolved: 0 }}
      onComplete={vi.fn()} onExit={vi.fn()}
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

it("warms up a grade down after two hard rounds, then leads back to the same lesson", () => {
  const lessonOf = (skill: string, id: string) => getSkillLessons(skill, viewer).find(l => l.id === id)!;
  const hard = lessonOf("grade1-english", "pairs-sh");
  const easier = lessonOf("kindergarten-english", "sh");
  const start = vi.fn();
  setActiveLearner({ id: "mia" });
  const host = (lesson: typeof hard, next?: { levelNumber: number; lessonNumber: number }) => (
    <SkillHost
      key={lesson.ref}
      activityRef={lesson.activity}
      level={lesson.levelNumber}
      lesson={{ skillId: lesson.skillId, lessonId: lesson.id, conceptKey: lesson.conceptKey! }}
      snapshot={{ streakDays: 0, problemsSolved: 0, dailyGoal: 5, dailySolved: 0 }}
      onComplete={vi.fn()} onExit={vi.fn()} onStartLesson={start} nextLesson={next}
    />
  );
  const miss = () => {
    sdk.learning.startLesson("path", hard.levelNumber);
    for (let index = 1; index <= 3; index++) {
      const questionId = String(index);
      sdk.learning.present({ index, questionId, taskKind: "topic" });
      sdk.learning.answered({ questionId, correct: false });
      sdk.learning.answered({ questionId, correct: true });
    }
    return sdk.learning.completeLesson()?.challenge;
  };
  const { rerender } = render(host(hard));
  expect(miss()).toBeUndefined();
  const offer = miss();
  expect(offer).toMatchObject({ direction: "warmup", label: `Warm up: ${easier.title}` });
  offer!.open();
  expect(start).toHaveBeenLastCalledWith(easier.levelNumber);

  rerender(host(easier, { levelNumber: 999, lessonNumber: 9 }));
  expect(sdk.ui.nextLesson?.label).toBe(`Go back to ${hard.title}`);
  sdk.ui.nextLesson!.open();
  expect(start).toHaveBeenLastCalledWith(hard.levelNumber);
});
