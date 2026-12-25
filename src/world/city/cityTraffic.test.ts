import { describe, expect, it, vi } from "vitest";
import * as three from "three";
import { createCrowd } from "../../skills/kit/world3d/activities/crowd";
import { roadRoute, validPath } from "../../skills/kit/world3d/activities/roads";
import { cityStreets } from "./cityStreets";
import { cityTraffic, crossingPriority } from "./cityTraffic";
import { cityVehicles } from "./cityVehicles";
import { crossingSignals } from "./crossingSignals";
import { kodaStreet as classic } from "./kodaStreet";
import { cityPlaces, doorFront } from "./places";

vi.mock("../../skills/kit/world3d/avatar/rider", async () => {
  const { Mesh } = await import("three");
  return { createRider: async (_three: unknown, _who: string, _doing: string, signal: AbortSignal) => (signal.aborted ? null : Object.assign(new Mesh(), { name: "rider" })) };
});

describe.each([classic])("street traffic on revision $revision", city => {
  const { roads } = cityStreets(city);
  const traffic = cityTraffic(city, roads);
  const { bus, crossings, loop } = traffic;
  const onRoad = (p: { x: number; z: number }) => city.scenery.town!.avenues.some(a => Math.abs(p.x - a.x) <= a.w / 2 && Math.abs(p.z - a.z) <= a.d / 2);

  it("drives on the painted streets all the way round, never over the grass or the plaza", () => {
    for (const way of [1, -1] as const) for (let s = 0; s < loop.length; s += 1) {
      const p = traffic.position(s, way);
      expect(onRoad(p), `${p.x.toFixed(1)},${p.z.toFixed(1)}`).toBe(true);
    }
  });

  it("closes one bus line with a stop near the places, clear of every crossing", () => {
    expect(bus?.stops.map(s => s.id)).toEqual(city.paths.drive.stops.map(s => s.id));
    expect(bus!.legs.reduce((sum, leg) => sum + leg.metres, 0)).toBeCloseTo(loop.length);
    expect(crossings.length).toBeGreaterThan(8);
    for (const { at, wait } of bus!.stops) {
      expect(onRoad(at)).toBe(true);
      expect(onRoad(wait)).toBe(false);
      expect(Math.hypot(at.x - wait.x, at.z - wait.z)).toBeLessThan(3);
      for (const c of crossings) expect(Math.hypot(c.at.x - at.x, c.at.z - at.z)).toBeGreaterThan(4);
    }
  });

  it("keeps every stop accessible on foot without changing the street graph", () => {
    const points = roads.points.map(p => ({ ...p }));
    const links = roads.links.map(link => [...link]);
    const { bus } = cityTraffic(city, roads);
    for (const place of cityPlaces(city).visitablePlaces()) {
      const door = doorFront(place, place.entrance.stop);
      for (const { wait } of bus!.stops) {
        expect(validPath(wait, roadRoute(roads, wait, door), roads.allows!), place.id).toBe(true);
      }
    }
    expect(roads.points).toEqual(points);
    expect(roads.links).toEqual(links);
    expect(cityTraffic(city, { ...roads, allows: () => false }).bus).toBeNull();
  });

  it("skips a blocked boarding path and disables a line with only one stop", () => {
    const hazards = bus!.stops.map(({ at, wait }) => ({ x: (at.x + wait.x) / 2, z: (at.z + wait.z) / 2, r: 0.2 }));
    expect(cityTraffic(city, { ...roads, hazards: hazards.slice(0, 1) }).bus?.stops).toHaveLength(hazards.length - 1);
    expect(cityTraffic(city, { ...roads, hazards: hazards.slice(1) }).bus).toBeNull();
  });

  it("keeps everyone moving for five minutes with no vehicle inside another", () => {
    const vehicles = cityVehicles({ three, root: new three.Group(), motion: true }, traffic, crossingSignals(traffic), createCrowd());
    const gone = vehicles.all.map(() => 0);
    for (let i = 0; i < 300 * 20; i++) {
      const before = vehicles.all.map(v => v.s);
      vehicles.update(1 / 20);
      vehicles.all.forEach((v, k) => (gone[k] += loop.wrap(v.way * (v.s - before[k]))));
      for (const [k, a] of vehicles.all.entries()) for (const b of vehicles.all.slice(k + 1)) {
        if (a.way !== b.way) continue;
        const apart = Math.min(loop.wrap(a.s - b.s), loop.wrap(b.s - a.s));
        if (apart < a.half + b.half) throw new Error(`${a.id} is inside ${b.id} at ${(i / 20).toFixed(1)} s`);
      }
    }
    /* Everybody has been all the way round. */
    for (const metres of gone) expect(metres).toBeGreaterThan(loop.length);
    expect(new Set(vehicles.all.map(v => v.kind)).size).toBeGreaterThanOrEqual(6);
  });

  it("puts a driver in every vehicle, and none once the City is gone", async () => {
    const seat = () => {
      const root = new three.Group();
      return cityVehicles({ three, root, motion: true }, traffic, crossingSignals(traffic), createCrowd());
    };
    const vehicles = seat(), left = seat();
    left.dispose();
    await vi.waitFor(() => {
      for (const v of vehicles.all) expect(v.mesh.children.some((c) => c.name === "rider"), v.id).toBe(true);
    });
    expect(left.all.some((v) => v.mesh.children.some((c) => c.name === "rider"))).toBe(false);
    vehicles.dispose();
  });
});

it("gives pedestrians priority after moving traffic clears and holds conflicting entries", () => {
  expect(crossingPriority(0, 0, false)).toBe("drive");
  expect(crossingPriority(0, 1, true)).toBe("clear");
  expect(crossingPriority(0, 0, true)).toBe("walk");
  expect(crossingPriority(1, 0, false)).toBe("walk");
  expect(crossingPriority(1, 1, false)).toBe("hold");
});
