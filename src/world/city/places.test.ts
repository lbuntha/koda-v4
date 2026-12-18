import { describe, expect, it } from "vitest";
import en from "../../lib/i18n/locales/en.json";
import km from "../../lib/i18n/locales/km.json";
import { CITY, CITY_PLACES, PLAZA, doorFront, facingOf, placeById, visitablePlaces } from "./places";

const has = (tree: unknown, key: string) => key.split(".").reduce<unknown>((at, part) => (at as Record<string, unknown> | undefined)?.[part], tree) !== undefined;

describe("Koda City places", () => {
  it("has each place once, named in English and Khmer", () => {
    expect(has(en, CITY.nameKey) && has(km, CITY.nameKey)).toBe(true);
    const ids = CITY_PLACES.map((p) => p.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const p of CITY_PLACES) {
      expect(has(en, p.label), p.label).toBe(true);
      expect(has(km, p.label), p.label).toBe(true);
    }
  });

  it("connects the city to what children already do, and keeps AI & Robotics optional", () => {
    expect(placeById("home").opens).toEqual({ kind: "home" });
    expect(placeById("shop").opens).toEqual({ kind: "shop" });
    expect(placeById("school").opens).toEqual({ kind: "learn" });
    expect(placeById("library").opens).toEqual({ kind: "books" });
    expect(placeById("community").opens).toEqual({ kind: "friends" });
    expect(placeById("ai").optional).toBe(true);
    expect(placeById("ai").opens.kind).toBe("soon");
  });

  it("keeps each approach in front of its façade and clear of the fountain", () => {
    for (const p of CITY_PLACES) {
      const front = doorFront(p);
      expect(Math.hypot(front.x - p.at.x, front.z - p.at.z)).toBeCloseTo(p.size.d / 2 + 0.6);
      expect(Math.hypot(front.x, front.z)).toBeGreaterThan(PLAZA.r);
      expect(Number.isFinite(facingOf(p))).toBe(true);
    }
  });

  it("lets neighbours visit open places but never Koda's own home", () => {
    const ids = visitablePlaces().map((p) => p.id);
    expect(ids).not.toContain("home");
    expect(ids).toContain("school");
    expect(visitablePlaces().every((p) => p.opens.kind !== "soon")).toBe(true);
  });

  it("keeps buildings apart", () => {
    for (const a of CITY_PLACES)
      for (const b of CITY_PLACES) {
        if (a === b) continue;
        const gap = Math.hypot(a.at.x - b.at.x, a.at.z - b.at.z);
        expect(gap, `${a.id}–${b.id}`).toBeGreaterThan((Math.max(a.size.w, a.size.d) + Math.max(b.size.w, b.size.d)) / 2);
      }
  });
});
