import { describe, expect, it } from "vitest";
import { roadRoute, validPath } from "../../skills/kit/world3d/activities/roads";
import { kodaStreet as classic } from "./kodaStreet";
import { cityStreets } from "./cityStreets";
import type { CityLayout } from "./cityLayout";
import { doorFront, CITY_PLACES, placeById } from "./places";

const a = { x: -20, z: -10 }, b = { x: -10, z: -10 };
const c = { x: -10, z: 10 }, d = { x: -20, z: 10 };
const grid: CityLayout = {
  ...classic,
  id: "grid",
  paths: {
    ...classic.paths,
    streets: { kind: "network", lines: [
      { kind: "sidewalk", points: [a, b, c] },
      { kind: "crossing", points: [c, d, a] },
    ] },
  },
  scenery: { ...classic.scenery, town: undefined },
  buildings: classic.buildings.filter(p => ["home", "shop"].includes(p.activity)).map(p => ({
    ...p,
    at: p.activity === "home" ? { x: -20, z: -16 } : { x: -10, z: 16 },
    entrance: { ...p.entrance, facing: p.activity === "home" ? 0 : Math.PI },
  })),
};

describe("city street networks", () => {
  it("connects every Classic door to Home and rejects shortcuts through solid buildings", () => {
    const { roads } = cityStreets(classic);
    const home = doorFront(placeById("home"), 1.3);
    for (const place of CITY_PLACES) {
      const front = doorFront(place, place.entrance.stop);
      expect(validPath(home, roadRoute(roads, home, front), roads.allows!), place.id).toBe(true);
    }
    expect(roads.allows!({ x: -8, z: 22 }, { x: 8, z: 22 })).toBe(false);
  });

  it("turns at a shared junction, reroutes around a closed link and accepts a redirect", () => {
    const { roads } = cityStreets(grid);
    expect(roadRoute(roads, a, c)).toEqual([b, c]);
    roads.links = roads.links.filter(([i, j]) => i !== 0 || j !== 1);
    expect(roadRoute(roads, a, c)).toEqual([d, c]);
    expect(roadRoute(roads, d, b)).toEqual([c, b]);
    roads.links = roads.links.filter(([i, j]) => i !== 3 && j !== 3);
    expect(roadRoute(roads, a, c)).toEqual([]);
  });

  it("rejects streets crossing water or a building", () => {
    for (const points of [[a, { x: classic.terrain.river.x + 8, z: -10 }], [a, { x: -20, z: -21 }]]) {
      const paths = { ...grid.paths, streets: { kind: "network" as const, lines: [{ kind: "sidewalk" as const, points }] } };
      expect(() => cityStreets({ ...grid, paths })).toThrow(/Unsafe street/);
    }
  });
});
