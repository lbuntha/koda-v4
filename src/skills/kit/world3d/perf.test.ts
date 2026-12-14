import { describe, expect, it } from "vitest";
import { createFrameMeter, lowMemoryDevice } from "./perf";

/** Feed `seconds` of frames at `fps`; the meter's last non-null answer. */
const run = (fps: number, seconds: number, meter = createFrameMeter()) => {
  let verdict: "slow" | "ok" | null = null;
  for (let i = 0; i < fps * seconds; i++) verdict = meter.tick(1000 / fps) ?? verdict;
  return verdict;
};

describe("frame meter", () => {
  it("calls a phone slow under 20 frames a second, after the warm-up", () => {
    expect(run(12, 7)).toBe("slow");
    expect(run(50, 7)).toBe("ok");
  });
  it("says nothing before it has measured enough", () => {
    expect(run(12, 2)).toBeNull();
  });
  it("answers once only", () => {
    const meter = createFrameMeter();
    run(12, 7, meter);
    expect(run(12, 7, meter)).toBeNull();
  });
  it("ignores a long pause (the tab was hidden), not counting it as slowness", () => {
    const meter = createFrameMeter();
    for (let i = 0; i < 100; i++) meter.tick(16);
    expect(meter.tick(30_000)).toBeNull();
    expect(run(50, 6, meter)).toBe("ok");
  });
});

describe("low memory", () => {
  it("flags phones that say they have 2 GB or less", () => {
    expect(lowMemoryDevice({ deviceMemory: 1 })).toBe(true);
    expect(lowMemoryDevice({ deviceMemory: 2 })).toBe(true);
    expect(lowMemoryDevice({ deviceMemory: 4 })).toBe(false);
    expect(lowMemoryDevice({})).toBe(false);
  });
});
