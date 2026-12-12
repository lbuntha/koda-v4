import { describe, expect, it } from "vitest";
import { journeyPhases, mapStops } from "./journey";

const base = { practice: false, motion: true, flat: false, trailOn: true, seenBefore: false };

describe("journeyPhases", () => {
  it("runs the whole way in on a first visit", () => {
    expect(journeyPhases(base)).toEqual(["map", "trail", "gate", "intro", "play"]);
  });
  it("practice goes straight to play", () => {
    expect(journeyPhases({ ...base, practice: true })).toEqual(["play"]);
  });
  it("no trail with reduced motion or on the flat pond, but the gate puzzle stays", () => {
    expect(journeyPhases({ ...base, motion: false })).toEqual(["gate", "intro", "play"]);
    expect(journeyPhases({ ...base, flat: true })).toEqual(["gate", "intro", "play"]);
  });
  it("the parent switch turns trail and gate off", () => {
    expect(journeyPhases({ ...base, trailOn: false })).toEqual(["intro", "play"]);
  });
  it("a lesson seen before keeps every step but can skip them", () => {
    expect(journeyPhases({ ...base, seenBefore: true })).toEqual(["map", "trail", "gate", "intro", "play"]);
  });
});

describe("mapStops", () => {
  it("lays stops along a winding path, each further than the last, none overlapping", () => {
    const stops = mapStops(15);
    expect(stops).toHaveLength(15);
    for (let i = 1; i < 15; i++) {
      expect(stops[i].z).toBeLessThan(stops[i - 1].z);
      expect(Math.hypot(stops[i].x - stops[i - 1].x, stops[i].z - stops[i - 1].z)).toBeGreaterThan(1.5);
    }
  });
});
