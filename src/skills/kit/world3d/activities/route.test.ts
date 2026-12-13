import { describe, expect, it } from "vitest";
import { planRoute, reachable, type Obstacle } from "./route";

const clear = (a: { x: number; z: number }, b: { x: number; z: number }, o: Obstacle) => {
  const dx = b.x - a.x;
  const dz = b.z - a.z;
  const t = Math.max(0, Math.min(1, ((o.x - a.x) * dx + (o.z - a.z) * dz) / (dx * dx + dz * dz || 1)));
  return Math.hypot(a.x + dx * t - o.x, a.z + dz * t - o.z) >= o.r - 1e-6;
};

describe("planRoute", () => {
  it("goes straight when nothing is in the way", () => {
    expect(planRoute({ x: 0, z: 0 }, { x: 2, z: 0 }, [{ x: 1, z: 3, r: 0.5 }])).toEqual([{ x: 2, y: 0, z: 0 }]);
  });

  it("steps round a thing in the way, and every leg stays clear of it", () => {
    const fountain: Obstacle = { x: 0, z: 0, r: 0.7 };
    const route = planRoute({ x: 0, z: 2 }, { x: 0.2, z: -2 }, [fountain]);
    expect(route.length).toBeGreaterThan(1);
    expect(route.at(-1)).toEqual({ x: 0.2, y: 0, z: -2 });
    let from = { x: 0, z: 2 };
    for (const p of route) {
      expect(clear(from, p, fountain)).toBe(true);
      from = p;
    }
  });

  it("finds a way between two things", () => {
    const things: Obstacle[] = [{ x: -0.9, z: 0, r: 0.6 }, { x: 1.4, z: -0.2, r: 0.6 }];
    const route = planRoute({ x: -0.5, z: 2 }, { x: -0.4, z: -2 }, things);
    let from = { x: -0.5, z: 2 };
    for (const p of route) {
      for (const o of things) expect(clear(from, p, o)).toBe(true);
      from = p;
    }
  });

  it("still arrives when the goal itself is inside a thing's ring (a door, a portal mouth)", () => {
    const route = planRoute({ x: 0, z: 2 }, { x: 0, z: 0.2 }, [{ x: 0, z: 0, r: 0.5 }]);
    expect(route).toEqual([{ x: 0, y: 0, z: 0.2 }]);
  });
});

describe("reachable", () => {
  const desk = { x: 2, z: 0, r: 0.7 };
  it("keeps a free tap as it is", () => {
    expect(reachable({ x: 0, z: 1 }, { x: -1, z: 0 }, [desk])).toEqual({ at: { x: 0, z: 1 }, hit: undefined });
  });
  it("turns a tap on something into the spot beside it, and says what it was", () => {
    const { at, hit } = reachable({ x: 1.8, z: 0 }, { x: -1, z: 0 }, [desk]);
    expect(hit).toBe(desk);
    expect(Math.hypot(at.x - desk.x, at.z - desk.z)).toBeGreaterThan(desk.r);
    expect(at.x).toBeLessThan(desk.x); // on the side the tap was
  });
  it("a tap dead centre goes to Koda's side", () => {
    const { at } = reachable({ x: 2, z: 0 }, { x: 2, z: -3 }, [desk]);
    expect(at.z).toBeLessThan(-desk.r + 0.01);
  });
  it("stays inside the room", () => {
    const { at } = reachable({ x: 9, z: -9 }, { x: 0, z: 0 }, [], { left: -2, right: 2, back: -1, front: 3 });
    expect(at).toEqual({ x: 2, z: -1 });
  });
});
