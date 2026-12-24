import { describe, expect, it } from "vitest";
import { roadRoute, validPath } from "../../skills/kit/world3d/activities/roads";
import { kodaStreet as classic } from "./kodaStreet";
import { cityStreets } from "./cityStreets";
import { createCityRegistry } from "./cityRegistry";
import { cityPlaces, doorFront } from "./places";
import type { CityLayout } from "./cityLayout";

const R = classic.terrain.river.x;
const bridge = classic.terrain.bridges[0];
const alternate: CityLayout = {
  ...classic,
  id: "bend",
  terrain: {
    ...classic.terrain,
    river: { ...classic.terrain.river, bends: [{ z: -12, offset: 4 }, { z: 0, offset: 0 }] },
    bridges: [{ ...bridge, id: "north", z: -18 }, ...classic.terrain.bridges],
  },
  buildings: classic.buildings.map(b => b.activity === "ai" ? {
    ...b, entrance: { ...b.entrance, facing: -Math.PI / 2 },
  } : b),
};

describe("City maps", () => {
  it.each([classic, alternate])("connects both ways between Home and every waiting area in $id", layout => {
    const { roads } = cityStreets(layout);
    const { placeById, CITY_PLACES } = cityPlaces(layout);
    const home = doorFront(placeById("home"), 1.3);
    for (const building of CITY_PLACES) {
      const front = doorFront(building, building.entrance.stop);
      for (const [start, end] of [[home, front], [front, home]]) {
        expect(validPath(start, roadRoute(roads, start, end), roads.allows!), building.id).toBe(true);
      }
    }
  });

  it("registers a bend, follows the nearer crossing and reroutes after closure", () => {
    const resolve = createCityRegistry(classic, alternate);
    const map = resolve("bend");
    const { roads, surface } = cityStreets(map);
    expect(surface.allows({ x: R, z: -25 }, { x: R, z: 3 })).toBe(false);
    const start = { x: R - 3.1, z: -18 }, end = { x: R + 11.1, z: -18 };
    const north = roadRoute(roads, start, end);
    expect(north.every(p => p.z === -18)).toBe(true);
    expect(validPath(start, north, roads.allows!)).toBe(true);
    const south = roadRoute(roads, { x: R - 7.1, z: 6 }, { x: R + 7.1, z: 6 });
    expect(south.length).toBeGreaterThan(0);
    expect(south.every(p => p.z === 6)).toBe(true);
    const closed = cityStreets({ ...map, terrain: { ...map.terrain, bridges: classic.terrain.bridges } });
    const detour = roadRoute(closed.roads, start, end);
    expect(validPath(start, detour, closed.roads.allows!)).toBe(true);
    expect(detour.some(p => p.z === 6)).toBe(true);
  });
});
