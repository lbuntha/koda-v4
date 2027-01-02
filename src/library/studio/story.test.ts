import { describe, expect, it } from "vitest";
import { paginate } from "../bookLayout";
import { withLines, withStory, withoutLines } from "./story";
import { marketDraft } from "./testBook";

const voiced = () => { const d = marketDraft(); return { ...d, sentences: d.sentences.map((s, i) => ({ ...s, audio: String(i).repeat(64) })) }; };
const pagesOf = (d: ReturnType<typeof marketDraft>) => paginate(d).map((p) => p.map((s) => s.id));

describe("changing a story", () => {
  it("keeps the lines that did not change, with their voice, and gives new ones ids of their own", () => {
    const d = voiced();
    const { draft, added, removed } = withStory(d, `${d.sentences[0].text}\nShe meets a friend.\n${d.sentences[3].text}`);
    expect({ added, removed }).toEqual({ added: 1, removed: 2 });
    expect(draft.sentences.map((s) => s.id)).toEqual(["s1", "s5", "s4"]);
    expect(draft.sentences.map((s) => Boolean(s.audio))).toEqual([true, false, true]);
    expect(draft.questions).toBe(d.questions);
  });
  it("keeps a line an author joined out of two", () => {
    const d = marketDraft();
    const joined = { ...d, sentences: [{ ...d.sentences[0], text: "She sits. She eats.", words: ["She", "sits.", "She", "eats."], audio: "a".repeat(64) }] };
    expect(withStory(joined, "She sits. She eats.").draft.sentences).toEqual(joined.sentences);
  });
  it("adds a page without moving the pages around it", () => {
    const d = marketDraft();
    const before = pagesOf(d);
    const next = withLines(d, before[0].at(-1)!, "A cat sleeps.", true);
    expect(pagesOf(next)).toEqual([before[0], ["s5"], ...before.slice(1)]);
  });
  it("adds a line to a page that is already full", () => {
    const d = marketDraft();
    const before = pagesOf(d);
    expect(pagesOf(withLines(d, before[0].at(-1)!, "A cat sleeps.", false))).toEqual([[...before[0], "s5"], ...before.slice(1)]);
  });
  it("starts an empty book", () => {
    expect(pagesOf(withLines({ ...marketDraft(), sentences: [] }, null, "A cat sleeps.", true))).toEqual([["s1"]]);
  });
  it("deletes a page's first line and leaves the page where it starts", () => {
    const d = marketDraft();
    const [one, two] = pagesOf(d);
    expect(pagesOf(withoutLines(d, [two[0]], two[1]))).toEqual([one, two.slice(1)]);
  });
});
