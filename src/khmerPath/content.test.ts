import { describe, expect, it } from "vitest";
import { checkedCount, emptyDraft, parseTiles, tilesText } from "./content";

describe("Khmer Path content", () => {
  it("reads tiles typed with dots, spaces or commas", () => {
    expect(parseTiles("ច · េ · ក")).toEqual(["ច", "េ", "ក"]);
    expect(parseTiles("ក,ោះ")).toEqual(["ក", "ោះ"]);
    expect(tilesText(["ក", "ោះ"])).toBe("ក · ោះ");
  });

  it("counts the sounds as one item, and every word and sentence", () => {
    const d = { ...emptyDraft(), sounds: ["កា"], soundsOk: true, words: [{ km: "កោះ", say: "", en: "", tiles: [], ok: false }] };
    expect(checkedCount(d)).toEqual({ ok: 1, total: 2 });
    expect(checkedCount(emptyDraft())).toEqual({ ok: 0, total: 0 });
  });
});
