import { expect, it } from "vitest";
import { helloAt, openTo } from "./hello";

it("waves with the paw away from the friend, so nobody is hidden behind it", () => {
  expect(helloAt(1.4, 1).paw).toBe(0);
  expect(helloAt(1.4, -1).paw).toBe(1);
});

it("stands so the child sees the face and the wave, the head turned on to the friend", () => {
  const beside = openTo(Math.PI / 2, 0);
  expect(beside.yaw).toBeCloseTo(0.65);
  expect(beside.head).toBeCloseTo(0.65);
  // In front of the child's eye already: straight at the friend.
  const ahead = openTo(0.3, 0);
  expect(ahead.yaw).toBeCloseTo(0.3);
  expect(ahead.toward).toBeCloseTo(0);
  expect(ahead.head).toBeCloseTo(0);
  // A friend further off, away from the child: turn to them, never the back on a friend.
  expect(openTo(3, 0).yaw).toBe(3);
});
