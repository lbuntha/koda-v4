import { describe, expect, it } from "vitest";
import type { LessonCompletedEvent } from "../lib/learning/events";
import { getSkillLessons, isPracticeLesson } from "./index";
import { EASIER, afterWarmup, courseAfter, easierLesson, easierRef, forgetWarmup, needsEasier, nextCourseLesson, rememberWarmup } from "./ladder";

const viewer = { age: 6, showAllSkills: true, isDeveloper: true };
const taught = (skillId: string) => getSkillLessons(skillId, viewer).filter((l) => !isPracticeLesson(l));

describe("the easier lesson a grade down", () => {
  it("names only real teaching lessons, each helped by one lesson", () => {
    for (const [skillId, rows] of Object.entries(EASIER)) {
      const mine = new Set(taught(skillId).map((l) => l.id));
      const helped = Object.values(rows).flatMap((ids) => ids.split(" "));
      expect(helped.filter((id) => !mine.has(id)), skillId).toEqual([]);
      expect(helped.filter((id, i) => helped.indexOf(id) !== i), skillId).toEqual([]);
      for (const id of helped) {
        const easier = easierLesson({ skillId, id }, viewer);
        expect(easier, `${skillId}/${id} → ${easierRef(skillId, id)}`).toBeDefined();
        expect(isPracticeLesson(easier!)).toBe(false);
        expect(courseAfter(easier!.skillId)).toBe(skillId);
      }
    }
  });

  it("stays quiet where nothing easier fits, or the easier course is not open to the child", () => {
    expect(easierLesson({ skillId: "grade1-english", id: "write-plan" }, viewer)).toBeUndefined();
    expect(easierLesson({ skillId: "grade1-english", id: "pairs-sh" }, { ...viewer, showAllSkills: false, isDeveloper: false })).toBeUndefined();
  });
});

describe("the course after this one", () => {
  const lessons = taught("kindergarten-english");
  const done = Object.fromEntries(lessons.map((l) => [l.levelNumber, 2]));
  const last = lessons[lessons.length - 1].levelNumber;

  it("opens the next grade once every teaching lesson is done, counting the one just played", () => {
    const { [last]: _, ...almost } = done;
    expect(nextCourseLesson("kindergarten-english", almost, viewer)).toBeUndefined();
    expect(nextCourseLesson("kindergarten-english", almost, viewer, last)?.ref).toBe(taught("grade1-english")[0].ref);
    expect(nextCourseLesson("kindergarten-english", done, viewer)?.ref).toBe(taught("grade1-english")[0].ref);
  });

  it("goes on from where the child is, and ends with the last grade", () => {
    const grade1 = taught("grade1-english");
    expect(nextCourseLesson("kindergarten-english", { ...done, [grade1[0].levelNumber]: 3 }, viewer)?.ref).toBe(grade1[1].ref);
    const grade2 = taught("grade2-english");
    expect(nextCourseLesson("grade1-english", Object.fromEntries(grade1.map((l) => [l.levelNumber, 3])), viewer)?.ref).toBe("grade2-english/e01-03");
    expect(nextCourseLesson("grade2-english", Object.fromEntries(grade2.map((l) => [l.levelNumber, 3])), viewer)?.ref).toBe("grade3-english/e01-01");
    const grade3 = taught("grade3-english");
    expect(nextCourseLesson("grade3-english", Object.fromEntries(grade3.map((l) => [l.levelNumber, 3])), viewer)).toBeUndefined();
    expect(nextCourseLesson("counting", {}, viewer)).toBeUndefined();
  });
});

const round = (id: string, accuracy: number, patch: Partial<LessonCompletedEvent> = {}) => ({
  type: "lesson_completed", id, skillId: "grade1-english", lessonId: "pairs-sh", conceptKey: "g1e-pairs-sh", learnerId: "mia",
  firstTryAccuracy: accuracy, questionsAnswered: 3, ...patch,
}) as LessonCompletedEvent;

describe("when to go back a grade", () => {
  it("waits for two hard rounds in a row of the same lesson", () => {
    const now = round("now", 0.33);
    expect(needsEasier(now, [now])).toBe(false);
    expect(needsEasier(now, [round("1", 0), now])).toBe(true);
    expect(needsEasier(now, [round("1", 0), round("2", 0.67), now])).toBe(false);
    expect(needsEasier(round("now", 0.67), [round("1", 0)])).toBe(false);
  });

  it("does not count another child, another lesson, or practice", () => {
    const now = round("now", 0);
    for (const patch of [{ learnerId: "sam" }, { lessonId: "pairs-ch" }, { practice: true }]) expect(needsEasier(now, [round("1", 0, patch)])).toBe(false);
  });

  it("remembers the lesson to come back to, for that child only", () => {
    rememberWarmup("mia", "kindergarten-english/sh", "grade1-english/pairs-sh");
    expect(afterWarmup("sam", "kindergarten-english/sh", viewer)).toBeUndefined();
    expect(afterWarmup("mia", "kindergarten-english/sh", viewer)?.id).toBe("pairs-sh");
    forgetWarmup("mia", "kindergarten-english/sh");
    expect(afterWarmup("mia", "kindergarten-english/sh", viewer)).toBeUndefined();
  });
});
