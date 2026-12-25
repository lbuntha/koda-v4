import { expect, it } from "vitest";
import { createDriveLoop } from "./driveLoop";

/* 40 by 20, clockwise on the map: east along the north side first. */
const loop = createDriveLoop([{ x: 0, z: 0 }, { x: 40, z: 0 }, { x: 40, z: 20 }, { x: 0, z: 20 }], 4);

it("goes all the way round without a jump, in both ways", () => {
  expect(loop.length).toBeCloseTo(2 * (32 + 12) + 2 * Math.PI * 4);
  for (const way of [1, -1] as const) {
    let last = loop.at(0, way, 1.2);
    for (let s = 0.25; s <= loop.length; s += 0.25) {
      const now = loop.at(s, way, 1.2);
      expect(Math.hypot(now.x - last.x, now.z - last.z)).toBeLessThan(0.4);
      last = now;
    }
  }
  expect(loop.at(loop.length + 3)).toEqual(loop.at(3));
});

it("keeps right: the two ways never share a lane", () => {
  const east = loop.at(10, 1, 1.2), west = loop.at(10, -1, 1.2);
  expect([east.z, west.z]).toEqual([1.2, -1.2]);
  expect(east.yaw).toBeCloseTo(Math.PI / 2);
  expect(west.yaw).toBeCloseTo(-Math.PI / 2);
});

it("finds where a path crosses and the kerb a stop stands at", () => {
  const [s, ...more] = loop.crossedBy({ x: 20, z: -5 }, { x: 20, z: 5 });
  expect(more).toEqual([]);
  expect(loop.at(s)).toMatchObject({ x: 20, z: 0 });
  expect(loop.crossedBy({ x: 20, z: 2 }, { x: 20, z: 5 })).toEqual([]);
  const stop = loop.at(loop.nearest({ x: 12, z: 23 }));
  expect([stop.x, stop.z]).toEqual([expect.closeTo(12), expect.closeTo(20)]);
});
