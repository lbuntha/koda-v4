import { describe, expect, it } from "vitest";
import en from "../../lib/i18n/locales/en.json";
import km from "../../lib/i18n/locales/km.json";
import { HOME_SPOTS, spotById } from "./spots";

const lookup = (catalog: unknown, key: string) =>
  key.split(".").reduce<unknown>((node, part) => (node && typeof node === "object" ? (node as Record<string, unknown>)[part] : undefined), catalog);

describe("Koda's Home spots", () => {
  it("has seven spots with unique ids, found by id", () => {
    const ids = HOME_SPOTS.map((s) => s.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(ids.sort()).toEqual(["bed", "box", "characters", "focus", "play", "shelf", "wardrobe"]);
    for (const spot of HOME_SPOTS) expect(spotById(spot.id)).toBe(spot);
  });

  it("names every spot and its panel in English and Khmer", () => {
    for (const spot of HOME_SPOTS) {
      for (const key of [spot.label, ...(spot.title ? [spot.title] : [])]) {
        expect(typeof lookup(en, key), key).toBe("string");
        expect(typeof lookup(km, key), key).toBe("string");
      }
    }
  });

  it("opens nothing at the shelf: what a child owns is in Dress up and the Shop's My things", () => {
    expect(HOME_SPOTS.filter((s) => !s.title).map((s) => s.id)).toEqual(["shelf"]);
  });

  it("gives Koda room to stand at each spot, on the floor, in front of the camera", () => {
    for (const a of HOME_SPOTS) {
      expect(Math.abs(a.stand.x)).toBeLessThanOrEqual(2.4);
      expect(a.stand.z).toBeGreaterThanOrEqual(0);
      expect(a.stand.z).toBeLessThanOrEqual(4); // the floor ends at 4.6; the camera stands at 6.4
      for (const b of HOME_SPOTS) {
        if (a === b) continue;
        expect(Math.hypot(a.stand.x - b.stand.x, a.stand.z - b.stand.z)).toBeGreaterThanOrEqual(0.6);
      }
    }
  });
});
