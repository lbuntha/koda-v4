import { expect, it, vi } from "vitest";
import { createDriveLoop } from "../../skills/kit/world3d/activities/driveLoop";
import { crossingSignals, SIGNAL_TIMES } from "./crossingSignals";

/* A road 5 wide, east along z = 0, with a crossing at x = 20. */
const loop = createDriveLoop([{ x: 0, z: 0 }, { x: 60, z: 0 }, { x: 60, z: 40 }, { x: 0, z: 40 }], 4);
const [s] = loop.crossedBy({ x: 20, z: -5 }, { x: 20, z: 5 });
const at = { x: 20, z: 0 };
const kerb = { x: 20, z: -3.4 };
const heading = { x: 0, z: 1 };
const setup = () => crossingSignals({ loop, width: 5, crossings: [{ s, at, yaw: Math.PI / 2 }] });
const car = (metres: number) => ({ s: s + metres, half: 1.25 });

type Signal = ReturnType<typeof setup>;
/** Until the light is on for `turn`, with these on and near the crossing. */
const until = (signal: Signal, turn: "drive" | "walk", each: () => void = () => {}) => {
  for (let i = 0; i < 600; i++) {
    if (signal.lights[0].phase === turn) return i / 30;
    each();
    signal.update(1 / 30, [], []);
  }
  throw new Error(`never ${turn}`);
};

it("changes by the clock, also when nobody comes", () => {
  const signal = setup();
  expect(until(signal, "walk")).toBeCloseTo(SIGNAL_TIMES.drive, 0);
  expect(until(signal, "drive")).toBeCloseTo(SIGNAL_TIMES.walk, 0);
  expect(until(signal, "walk")).toBeCloseTo(SIGNAL_TIMES.drive, 0);
});

it("keeps a walker at the kerb while the man is red, and lets them go on green", () => {
  const signal = setup();
  const avoid = vi.fn(() => null);
  const steer = signal.steer(avoid);
  const waited = until(signal, "walk", () => expect(steer(kerb, heading)?.keep).toBe(0));
  /* A little wait, shorter than the cars' whole turn. */
  expect(waited).toBeGreaterThan(SIGNAL_TIMES.least - 0.2);
  expect(waited).toBeLessThan(SIGNAL_TIMES.drive - 1);
  expect(avoid).not.toHaveBeenCalled();
  expect(steer(kerb, heading)).toBeNull();
  expect(avoid).toHaveBeenCalledOnce();
});

it("lets nobody start across at the last moment, and holds the cars until the last one is over", () => {
  const signal = setup();
  const steer = signal.steer(() => null);
  until(signal, "walk");
  signal.update(SIGNAL_TIMES.walk - 1, [at], []);
  expect(signal.lights[0].phase).toBe("walk");
  expect(steer(kerb, heading)?.keep).toBe(0);
  /* Already on the stripes: go on. */
  expect(steer(at, heading)).toBeNull();
  signal.update(1.1, [at], []);
  expect(signal.lights[0].phase).toBe("hold");
  expect(signal.advance(car(-12), 1, 100)).toBeLessThan(12);
  signal.update(1 / 60, [], []);
  expect(signal.lights[0].phase).toBe("drive");
});

it("waits until the last car on the stripes is off them", () => {
  const signal = setup();
  signal.update(SIGNAL_TIMES.drive, [], [car(-3)]);
  signal.update(1 / 60, [], [car(-3)]);
  expect(signal.lights[0]).toMatchObject({ phase: "clear", open: false });
  expect(signal.advance(car(-3), 1, 0.7)).toBeCloseTo(0.7);
  signal.update(1 / 60, [], [car(3.2)]);
  expect(signal.lights[0].phase).toBe("walk");
});

it.each([1, -1] as const)("stops a car before the stripes until its light is green, way %s", way => {
  const signal = setup();
  until(signal, "walk");
  const start = car(-way * 12);
  const metres = signal.advance(start, way, 100);
  expect(metres).toBeGreaterThan(6);
  /* Its nose is still short of the white stripes. */
  expect(metres + 1.25).toBeLessThan(12 - 1.8);
  const line = { ...start, s: start.s + way * metres };
  expect(signal.advance(line, way, 1)).toBeCloseTo(0);
  until(signal, "drive");
  expect(signal.advance(line, way, 1)).toBe(1);
});

it("does not stop a walker heading away or along the pavement", () => {
  const steer = setup().steer(() => null);
  expect(steer(kerb, { x: 0, z: -1 })).toBeNull();
  expect(steer(kerb, { x: 1, z: 0 })).toBeNull();
});
