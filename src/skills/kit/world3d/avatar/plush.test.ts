import { Group, Vector3 } from "three";
import { expect, it } from "vitest";
import { petFollower, petModel } from "./plush";

it("lets a pet trail a step, catch up, and stay on Koda's floor", () => {
  const avatar = new Group();
  const pet = petModel("#e79b5f");
  avatar.add(pet);
  const step = petFollower(pet);
  const spot = () => pet.getWorldPosition(new Vector3());
  step(0);
  const start = spot();
  avatar.position.z += 0.4;
  step(0.016);
  expect(spot().z).toBeGreaterThan(start.z);
  expect(spot().z).toBeLessThan(start.z + 0.4);
  step(1);
  expect(spot().z).toBeCloseTo(start.z + 0.4);
  avatar.position.set(10, 4, 2);
  step(0.016);
  expect(spot().distanceTo(start.add(avatar.position))).toBeLessThan(0.001);
});
