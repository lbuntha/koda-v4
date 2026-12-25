import { expect, it, vi } from "vitest";
import { createDriveLoop } from "../../skills/kit/world3d/activities/driveLoop";
import { crossingSignals } from "./crossingSignals";

/* A road 5 wide, east along z = 0, with a crossing at x = 20. */
const loop = createDriveLoop([{ x: 0, z: 0 }, { x: 60, z: 0 }, { x: 60, z: 40 }, { x: 0, z: 40 }], 4);
const [s] = loop.crossedBy({ x: 20, z: -5 }, { x: 20, z: 5 });
const at = { x: 20, z: 0 };
const kerb = { x: 20, z: -3.4 };
const heading = { x: 0, z: 1 };
const setup = () => crossingSignals({ loop, width: 5, crossings: [{ s, at, yaw: Math.PI / 2 }] });
const car = (metres: number) => ({ s: s + metres, half: 1.25 });

it("retains a walk request until the last committed car clears", () => {
  const signal = setup();
  const avoid = vi.fn(() => null);
  const steer = signal.steer(avoid);
  expect(steer(kerb, heading)?.keep).toBe(0);
  signal.update(1 / 60, [kerb], [car(-3)]);
  expect(signal.lights[0].phase).toBe("clear");
  expect(signal.advance(car(-3), 1, 0.7)).toBeCloseTo(0.7);
  expect(steer(kerb, heading)?.keep).toBe(0);
  expect(avoid).not.toHaveBeenCalled();
  signal.update(1 / 60, [kerb], [car(3.2)]);
  expect(signal.lights[0].phase).toBe("walk");
  expect(steer(kerb, heading)).toBeNull();
  expect(avoid).toHaveBeenCalledOnce();
});

it.each([1, -1] as const)("stops a car before the stripes and waits for slow walkers, way %s", way => {
  const signal = setup();
  signal.update(3, [at], []);
  const start = car(-way * 12);
  const metres = signal.advance(start, way, 100);
  expect(metres).toBeGreaterThan(6);
  /* Its nose is still short of the white stripes. */
  expect(metres + 1.25).toBeLessThan(12 - 1.8);
  const line = { ...start, s: start.s + way * metres };
  expect(signal.advance(line, way, 1)).toBeCloseTo(0);
  signal.update(1 / 60, [], [line]);
  expect(signal.advance(line, way, 1)).toBe(1);
});

it("releases a cancelled request and ignores a walker heading away or along the pavement", () => {
  const signal = setup();
  const steer = signal.steer(() => null);
  expect(steer(kerb, { x: 0, z: -1 })).toBeNull();
  expect(steer(kerb, { x: 1, z: 0 })).toBeNull();
  signal.update(0.1, [kerb], []);
  expect(signal.lights[0].phase).toBe("drive");
  steer(kerb, heading);
  signal.update(0.1, [], []);
  expect(signal.lights[0].phase).toBe("walk");
  for (let i = 0; i < 30; i++) signal.update(0.1, [], []);
  expect(signal.lights[0].phase).toBe("drive");
});
