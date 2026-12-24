import { describe, expect, it } from "vitest";
import { createRoads, roadRoute, validPath } from "../../skills/kit/world3d/activities/roads";
import { createActor } from "../../skills/kit/world3d/avatar/actor";
import { createCrowd } from "../../skills/kit/world3d/activities/crowd";
import { kodaStreet as classic } from "./kodaStreet";
import { citySurface } from "./citySurface";
import { riverRoads } from "./riverRoads";

function network(z: number | null) {
  const terrain = { ...classic.terrain, bridges: z === null ? [] : [{ ...classic.terrain.bridges[0], z }] };
  const city = { ...classic, terrain };
  const surface = citySurface(city);
  const roads = createRoads();
  roads.point({ x: 10, z: 0 });
  riverRoads(roads, city, surface);
  roads.allows = surface.allows;
  return { surface, roads };
}

/** The middle of the river: everything here is measured from it. */
const R = classic.terrain.river.x;

describe("river travel", () => {
  const a = { x: R - 8, z: 13 }, b = { x: R + 8, z: -11 };
  it.each([6, -19])("uses only the bridge at z=%i in both directions", z => {
    const { surface, roads } = network(z);
    for (const [start, end] of [[a, b], [b, a]]) {
      const route = roadRoute(roads, start, end);
      expect(validPath(start, route, surface.allows)).toBe(true);
      expect(route.some(p => p.z === z && surface.height(p) > 0.5)).toBe(true);
      expect(route.at(-1)).toMatchObject(end);
    }
    const turn = roadRoute(roads, { x: R + 1, z }, a);
    expect(turn[0].x).toBeLessThan(R + 1);
    expect(surface.allows(a, b)).toBe(false);
    expect(surface.recover({ x: R + 1, z: 3 }, a).x).toBe(surface.west);
    expect(surface.recover({ x: R - 2, z: 3 }, b).x).toBe(surface.east);
  });

  it("rejects missing crossings, bad ramps and unsafe detours", () => {
    const { roads, surface } = network(null);
    expect(roadRoute(roads, a, b)).toEqual([]);
    expect(surface.recover(b, a).x).toBe(surface.west);
    expect(surface.step(a, b).x).toBe(surface.west);
    const bridge = classic.terrain.bridges[0];
    expect(() => citySurface({ ...classic, terrain: { ...classic.terrain, bridges: [{ ...bridge, rampLength: 0 }] } })).toThrow(/bridge/);
    const open = network(6);
    open.roads.hazards = [{ x: R, z: 6, r: 2.5 }];
    expect(roadRoute(open.roads, a, b)).toEqual([]);
  });

  it("keeps opposing walkers at both speeds on the ramp and deck under crowd steering", () => {
    const { surface } = network(6);
    const crowd = createCrowd(surface.lookAhead);
    const walkers = [R - 8, R + 8].map(x => {
      const actor = createActor({ x, z: 6, y: 0 }, 0, x < R ? "planted" : "standard", { surface: surface.step });
      crowd.add({ id: String(x), radius: 0.4, at: actor.pose });
      actor.steer(crowd.steerFor(String(x)));
      actor.setRunning(true);
      void actor.walkTo({ x: 2 * R - x, y: 0, z: 6 });
      return actor;
    });
    let minDistance = Infinity;
    for (let i = 0; i < 720; i++) {
      const [p, q] = walkers.map(actor => actor.step(1 / 60));
      minDistance = Math.min(minDistance, Math.hypot(p.x - q.x, p.z - q.z));
      for (const pose of [p, q]) {
        expect(surface.allows(pose, pose)).toBe(true);
        expect(pose.y).toBeCloseTo(surface.height(pose));
      }
    }
    expect(minDistance).toBeGreaterThan(0.75);
    expect(walkers.map(actor => actor.pose().x)).toEqual([R + 8, R - 8]);
  });
});
