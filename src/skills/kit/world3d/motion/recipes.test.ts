import { describe, expect, it } from "vitest";
import { GRAVITY } from "../physics";
import { addMotion, emptyOffset, MOTION_KINDS, resetOffset, type MotionRecipe } from "./recipes";

const at = (recipe: MotionRecipe, t: number, phase = 0, home = { x: 0, z: 0 }) => addMotion(emptyOffset(), recipe, t, phase, home);
const times = Array.from({ length: 400 }, (_, i) => i * 0.05);

const sample: Record<string, MotionRecipe> = {
  sway: { motion: "sway" },
  bob: { motion: "bob" },
  paddle: { motion: "paddle" },
  drift: { motion: "drift", wrap: [-5, 5] },
  spin: { motion: "spin" },
  pulse: { motion: "pulse" },
  breathe: { motion: "breathe" },
  flutter: { motion: "flutter" },
  orbit: { motion: "orbit" },
  swing: { motion: "swing" },
  wave: { motion: "wave", index: 0 },
  wander: { motion: "wander" },
  hover: { motion: "hover" },
  twinkle: { motion: "twinkle" },
  flicker: { motion: "flicker" },
};

describe("motion recipes", () => {
  it("covers every kind with a sample, and each one actually moves something", () => {
    expect(Object.keys(sample).sort()).toEqual([...MOTION_KINDS].sort());
    for (const recipe of Object.values(sample)) {
      const a = at(recipe, 0.3, 0.4);
      const b = at(recipe, 1.7, 0.4);
      expect(JSON.stringify(a), recipe.motion).not.toBe(JSON.stringify(b));
    }
  });

  it("stays near home: small loops never wander off (drift and wander have their own limits)", () => {
    for (const recipe of Object.values(sample)) {
      if (recipe.motion === "drift" || recipe.motion === "wander" || recipe.motion === "orbit") continue;
      for (const t of times) {
        const o = at(recipe, t, 1.1);
        expect(Math.hypot(o.x, o.y, o.z), recipe.motion).toBeLessThan(0.2);
        expect(o.sx * o.sy * o.sz, recipe.motion).toBeGreaterThan(0.6);
        expect(o.glow, recipe.motion).toBeGreaterThan(0.3);
      }
    }
  });

  it("gives each object its own rhythm through its phase", () => {
    expect(at(sample.sway, 2, 0).rz).not.toBeCloseTo(at(sample.sway, 2, 2.1).rz, 3);
    expect(at(sample.bob, 2, 0).y).not.toBeCloseTo(at(sample.bob, 2, 2.1).y, 3);
  });

  it("sways by its amount at most", () => {
    for (const t of times) expect(Math.abs(at({ motion: "sway", amount: 0.06 }, t).rz)).toBeLessThanOrEqual(0.06 + 1e-12);
    expect(at({ motion: "sway", amount: 0.1, axis: "x" }, 0.4).rz).toBe(0);
  });

  it("paddles an oval and faces the way it goes", () => {
    const step = 0.01;
    for (const t of [0.2, 1.4, 3.3, 5.8]) {
      const a = at(sample.paddle, t);
      const b = at(sample.paddle, t + step);
      const heading = Math.atan2(b.x - a.x, b.z - a.z);
      const diff = Math.atan2(Math.sin(heading - (a.yaw ?? 0)), Math.cos(heading - (a.yaw ?? 0)));
      expect(Math.abs(diff)).toBeLessThan(0.05);
      expect(Math.abs(a.x)).toBeLessThanOrEqual(0.12 + 1e-12);
      expect(Math.abs(a.z)).toBeLessThanOrEqual(0.05 + 1e-12);
    }
  });

  it("drifts along its track and wraps inside it", () => {
    const home = { x: 2, z: 0 };
    expect(at({ motion: "drift", wrap: [-5, 5], speed: 1 }, 0, 0, home).x).toBeCloseTo(0);
    expect(at({ motion: "drift", wrap: [-5, 5], speed: 1 }, 1, 0, home).x).toBeCloseTo(1);
    for (const t of times) {
      const x = home.x + at({ motion: "drift", wrap: [-5, 5], speed: 1 }, t, 0, home).x;
      expect(x).toBeGreaterThanOrEqual(-5);
      expect(x).toBeLessThan(5);
    }
  });

  it("swings with a real pendulum period: 2π√(L/g)", () => {
    const length = 2;
    const period = 2 * Math.PI * Math.sqrt(length / GRAVITY);
    const swing: MotionRecipe = { motion: "swing", length, amount: 0.3 };
    expect(at(swing, 0.37).rz).toBeCloseTo(at(swing, 0.37 + period).rz, 6);
    expect(at(swing, period / 4).rz).toBeCloseTo(0.3, 6);
  });

  it("orbits at its radius", () => {
    for (const t of times) {
      const o = at({ motion: "orbit", radius: 1.5 }, t);
      expect(Math.hypot(o.x, o.z)).toBeCloseTo(1.5, 6);
    }
  });

  it("sends a wave along a row: the first in the row rises first", () => {
    const peak = (index: number) => {
      let best = 0;
      let when = 0;
      for (let t = 0; t < 2.8; t += 0.005) {
        const y = at({ motion: "wave", index }, t).y;
        if (y > best) [best, when] = [y, t];
      }
      return when;
    };
    expect(peak(0)).toBeLessThan(peak(1));
    expect(peak(1)).toBeLessThan(peak(2));
    for (const t of times) expect(at({ motion: "wave", index: 3 }, t).y).toBeGreaterThanOrEqual(0);
  });

  it("wanders inside its circle, stops between walks, and faces where it walks", () => {
    const recipe: MotionRecipe = { motion: "wander", radius: 0.8, speed: 0.4, pause: 1 };
    for (const t of times) expect(Math.hypot(at(recipe, t, 1.3).x, at(recipe, t, 1.3).z)).toBeLessThanOrEqual(0.8 + 1e-9);
    // The walk takes 0.88/0.4 = 2.2 s; the next second it stands still.
    const a = at(recipe, 2.4, 1.3);
    const b = at(recipe, 3.0, 1.3);
    expect(a.x).toBeCloseTo(b.x, 9);
    expect(a.z).toBeCloseTo(b.z, 9);
    expect(at(recipe, 1.0, 1.3).yaw).not.toBeNull();
  });

  it("adds motions together on one object, and reset clears them", () => {
    const o = emptyOffset();
    addMotion(o, { motion: "bob", amount: 0.1, speed: 1 }, Math.PI / 2, 0);
    addMotion(o, { motion: "pulse", amount: 0.1, speed: 1 }, Math.PI / 2, 0);
    expect(o.y).toBeCloseTo(0.1);
    expect(o.sx).toBeCloseTo(1.1);
    resetOffset(o);
    expect(o).toEqual(emptyOffset());
  });
});
