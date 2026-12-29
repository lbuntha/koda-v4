import { describe, expect, it } from "vitest";
import { learnTiles, pickOf } from "./LearnTiles";

const subjects = [
  { id: "math", name: "Math" },
  { id: "science", name: "Science", icon: "subject-thinking", tone: "pink" },
];
const labels = { reading: "Reading", writing: "Writing & Drawing" };

describe("the tiles Learn opens on", () => {
  it("lists subjects, then Reading, Writing & Drawing", () => {
    expect(learnTiles(subjects, labels).map((tile) => tile.id)).toEqual([
      "subject:math", "books", "trace", "subject:science",
    ]);
  });

  it("puts games after the subjects", () => {
    const game = { id: "game:word" as const, label: "Word Guess", art: "kit-words" as const, tone: "pink" as const };
    expect(learnTiles(subjects, labels, [game]).map((tile) => tile.id).at(-1)).toBe("game:word");
  });

  it("uses a subject's own picture and colour, and defaults for the rest", () => {
    const [math, books, trace, science] = learnTiles(subjects, labels);
    expect([math.art, math.tone]).toEqual(["discovery-math", "indigo"]);
    expect([science.art, science.tone]).toEqual(["subject-thinking", "pink"]);
    expect(books.art).toBe("discovery-reading");
    expect(trace.art).toBe("discovery-writing");
  });

  it("reads which tile is open from where Learn is", () => {
    expect(pickOf({ category: "lessons", subject: null })).toBe("all");
    expect(pickOf({ category: "lessons", subject: "math" })).toBe("subject:math");
    expect(pickOf({ category: "books", subject: "math" })).toBe("books");
    expect(pickOf({ category: "trace", subject: null })).toBe("trace");
  });
});
