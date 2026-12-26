import { describe, expect, it } from "vitest";
import { TRACE_SKILL_ID } from "../../trace/learning";
import { KHMER_PATH_SKILL_ID, pathSkillId } from "../../khmerPath/learning";
import { WORD_GUESS_SKILL_ID } from "../../puzzles/learning";
import { REBUS_SKILL_ID } from "../../rebus/learning";
import { placeOfRound, talentRows, TALENT_MIN_ANSWERS } from "./talent";
import type { JournalDay } from "./journal";

const assignments = { counting: "math", observation: "thinking" };
const lesson = (skillId: string, answered: number, correctFirstTry: number, lessonId = "l1") => ({ skillId, lessonId, rounds: 1, answered, correctFirstTry, minutes: 1 });
const day = (lessons: ReturnType<typeof lesson>[], quiz?: { answered: number; correctFirstTry: number }): JournalDay => ({
  day: "2026-12-06",
  lessons,
  books: quiz ? [{ bookId: "b", lessonId: "b@1", pages: 3, pageCount: 3, finished: true, minutes: 2, quiz }] : [],
  answered: 0,
  correctFirstTry: 0,
  minutes: 0,
});

describe("talent", () => {
  it("files each round under its Discovery place", () => {
    expect(placeOfRound("counting", "x", assignments)).toBe("subject:math");
    expect(placeOfRound(TRACE_SKILL_ID, "km-a3-ka", assignments)).toBe("trace");
    expect(placeOfRound(KHMER_PATH_SKILL_ID, "khmer-path:ka", assignments)).toBe("course:km");
    expect(placeOfRound(KHMER_PATH_SKILL_ID, "path-en:b", assignments)).toBe("course:en");
    expect(placeOfRound(pathSkillId("en"), "path-en:b", assignments)).toBe("course:en");
    expect(placeOfRound(WORD_GUESS_SKILL_ID, "w", assignments)).toBe("game:word");
    expect(placeOfRound(REBUS_SKILL_ID, "rebus:science", assignments)).toBe("game:rebus");
    expect(placeOfRound("unfiled", "x", assignments)).toBeNull();
  });

  it("adds up rounds and book quizzes, in the places' order, and marks a % sure only after enough answers", () => {
    const places = [{ id: "subject:math", label: "Math" }, { id: "books", label: "Reading" }, { id: "trace", label: "Writing" }, { id: "subject:thinking", label: "Thinking" }];
    const rows = talentRows(
      [day([lesson("counting", 6, 5), lesson("observation", 4, 2)], { answered: 10, correctFirstTry: 8 }), day([lesson("counting", 6, 6)])],
      places,
      assignments,
    );
    expect(rows.map((r) => [r.id, r.answered, r.percent, r.sure])).toEqual([
      ["subject:math", 12, 92, true],
      ["books", 10, 80, true],
      ["subject:thinking", 4, 50, false],
    ]);
    expect(TALENT_MIN_ANSWERS).toBe(10);
  });
});
