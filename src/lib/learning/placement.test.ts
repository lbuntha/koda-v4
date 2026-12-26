import { afterEach, expect, it, vi } from "vitest";
import { MAX_PROBES, nextProbe, placedAt, placementFor, recordProbe, savePlacement, startPlacement } from "./placement";

afterEach(() => localStorage.clear());

it("searches the path in at most three short checks", () => {
  let s = startPlacement(13);
  const seen: number[] = [];
  // A child who knows everything up to lesson index 8.
  for (let p = nextProbe(s); p !== null; p = nextProbe(s)) {
    seen.push(p);
    s = recordProbe(s, p, p < 9);
  }
  expect(seen.length).toBeLessThanOrEqual(MAX_PROBES);
  expect(seen[0]).toBe(6);
  expect(placedAt(s)).toBeGreaterThan(6);
  expect(placedAt(s)).toBeLessThanOrEqual(9);
});

it("starts a child who misses the first check at or before it", () => {
  let s = startPlacement(13);
  s = recordProbe(s, nextProbe(s)!, false);
  while (nextProbe(s) !== null) s = recordProbe(s, nextProbe(s)!, false);
  expect(placedAt(s)).toBe(0);
});

it("keeps a start per learner and per skill, and can clear it", () => {
  savePlacement("counting", 7, "mia");
  expect(placementFor("counting", "mia")).toBe(7);
  expect(placementFor("addition", "mia")).toBeNull();
  expect(placementFor("counting", "leo")).toBeNull();
  savePlacement("counting", null, "mia");
  expect(placementFor("counting", "mia")).toBeNull();
});

it("brings along a start saved before placements synced", async () => {
  localStorage.setItem("koda:placement:mia", JSON.stringify({ counting: { level: 7, at: 1 } }));
  vi.resetModules();
  const reopened = await import("./placement");
  expect(reopened.placementFor("counting", "mia")).toBe(7);
  expect(localStorage.getItem("koda:placement:mia")).toBeNull();
});
