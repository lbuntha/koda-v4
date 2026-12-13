import { describe, expect, it } from "vitest";
import { createRoads, roadRoute } from "./roads";

/** A square ring of roads with a long way round on one side. */
function square() {
  const r = createRoads();
  const a = r.point({ x: 0, z: 0 });
  const b = r.point({ x: 10, z: 0 });
  const c = r.point({ x: 10, z: 10 });
  const d = r.point({ x: 0, z: 10 });
  r.line(a, b, c, d);
  return r;
}

describe("roads", () => {
  it("follows the roads, not a straight line across the grass", () => {
    const way = roadRoute(square(), { x: 0, z: 0 }, { x: 0, z: 10 });
    expect(way.map((p) => [p.x, p.z])).toEqual([[10, 0], [10, 10], [0, 10]]);
  });

  it("takes the shortest way when there are two", () => {
    const r = square();
    r.link(3, 0);
    expect(roadRoute(r, { x: 0, z: 0 }, { x: 0, z: 10 }).map((p) => [p.x, p.z])).toEqual([[0, 10]]);
  });

  it("walks on and off the roads at the nearest points", () => {
    const way = roadRoute(square(), { x: -1, z: -1 }, { x: 10.5, z: 11 });
    expect(way[0]).toEqual({ x: 0, z: 0 });
    expect(way[way.length - 1]).toEqual({ x: 10.5, z: 11 });
    expect(way).toContainEqual({ x: 10, z: 10 });
  });

  it("goes straight for a few steps, and copes with no roads", () => {
    expect(roadRoute(square(), { x: 4, z: 0 }, { x: 5, z: 0 })).toEqual([{ x: 5, z: 0 }]);
    expect(roadRoute(createRoads(), { x: 0, z: 0 }, { x: 5, z: 5 })).toEqual([{ x: 5, z: 5 }]);
  });
});
