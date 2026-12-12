import { describe, expect, it } from "vitest";
import en from "./locales/en.json";
import km from "./locales/km.json";
import { JOURNEY_WORD_KEYS } from "../kit/world3d/journey/JourneyIntro";
import { countingJourney } from "./internal/journeyStops";
import { LANDMARKS } from "../kit/world3d/places/landmarks";

const lookup = (catalog: unknown, key: string): unknown =>
  key.split(".").reduce<unknown>((node, part) => (node && typeof node === "object" ? (node as Record<string, unknown>)[part] : undefined), catalog);

describe("the counting journey", () => {
  it("has every word the shared journey asks for, in English and Khmer", () => {
    for (const catalog of [en, km]) for (const key of JOURNEY_WORD_KEYS) expect(typeof lookup(catalog, key), key).toBe("string");
  });

  it("names and explains all 15 stops in both languages, with a real landmark and no yellow", () => {
    const stops = countingJourney();
    expect(stops).toHaveLength(15);
    for (let i = 1; i <= 15; i++) {
      for (const catalog of [en, km]) {
        expect(typeof lookup(catalog, `stops.${i}`)).toBe("string");
        expect(typeof lookup(catalog, `stopsAbout.${i}`)).toBe("string");
      }
    }
    for (const stop of stops) {
      expect(LANDMARKS).toContain(stop.landmark);
      expect(stop.color).not.toMatch(/^#f(a|b|c|d|e)[c-f]/i);
    }
  });
});
