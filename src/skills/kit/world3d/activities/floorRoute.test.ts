import { expect, it } from "vitest";
import { floorRoute } from "./floorRoute";
import { pushOut } from "../avatar/solids";

const floor = {
  area: { left: -2, right: 2, back: -2, front: 2 },
  radius: 0.31,
  solids: [{ x: 0, z: 0, w: 1.2, d: 0.6, yaw: Math.PI / 4 }, { x: 0.65, z: 0.33, r: 0.22 }],
};
const start = { x: -1.5, y: 0, z: 0 };
const end = { x: 1.5, y: 0, z: 0 };

it("takes a clear detour around a rotated table and stool and straightens after they move", () => {
  const route = floorRoute(start, end, floor);
  expect(route.length).toBeGreaterThan(1);
  expect(route.at(-1)).toEqual(end);
  let from = start;
  for (const to of route) {
    for (let i = 0; i <= 100; i++) {
      const at = { x: from.x + (to.x - from.x) * i / 100, z: from.z + (to.z - from.z) * i / 100 };
      expect(pushOut(at, floor.radius, floor.solids, floor.area).hit).toBe(false);
    }
    from = to;
  }
  expect(floorRoute(start, end, { ...floor, solids: [] })).toEqual([end]);
});

it("stays on the reachable side when furniture blocks the entire floor", () => {
  const route = floorRoute(start, end, { ...floor, solids: [{ x: 0, z: 0, w: 0.5, d: 4 }] });
  expect(route.every(p => p.x <= -0.56)).toBe(true);
  expect(route.at(-1)!.x).toBeGreaterThan(-0.7);
});
