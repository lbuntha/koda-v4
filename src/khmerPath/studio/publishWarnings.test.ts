import { describe, expect, it } from "vitest";
import { emptyDraft } from "../content";
import { publishWarnings } from "./publishWarnings";

const word = (text: string) => ({ text, help: {}, picture: null, tiles: [], ok: true });
const sentence = (text: string) => ({ text, help: {}, question: "", choices: [], answer: "", pictures: [], ok: true });

describe("what the Publish step asks the editor to look at", () => {
  it("flags words that use letters not taught yet, only once letters are known", () => {
    const draft = { ...emptyDraft(), words: [word("sat"), word("ship")] };
    expect(publishWarnings(draft, ["s", "a", "t"])).toEqual([{ kind: "newLetters", text: "ship" }]);
    expect(publishWarnings(draft, [])).toEqual([]);
  });

  it("flags a word with no meaning in the given help language (Khmer's course: a warning, not a block)", () => {
    const draft = { ...emptyDraft(), words: [word("បី"), { ...word("ពីរ"), help: { en: { meaning: "two" } } }] };
    expect(publishWarnings(draft, [], "en")).toEqual([{ kind: "noMeaning", text: "បី" }]);
    expect(publishWarnings(draft, [])).toEqual([]);
  });

  it("flags a long word or sentence for a beginner", () => {
    const draft = { ...emptyDraft(), words: [word("extraordinarily")], sentences: [sentence("A ".repeat(40).trim())] };
    expect(publishWarnings(draft, []).map((w) => w.kind)).toEqual(["longWord", "longSentence"]);
  });
});
