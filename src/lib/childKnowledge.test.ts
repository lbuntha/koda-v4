import { describe, expect, it } from "vitest";
import { OTHER_PLACE, knowledgeByPlace, levelOf, readingLevel } from "./childKnowledge";
import { buildReport, type ReadingSummary } from "./childReport";

const row = (conceptKey: string, skillId: string, correctFirstTry: number, questionsAnswered = 20) => ({
  conceptKey, skillIds: [skillId], questionsAnswered, correctFirstTry, lessonsCompleted: 2, practisedOn: ["2026-08-20", "2026-08-21"],
});
const placeOf = (skillId: string) => ({ counting: "subject:math", tiles: "subject:hidden" })[skillId] ?? null;

describe("what a child knows, by subject", () => {
  it("sorts lessons into the places Learn has, and keeps the unclaimed ones", () => {
    const report = buildReport("l_1", [
      row("known", "counting", 20), row("stuck", "counting", 3), row("new", "counting", 2, 2), row("filed-nowhere", "x", 20), row("hidden", "tiles", 20),
    ]);
    const places = knowledgeByPlace(report, ["subject:science", "subject:math"], placeOf);

    expect(places.map((place) => place.id)).toEqual(["subject:math", OTHER_PLACE]);
    expect(places[0].counts).toEqual({ knows: 1, learning: 1, help: 1 });
    expect(places[0].groups.help[0].conceptKey).toBe("stuck");
    expect(places[1].counts.knows).toBe(2);
  });

  it("leaves out a lesson nothing was answered in", () => {
    expect(knowledgeByPlace(buildReport("l_1", [row("opened", "counting", 0, 0)]), ["subject:math"], placeOf)).toEqual([]);
  });

  it("gives a mark only once something can be judged, and one hard lesson does not mark a subject down", () => {
    expect(levelOf({ knows: 0, learning: 5, help: 0 })).toBe("started");
    expect(levelOf({ knows: 9, learning: 2, help: 1 })).toBe("well");
    expect(levelOf({ knows: 3, learning: 6, help: 1 })).toBe("growing");
    expect(levelOf({ knows: 3, learning: 1, help: 1 }), "full marks need nearly nothing going badly").toBe("growing");
    expect(levelOf({ knows: 2, learning: 6, help: 2 })).toBe("help");
  });

  it("marks reading from the quizzes, all parts together", () => {
    const reading = (answered: number, correctFirstTry: number): ReadingSummary => ({
      days: 30, readingDays: 1, booksFinished: 1, pageVisits: 1, quiz: { comprehension: { answered, correctFirstTry } },
    });
    expect(readingLevel(reading(4, 4))).toBe("started");
    expect(readingLevel(reading(20, 18))).toBe("well");
    expect(readingLevel(reading(20, 12))).toBe("growing");
    expect(readingLevel(reading(20, 5))).toBe("help");
  });
});
