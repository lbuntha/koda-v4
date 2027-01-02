import { describe, expect, it } from "vitest";
import { seededRandom } from "../objects/gardenPractice";
import { createCompass, dealExplore, WALK, type DealInput } from "./brain";
import type { ExploreMap } from "./types";
import { createWays } from "./ways";

const area = { left: -10, right: 10, back: -10, front: 10 };

describe("ways", () => {
  it("goes straight when nothing is in the way", () => {
    expect(createWays([], area, 0.3).route({ x: -5, z: 0 }, { x: 5, z: 0 })).toEqual([{ x: 5, y: 0, z: 0 }]);
  });
  it("crosses a long wall only at its gap, and never walks into it", () => {
    const wall = [{ x: 0, z: -6, w: 1, d: 8 }, { x: 0, z: 5, w: 1, d: 10 }];
    const ways = createWays(wall, area, 0.3);
    const route = [{ x: -5, y: 0, z: 5 }, ...ways.route({ x: -5, z: 5 }, { x: 5, z: 5 })];
    expect(route.at(-1)).toMatchObject({ x: 5, z: 5 });
    for (let i = 1; i < route.length; i++) for (let t = 0; t <= 1; t += 0.02) {
      const x = route[i - 1].x + (route[i].x - route[i - 1].x) * t;
      const z = route[i - 1].z + (route[i].z - route[i - 1].z) * t;
      if (Math.abs(x) < 0.5) expect(z > -2 && z < 0).toBe(true);
    }
  });
  it("stops beside something it cannot enter, and on its own side of closed water", () => {
    const ways = createWays([{ x: 0, z: 0, w: 2, d: 30 }], area, 0.3);
    expect(ways.route({ x: -5, z: 0 }, { x: 5, z: 0 }).at(-1)!.x).toBeLessThan(-1);
  });
});

const map = {
  area, start: { x: 0, z: 0 }, solids: [], drawing: { paths: [], water: [], waterWidth: 1, bridges: [], blocks: [], colors: { ground: "", path: "", water: "" } }, sounds: [],
  zones: ["a", "b", "c"].map((id, i) => ({ id, x: i * 10, z: 0, r: 4 })),
  spots: Array.from({ length: 12 }, (_, i) => ({ id: `s${i}`, zone: "abc"[i % 3], cover: "bush", x: i * 4, z: 0, edge: { x: 0, y: 0, z: 0 }, way: "behind" as const, fits: { turtle: 0.5, frog: 0.5, bird: 0.5, monkey: 0.5, snail: 0.5, rabbit: 0.5 } })),
} satisfies ExploreMap;
const input = (seed: number, more: Partial<DealInput> = {}): DealInput => ({
  map, spec: { clue: "picture", decoys: 2 }, pace: 0, sets: ["friends"], walk: (s) => s.x, visits: new Map(), recent: new Set(), found: new Set(), random: seededRandom(seed), ...more,
});
const mean = (list: number[]) => list.reduce((a, b) => a + b, 0) / list.length;
const seeds = Array.from({ length: 200 }, (_, i) => i + 1);

describe("who hides where", () => {
  it("one friend to find, and the others each in their own place", () => {
    for (const seed of seeds) {
      const hunt = dealExplore(input(seed));
      expect(hunt.filter((h) => h.wanted)).toHaveLength(1);
      expect(hunt).toHaveLength(3);
      expect(new Set(hunt.map((h) => h.nook)).size).toBe(3);
      expect(new Set(hunt.map((h) => h.thing.kind)).size).toBe(3);
    }
  });
  it("is nearer after misses and further after quick finds", () => {
    const walk = (pace: -1 | 0 | 1) => mean(seeds.map((seed) => dealExplore(input(seed, { pace }))[0]).map((h) => map.spots.find((s) => s.id === h.nook)!.x));
    expect(walk(-1)).toBeLessThan(walk(0));
    expect(walk(0)).toBeLessThan(walk(1));
    expect(walk(-1)).toBeLessThanOrEqual(WALK[-1][1] + 1);
  });
  it("sends the child somewhere new, not where a friend just hid", () => {
    const zones = seeds.map((seed) => dealExplore(input(seed, { visits: new Map([["a", 3], ["b", 3]]) }))[0]).filter((h) => map.spots.find((s) => s.id === h.nook)!.zone === "c");
    expect(zones.length).toBeGreaterThan(150);
    const first = seeds.map((seed) => dealExplore(input(seed, { recent: new Set(["s3"]) }))[0].nook);
    expect(first.filter((id) => id === "s3").length).toBeLessThan(10);
  });
  it("a colour search hides the same animal in other colours", () => {
    for (const seed of seeds) {
      const hunt = dealExplore(input(seed, { spec: { clue: "colour", decoys: 2 } }));
      expect(new Set(hunt.map((h) => h.thing.kind)).size).toBe(1);
      expect(new Set(hunt.map((h) => h.thing.tint)).size).toBe(3);
    }
  });
  it("does not send a friend back to hide while others are left", () => {
    for (const seed of seeds) expect(["turtle", "frog"]).not.toContain(dealExplore(input(seed, { found: new Set(["turtle", "frog"]) }))[0].thing.kind);
  });
});

describe("compass", () => {
  it("helps a child who gets no nearer, a little more each time", () => {
    const compass = createCompass(10);
    const helps: number[] = [];
    for (let i = 0; i < 45; i++) helps.push(compass.step(1, 8));
    expect(helps.filter(Boolean)).toEqual([1, 2, 3, 3]);
  });
  it("stays quiet while the child gets nearer or looks somewhere new", () => {
    const compass = createCompass(10);
    for (let i = 0; i < 40; i++) expect(compass.step(1, 60 - i)).toBe(0);
    for (let i = 0; i < 40; i++) {
      if (i % 8 === 0) compass.looked();
      expect(compass.step(1, 30)).toBe(0);
    }
  });
});
