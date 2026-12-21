import { expect, it } from "vitest";
import { doorFrame, routePreview } from "./tripCamera";

const actor = { x: 0, z: 0 };
const door = { x: 0, z: -2 };

it("previews the first meaningful leg and skips stationary trips", () => {
  expect(routePreview(actor, [actor])).toBeNull();
  const shot = routePreview(actor, [actor, { x: 8, z: 0 }, door])!;
  expect(shot.target.x).toBeCloseTo(2);
  expect(shot.yaw).toBeCloseTo(-Math.PI / 2);
});

it("keeps a clear doorway centered and turns away from an intervening building", () => {
  expect(doorFrame(actor, door, [], 1).yaw).toBe(0);
  const frame = doorFrame(actor, door, [{ x: 0, z: 4, r: 2 }], 1);
  expect(Math.abs(frame.yaw)).toBeGreaterThan(.32);
  expect(frame.target.z).toBeCloseTo(-2 / 3);
});
