import * as three from "three";
import { expect, it } from "vitest";
import type { ActorPose } from "../avatar/actor";
import { createRiding, pushAt } from "./riding";
import { CAP } from "./wearables";

const pose = (over: Partial<ActorPose>) => ({ x: 0, y: 0, z: 0, yaw: 0, speed: 0, ride: 1, bob: 0, roll: 0, delight: 0, ...over }) as ActorPose;
const koda = () => {
  const root = new three.Group(), head = new three.Group(), cap = new three.Group();
  head.name = "Head";
  cap.name = CAP;
  head.add(cap);
  root.add(head);
  return { root, head, cap };
};
const now = { on: true, up: true, turned: 0, still: true };

it("pushes from the front to the back, then brings the foot home lifted", () => {
  expect(pushAt(-0.1)).toBeUndefined();
  expect(pushAt(5)).toBeUndefined();
  expect(pushAt(0.05)!.sweep).toBeLessThan(0);
  expect(pushAt(0.4)!.sweep).toBeGreaterThan(0.9);
  expect(pushAt(0.2)!.lift).toBe(0);
  expect(pushAt(0.6)!.lift).toBeGreaterThan(0.5);
});

it("pushes to get going, glides between pushes, and never pushes standing still", () => {
  const riding = createRiding(three, new three.Group(), koda(), "#0284c7");
  for (let i = 0; i < 120; i++) expect(riding.step(1 / 60, pose({}), now)?.kick).toBeUndefined();
  let pushing = 0;
  for (let i = 0; i < 300; i++) if (riding.step(1 / 60, pose({ speed: 3 }), now)?.kick) pushing++;
  expect(pushing).toBeGreaterThan(60);
  expect(pushing).toBeLessThan(200);
});

it("wears a helmet only while riding, and gives Koda's own hat back", () => {
  const { root, head, cap } = koda();
  const riding = createRiding(three, new three.Group(), { root }, "#0284c7");
  riding.step(1 / 60, pose({ speed: 3 }), now);
  expect(head.getObjectByName("helmet")).toBeDefined();
  expect(cap.visible).toBe(false);
  expect(riding.step(1 / 60, pose({ ride: 0 }), { ...now, on: false, up: false })).toBeUndefined();
  expect(head.getObjectByName("helmet")).toBeUndefined();
  expect(cap.visible).toBe(true);
});
