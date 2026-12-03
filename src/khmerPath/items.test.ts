import { describe, expect, it } from "vitest";
import { helpOf, normalizeContent, normalizeDraft, splitTiles } from "./items";

const CLIP = "a".repeat(64);
// The same fixture as server/tests/test_path_items.py: the server and the app must agree.
const OLD = {
  meet: { symbol: "ា", name: "aa", hint: "a long a", word: { km: "កា", en: "", say: "kaa", tiles: ["ក", "ា"], ok: true }, ok: true },
  words: [{ km: "ខែ", en: "moon", say: "", tiles: [], audio: CLIP, ok: false }],
  sentences: [{ km: "ចៅខំ។", en: "", question: "", choices: [], answer: "", ok: true }],
  build: [],
  sounds: ["កា"],
};

describe("one item shape for every language", () => {
  it("reads the first Khmer Path's shape as text and help", () => {
    const d = normalizeDraft(OLD);
    expect(d.symbol).toBe("ា");
    expect(d.meet?.help).toEqual({ en: { hint: "a long a", sayAs: "aa" } });
    expect(d.meet?.word).toMatchObject({ text: "កា", help: { en: { sayAs: "kaa" } }, tiles: ["ក", "ា"] });
    expect(d.words[0]).toMatchObject({ text: "ខែ", help: { en: { meaning: "moon" } }, audio: CLIP, ok: false });
    expect(d.sentences[0]).toMatchObject({ text: "ចៅខំ។", help: {} });
  });

  it("changes nothing the second time, and reads the server's new shape with its old fields beside", () => {
    const once = normalizeDraft(OLD);
    expect(normalizeDraft(once)).toEqual(once);
    const both = { ...once, words: [{ ...once.words[0], km: "ខែ", en: "moon", say: "" }] };
    expect(normalizeContent(both).words[0]).toEqual(normalizeContent(once).words[0]);
  });

  it("gives the help for one language, empty when there is none", () => {
    const w = normalizeContent(OLD).words[0];
    expect(helpOf(w, "en").meaning).toBe("moon");
    expect(helpOf(w, "km")).toEqual({ meaning: "", sayAs: "", hint: "" });
  });

  it("splits a word into tiles by the course's rule", () => {
    expect(splitTiles("ចេក", "khmer")).toEqual(["ច", "េ", "ក"]);
    expect(splitTiles("cat", "letters")).toEqual(["c", "a", "t"]);
    expect(splitTiles("x", "typed")).toEqual([]);
  });
});

describe("splitTiles with a course's letter teams", () => {
  const teams = ["sh", "igh", "ee", "th"];
  it("keeps a team as one tile, the longest first", () => {
    expect(splitTiles("ship", "letters", teams)).toEqual(["sh", "i", "p"]);
    expect(splitTiles("light", "letters", teams)).toEqual(["l", "igh", "t"]);
    expect(splitTiles("sheep", "letters", teams)).toEqual(["sh", "ee", "p"]);
  });
  it("matches a team whatever its case, and keeps the word's own letters", () => {
    expect(splitTiles("Ship", "letters", teams)).toEqual(["Sh", "i", "p"]);
  });
  it("splits letter by letter without teams, and ignores a one-letter team", () => {
    expect(splitTiles("ship", "letters")).toEqual(["s", "h", "i", "p"]);
    expect(splitTiles("cat", "letters", ["a"])).toEqual(["c", "a", "t"]);
  });
  it("leaves the Khmer and typed rules as they were", () => {
    expect(splitTiles("sh", "typed", teams)).toEqual([]);
    expect(splitTiles("កា", "khmer", teams)).toEqual(splitTiles("កា", "khmer"));
  });
});
