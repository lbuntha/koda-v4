import { describe, expect, it } from "vitest";
import { PASTIMES, pastimeMoves, pickPastime, type Pastime, type PastimeTarget } from "./pastime";

describe("Koda's own time", () => {
  const all = () => true;

  it("never does the same pastime twice in a row", () => {
    let last: string | null = null;
    for (let i = 0; i < 200; i++) {
      const p: Pastime = pickPastime(all, last)!;
      expect(p.id).not.toBe(last);
      last = p.id;
    }
  });

  it("only goes to things the place has", () => {
    const has = (t: PastimeTarget) => t === "window";
    const seen = new Set(Array.from({ length: 200 }, () => pickPastime(has, null)!.to));
    expect([...seen].sort()).toEqual(["here", "window"]);
  });

  it("uses every pastime over time", () => {
    const seen = new Set(Array.from({ length: 2000 }, () => pickPastime(all, null)!.id));
    expect(seen.size).toBe(PASTIMES.length);
  });

  it("walks somewhere more often than it stays put", () => {
    const picks = Array.from({ length: 4000 }, () => pickPastime(all, null)!);
    const walks = picks.filter((p) => p.to !== "here").length;
    expect(walks / picks.length).toBeGreaterThan(0.7);
  });

  it("has nothing to do with nothing to choose", () => {
    expect(pickPastime(all, "only", Math.random, [{ id: "only", to: "here", moves: ["nod"] }])).toBeNull();
  });
});

it("swaps quiet stretches for yawns from 6pm and keeps the walk to bed", () => {
  const bed = PASTIMES.find(p => p.id === "bed")!;
  expect(pastimeMoves(bed, 17)).toEqual(["look", "stretch"]);
  expect(pastimeMoves(bed, 18)).toEqual(["look", "yawn"]);
  expect(pastimeMoves(bed, 0)).toEqual(["look", "stretch"]);
  expect(pastimeMoves(PASTIMES.find(p => p.id === "stretch")!, 22)).toEqual(["yawn"]);
});
