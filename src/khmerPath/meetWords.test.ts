import { describe, expect, it } from "vitest";
import { normalizeContent } from "./items";
import { PATH_LETTERS } from "./letters";
import { meetWordFor, withPublished } from "./path";

const word = (text: string, picture: string | null = null) => ({ text, help: { en: { meaning: text + "-en" } }, picture, tiles: [] });

describe("a meeting with more than one key word", () => {
  const ka = PATH_LETTERS[0];
  const content = normalizeContent({ symbol: ka.letter, meet: { help: {}, word: word("main", "frog"), more: [word("two"), word("three", "cat")] }, words: [], sentences: [], build: [] });
  const [letter] = withPublished([ka], () => content);

  it("keeps the main word as the letter's word, and every key word in order", () => {
    expect(letter.word?.km).toBe("main");
    expect(letter.meetWords?.map((w) => w.km)).toEqual(["main", "two", "three"]);
    expect(letter.meetWords?.[1].picture).toBeNull();
  });

  it("shows each child one of them, the same one every time", () => {
    const picks = new Set<string>();
    for (let i = 0; i < 40; i++) {
      const learner = `learner-${i}`;
      const first = meetWordFor(letter, learner)?.km;
      expect(meetWordFor(letter, learner)?.km).toBe(first);
      picks.add(first!);
    }
    expect(picks).toEqual(new Set(["main", "two", "three"]));
  });

  it("a meeting with one word shows that word to everyone", () => {
    const one = withPublished([ka], () => normalizeContent({ symbol: ka.letter, meet: { help: {}, word: word("only") }, words: [], sentences: [], build: [] }))[0];
    expect(one.meetWords).toBeUndefined();
    expect(meetWordFor(one, "anyone")?.km).toBe("only");
  });
});
