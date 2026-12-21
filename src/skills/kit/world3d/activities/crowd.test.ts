import { describe, expect, it } from "vitest";
import { createActor } from "../avatar/actor";
import { createCrowd } from "./crowd";

/** Two walkers meeting head on along the z line: they must pass, never overlap. */
function meet() {
  const crowd = createCrowd();
  const a = createActor({ x: 0, y: 0, z: -6 }, 0);
  const b = createActor({ x: 0, y: 0, z: 6 }, Math.PI);
  crowd.add({ id: "a", at: () => a.pose(), radius: 0.35 });
  crowd.add({ id: "b", at: () => b.pose(), radius: 0.35 });
  a.steer(crowd.steerFor("a"));
  b.steer(crowd.steerFor("b"));
  return { a, b };
}

describe("crowd", () => {
  it("lets two walkers meeting head on pass each other without walking through", async () => {
    const { a, b } = meet();
    let doneA = false;
    let doneB = false;
    void a.walkTo({ x: 0, y: 0, z: 6 }).then(() => (doneA = true));
    void b.walkTo({ x: 0, y: 0, z: -6 }).then(() => (doneB = true));
    let closest = Infinity;
    for (let i = 0; i < 60 * 30 && !(doneA && doneB); i++) {
      const pa = a.step(1 / 60);
      const pb = b.step(1 / 60);
      closest = Math.min(closest, Math.hypot(pa.x - pb.x, pa.z - pb.z));
      await Promise.resolve();
    }
    expect(doneA && doneB).toBe(true);
    expect(closest).toBeGreaterThan(0.6);
  });

  it("walks round someone standing in the way", async () => {
    const crowd = createCrowd();
    const walker = createActor({ x: 0, y: 0, z: -5 }, 0);
    crowd.add({ id: "w", at: () => walker.pose(), radius: 0.35 });
    crowd.add({ id: "still", at: () => ({ x: 0, z: 0 }), radius: 0.35 });
    walker.steer(crowd.steerFor("w"));
    let done = false;
    void walker.walkTo({ x: 0, y: 0, z: 5 }).then(() => (done = true));
    let closest = Infinity;
    for (let i = 0; i < 60 * 30 && !done; i++) {
      const p = walker.step(1 / 60);
      closest = Math.min(closest, Math.hypot(p.x, p.z));
      await Promise.resolve();
    }
    expect(done).toBe(true);
    expect(closest).toBeGreaterThan(0.6);
  });

  it("tells a car someone is in the road ahead", () => {
    const crowd = createCrowd();
    crowd.add({ id: "kid", at: () => ({ x: 0, z: 2 }), radius: 0.35 });
    expect(crowd.blocked("car", { x: 0, z: 0 }, { x: 0, z: 1 }, 3)).toBe(true);
    expect(crowd.blocked("car", { x: 0, z: 0 }, { x: 0, z: -1 }, 3)).toBe(false);
    expect(crowd.blocked("car", { x: 3, z: 0 }, { x: 0, z: 1 }, 3)).toBe(false);
  });
});

describe("crowd patience", () => {
  it("lets a walker held still by others squeeze past for a moment, then steer again", () => {
    const crowd = createCrowd();
    const me = { x: 0, z: 0 };
    crowd.add({ id: "me", at: () => me, radius: 0.35 });
    crowd.add({ id: "wall", at: () => ({ x: 0.8, z: 0 }), radius: 0.6 });
    const steer = crowd.steerFor("me");
    const heading = { x: 1, z: 0 };
    let free = -1;
    for (let i = 0; i < 400 && free < 0; i++) if (steer(me, heading) === null) free = i;
    expect(free).toBeGreaterThan(100);
    expect(free).toBeLessThan(200);
    /* Squeezing ends: once the walker has stood still again, steering resumes. */
    let resumed = false;
    for (let i = 0; i < 200 && !resumed; i++) resumed = steer(me, heading) !== null;
    expect(resumed).toBe(true);
  });
});
