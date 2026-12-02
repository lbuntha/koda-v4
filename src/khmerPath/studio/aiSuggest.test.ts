import { afterEach, describe, expect, it, vi } from "vitest";
import { suggest, usesOnly } from "./aiSuggest";

vi.mock("../../lib/tutorApi", () => ({ tutorHeaders: async () => ({ "Content-Type": "application/json" }) }));

describe("words that use only the letters taught", () => {
  it("checks every letter, in any script; marks and spaces are free", () => {
    expect(usesOnly("sat", ["s", "a", "t"])).toBe(true);
    expect(usesOnly("Sat!", ["s", "a", "t"])).toBe(true);
    expect(usesOnly("sun", ["s", "a", "t"])).toBe(false);
    expect(usesOnly("ship", ["s", "h", "sh", "i", "p"])).toBe(true);
    expect(usesOnly("កា", ["ក", "ា"])).toBe(true);
    expect(usesOnly("ខា", ["ក", "ា"])).toBe(false);
    expect(usesOnly("ការ", ["ក"])).toBe(false);
  });
});

describe("AI suggestions", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("keeps only words with taught letters that the stop does not have, each to be checked", async () => {
    const fetch = vi.fn(async () =>
      new Response(JSON.stringify({ items: [{ text: "sat", help: { km: { meaning: "អង្គុយ" } } }, { text: "sun", help: {} }, { text: "tap", help: {} }] }), { status: 200 }),
    );
    vi.stubGlobal("fetch", fetch);
    const got = await suggest("words", { language: "en", help: ["km"], taught: ["s", "a", "t", "p"], have: ["tap"], count: 6 });
    expect(got).toEqual([{ text: "sat", help: { km: { meaning: "អង្គុយ" } }, picture: null, tiles: [], ok: false }]);
    const body = JSON.parse((fetch.mock.calls[0] as unknown as [string, RequestInit])[1].body as string);
    expect(body).toMatchObject({ kind: "words", language: "en", taught: ["s", "a", "t", "p"] });
  });

  it("says why when nothing usable comes back", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => new Response(JSON.stringify({ error: { message: "AI library drafts are switched off." } }), { status: 503 })));
    await expect(suggest("words", { language: "en", help: [], taught: ["s"], have: [], count: 4 })).rejects.toThrow("switched off");
  });
});
