import { expect, it } from "vitest";
import { createChase } from "./chase";

/** Koda walks at 3 m a second for 4 seconds, turns the corner, then stops. */
function walk(fps: number) {
  const eye = { x: 0, y: 1, z: 0 }, chase = createChase();
  const dt = 1 / fps;
  const speeds: number[] = [];
  let was = { ...eye };
  for (let t = 0; t < 8; t += dt) {
    const koda = t < 4 ? { x: 3 * t, y: 1, z: 0 } : { x: 12, y: 1, z: Math.min(6, 3 * (t - 4)) };
    if (t < 6) chase.step(eye, koda, dt);
    else chase.coast(eye, dt);
    speeds.push(Math.hypot(eye.x - was.x, eye.z - was.z) / dt);
    was = { ...eye };
  }
  return { eye, speeds };
}

it("never jumps in speed: not at the start, the corner or the stop", () => {
  const { speeds } = walk(60);
  for (let i = 1; i < speeds.length; i++) expect(Math.abs(speeds[i] - speeds[i - 1])).toBeLessThan(0.3);
  expect(Math.max(...speeds)).toBeLessThan(3.2);
  expect(speeds.at(-1)).toBeLessThan(0.05);
});

it("ends in the same place on a slow phone", () => {
  const quick = walk(60).eye, slow = walk(24).eye;
  expect(Math.hypot(quick.x - slow.x, quick.z - slow.z)).toBeLessThan(0.4);
});

it("goes on at the pace a flight left it", () => {
  const chase = createChase(), eye = { x: 0, y: 0, z: 0 };
  for (let i = 0; i < 30; i++) { eye.x += 0.05; chase.watch(eye, 1 / 60); }
  const before = eye.x;
  chase.step(eye, { x: before + 0.05, y: 0, z: 0 }, 1 / 60);
  expect(eye.x - before).toBeGreaterThan(0.03);
});
