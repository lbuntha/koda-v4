import { describe, expect, it } from "vitest";
import { roadRoute, validPath } from "../../skills/kit/world3d/activities/roads";
import { cityStreets } from "./cityStreets";
import { cityTraffic, crossingPriority } from "./cityTraffic";
import { classic } from "./classic";
import { classicV2 } from "./classicV2";
import { cityPlaces, doorFront } from "./places";

describe.each([classic, classicV2])("plaza traffic on revision $revision", city => {
  const { roads } = cityStreets(city);
  const { ring, plaza } = city.paths;
  const { bus, crossings } = cityTraffic(city, roads);

  it("closes one clockwise loop with separate kerbside waiting points", () => {
    expect(bus?.stops.map(s => s.id)).toEqual(["east", "south", "west", "north"]);
    expect(bus!.legs.map(l => l.to)).toEqual(["south", "west", "north", "east"]);
    expect(bus!.legs.reduce((sum, leg) => sum + leg.metres, 0)).toBeCloseTo(2 * Math.PI * ring.r);
    expect(crossings.length).toBeGreaterThan(0);
    for (const { at, wait } of bus!.stops) {
      expect(Math.hypot(at.x - plaza.x, at.z - plaza.z)).toBeCloseTo(ring.r);
      expect(Math.hypot(wait.x - plaza.x, wait.z - plaza.z)).toBeGreaterThan(ring.r + ring.w);
      for (const c of crossings) expect(Math.hypot(c.at.x - at.x, c.at.z - at.z)).toBeGreaterThanOrEqual(1.6);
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
    const hazards = bus!.stops.map(({ at, wait }) => ({
      x: (at.x + wait.x) / 2, z: (at.z + wait.z) / 2, r: 0.2,
    }));
    const detour = cityTraffic(city, { ...roads, hazards: hazards.slice(0, 1) });
    expect(detour.bus?.legs.at(-1)).toMatchObject({ from: "north", to: "south" });
    expect(cityTraffic(city, { ...roads, hazards: hazards.slice(0, 3) }).bus).toBeNull();
  });
});

it("finds both crossings on a through path and counts shared endpoints once", () => {
  const r = classic.paths.ring.r;
  const points = [-12, 12, r, 0].map(x => ({ x, z: 0 }));
  const { crossings } = cityTraffic(classic, { points, links: [[0, 1], [2, 3], [1, 2]] });
  expect(crossings.map(c => c.at.x)).toEqual([r, -r]);
});

it("gives pedestrians priority after moving traffic clears and holds conflicting entries", () => {
  expect(crossingPriority(0, 0, false)).toBe("drive");
  expect(crossingPriority(0, 1, true)).toBe("clear");
  expect(crossingPriority(0, 0, true)).toBe("walk");
  expect(crossingPriority(1, 0, false)).toBe("walk");
  expect(crossingPriority(1, 1, false)).toBe("hold");
});
