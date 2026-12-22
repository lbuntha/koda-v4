import { afterEach, describe, expect, it, vi } from "vitest";

const request = vi.fn();
vi.mock("../../lib/sync", async (original) => ({
  ...(await original<typeof import("../../lib/sync")>()),
  accessToken: async () => "token",
  request: (...args: unknown[]) => request(...args),
}));

import { cityCards, pickCard, refreshCityCards, resetCityCards, SHIPPED_CARDS } from "./cityCardsStore";
import type { CityCard } from "./studio/cityCards";

const card = (id: string, extra: Partial<CityCard> = {}): CityCard => ({
  id, kind: "fact", place: "library", topics: [], ages: [6, 8], text: { en: id }, choices: [], answer: null, after: {}, picture: "", ...extra,
});
const day = new Date(2027, 0, 10);

afterEach(() => {
  request.mockReset();
  localStorage.clear();
  resetCityCards();
});

describe("City cards on the phone (SC12a)", () => {
  it("picks only the place's cards for the child's age, unseen first", () => {
    const cards = [card("a"), card("b"), card("teen", { ages: [15, 18] }), card("shop", { place: "shop" })];
    expect(pickCard(cards, { place: "school", age: 7, seen: new Set(), day })).toBeNull();
    const seen = new Set(["a"]);
    expect(pickCard(cards, { place: "library", age: 7, seen, day })?.id).toBe("b");
    // Everything seen: they come round again, still never the teen card for a 7-year-old.
    const again = pickCard(cards, { place: "library", age: 7, seen: new Set(["a", "b"]), day });
    expect(["a", "b"]).toContain(again?.id);
  });

  it("puts the child's interests first on most days", () => {
    const cards = [card("plain"), card("cats", { topics: ["animals"] })];
    const days = Array.from({ length: 8 }, (_, i) => new Date(2027, 0, 10 + i));
    const picks = days.map((d) => pickCard(cards, { place: "library", age: 7, interests: ["animals"], seen: new Set(), day: d })?.id);
    expect(picks.filter((id) => id === "cats").length).toBeGreaterThanOrEqual(6);
    expect(picks).toContain("plain");
  });

  it("shows the shipped sign facts until the server answers, then keeps its copy offline", async () => {
    expect(cityCards()).toBe(SHIPPED_CARDS);
    expect(SHIPPED_CARDS).toHaveLength(20);
    expect(SHIPPED_CARDS.find((c) => c.id === "spider-legs")?.text.km).toBe("សត្វពីងពាងមានជើង 8។");
    request.mockResolvedValue({ cards: [card("a"), { id: "broken" }] });
    await refreshCityCards(true);
    expect(cityCards().map((c) => c.id)).toEqual(["a"]);
    resetCityCards();
    request.mockRejectedValue(new Error("offline"));
    await refreshCityCards(true);
    expect(cityCards().map((c) => c.id)).toEqual(["a"]);
  });
});
