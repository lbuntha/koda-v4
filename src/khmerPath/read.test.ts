import { describe, expect, it } from "vitest";
import { isScored, mixedTiles, readSteps } from "./read";
import type { PublishedStop } from "./readContent";

const ka: PublishedStop = {
  id: "ka",
  rev: 1,
  sounds: ["កា", "កិ"],
  words: [
    { text: "កោះ", help: { en: { meaning: "island", sayAs: "kaoh" } }, picture: "island", tiles: ["ក", "ោះ"] },
    { text: "កែ", help: { en: { meaning: "to fix", sayAs: "kae" } }, picture: null, tiles: ["ក", "ែ"] },
    { text: "កុក", help: { en: { meaning: "egret", sayAs: "kok" } }, picture: "bird", tiles: ["ក", "ុ", "ក"] },
  ],
  sentences: [],
  build: [],
};
const check: PublishedStop = {
  id: "check-1",
  rev: 1,
  sounds: [],
  words: [],
  sentences: [{ text: "ខោ ចៅ។", help: {}, question: "Whose?", choices: ["ចៅ", "ខែ"], answer: "ចៅ" }],
  build: [{ text: "ចេក", help: { en: { meaning: "banana" } }, picture: "banana", tiles: ["ច", "េ", "ក"] }],
};

describe("the Read step's questions", () => {
  it("at a letter: sounds, each word (its picture when it has one), then two words to build", () => {
    const steps = readSteps(ka, { ka });
    expect(steps.map((s) => s.kind)).toEqual(["sounds", "picture", "listen", "picture", "build", "build"]);
    for (const s of steps) {
      if (s.kind !== "picture") continue;
      expect(s.choices).toHaveLength(3);
      expect(new Set(s.choices).size).toBe(3);
      expect(s.choices).toContain(s.word.picture);
    }
    expect(steps.filter(isScored)).toHaveLength(4);
  });

  it("at a check: the sentences, then the group's words to build", () => {
    expect(readSteps(check, { check }).map((s) => s.kind)).toEqual(["sentence", "build"]);
  });

  it("never hands over the tiles already in order", () => {
    for (let seed = 0; seed < 30; seed++) expect(mixedTiles(["ច", "េ", "ក"], seed).join("")).not.toBe("ចេក");
    expect(mixedTiles(["ក"], 3)).toEqual(["ក"]);
  });
});
