import { beforeEach, describe, expect, it } from "vitest";
import { SIGN_CARDS, cardFor, discoverCard, discoveredCards, signArt } from "./signCards";
import { SVG_ASSET_IDS } from "../../assets/svg/ids";

beforeEach(() => localStorage.clear());

describe("City sign cards (SC4-02)", () => {
  it("has short cards in both languages, each with its own id", () => {
    expect(SIGN_CARDS.length).toBeGreaterThanOrEqual(20);
    expect(new Set(SIGN_CARDS.map((c) => c.id)).size).toBe(SIGN_CARDS.length);
    for (const card of SIGN_CARDS) {
      expect(card.en.length, card.id).toBeLessThanOrEqual(60);
      expect(card.km, card.id).toMatch(/[\u1780-\u17FF]/);
      // SC12a: numbers are 0–9 in Khmer too, the app's rule.
      expect(card.km, `${card.id}: digits 0-9`).not.toMatch(/[\u17E0-\u17E9]/);
    }
  });

  it("gives every card its own shipped picture, so a sign never shows a blank board", () => {
    const shipped = new Set<string>(SVG_ASSET_IDS);
    for (const card of SIGN_CARDS) expect(shipped.has(signArt(card)), card.id).toBe(true);
  });

  it("shows different cards on different signs, and changes them each day", () => {
    const day = new Date(2026, 11, 21);
    const today = [0, 1, 2, 3].map((sign) => cardFor(sign, day).id);
    expect(new Set(today).size).toBe(4);
    expect(cardFor(0, new Date(2026, 11, 22)).id).not.toBe(today[0]);
    const seen = new Set(Array.from({ length: SIGN_CARDS.length }, (_, d) => cardFor(0, new Date(2026, 0, 1 + d)).id));
    expect(seen.size).toBe(SIGN_CARDS.length);
  });

  it("keeps a private mark per learner, new only the first time", () => {
    expect(discoverCard("a", "sun-star")).toBe(true);
    expect(discoverCard("a", "sun-star")).toBe(false);
    expect(discoverCard("b", "sun-star")).toBe(true);
    expect([...discoveredCards("a")]).toEqual(["sun-star"]);
    expect(discoveredCards("nobody").size).toBe(0);
  });
});
