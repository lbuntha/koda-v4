import { expect, it, vi } from "vitest";
import { crossingSignals } from "./crossingSignals";

const radius = 7.5;
const position = (angle: number) => ({ x: radius * Math.cos(angle), z: radius * Math.sin(angle) });
const at = position(0);
const kerb = { x: 10, z: 0 };
const heading = { x: -1, z: 0 };
const setup = () => crossingSignals([{ at, angle: 0 }], radius);

it("retains a walk request until the last committed car clears", () => {
  const signal = setup();
  const avoid = vi.fn(() => null);
  const steer = signal.steer(avoid);
  // The arc is just over 1.55 m but the car is still inside the clearance circle.
  const angle = -1.551 / radius;
  expect(steer(kerb, heading)?.keep).toBe(0);
  signal.update(1 / 60, [kerb], [position(angle)]);
  expect(signal.lights[0].phase).toBe("clear");
  expect(signal.advance(angle, 0.1)).toBeCloseTo(angle + 0.1);
  expect(steer(kerb, heading)?.keep).toBe(0);
  expect(avoid).not.toHaveBeenCalled();
  signal.update(1 / 60, [kerb], [position(0.4)]);
  expect(signal.lights[0].phase).toBe("walk");
  expect(steer(kerb, heading)).toBeNull();
  expect(avoid).toHaveBeenCalledOnce();
});

it("stops approaching cars across the angle wrap and waits for slow walkers", () => {
  const signal = setup();
  const approach = 2 * Math.PI - 0.5;
  signal.update(3, [at], []);
  const line = signal.advance(approach, 1);
  expect(line).toBeLessThan(2 * Math.PI);
  expect(signal.advance(line, 1)).toBeCloseTo(line);
  signal.update(1 / 60, [], [position(line)]);
  expect(signal.advance(line, 1)).toBeCloseTo(line + 1);
});

it("releases a cancelled request and ignores a walker heading away", () => {
  const signal = setup();
  const steer = signal.steer(() => null);
  expect(steer(kerb, { x: 1, z: 0 })).toBeNull();
  signal.update(0.1, [kerb], []);
  expect(signal.lights[0].phase).toBe("drive");
  steer(kerb, heading);
  signal.update(0.1, [], []);
  expect(signal.lights[0].phase).toBe("walk");
  for (let i = 0; i < 30; i++) signal.update(0.1, [], []);
  expect(signal.lights[0].phase).toBe("drive");
});
