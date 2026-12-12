/**
 * Always-on motions: small loops that make a scene feel alive. Each recipe is
 * plain data (a studio can write it) and each motion is a pure function of
 * time, so it is exact to test and costs nothing to run: it writes an offset
 * from the object's home pose into a reused object, never allocating.
 */
import { GRAVITY } from "../physics";

export type MotionRecipe =
  /** Rocks from its base: reeds, grass, trees, flags, signs. */
  | { motion: "sway"; amount?: number; speed?: number; axis?: "x" | "z" }
  /** Floats up and down: ducks, boats, lanterns, balloons. */
  | { motion: "bob"; amount?: number; speed?: number }
  /** A small oval circuit, facing the way it goes: ducks, fish, toy boats. `yawOffset` turns a model that faces another way. */
  | { motion: "paddle"; radius?: [number, number]; speed?: number; yawOffset?: number }
  /** Slow travel along an axis that wraps around: clouds, leaves, a shoal. */
  | { motion: "drift"; along?: "x" | "z"; speed?: number; wrap: [number, number] }
  /** Turns on the spot: coins, stars, windmills. */
  | { motion: "spin"; speed?: number; axis?: "x" | "y" | "z" }
  /** Gently grows and shrinks: "tap me" hints, glows. */
  | { motion: "pulse"; amount?: number; speed?: number }
  /** A very small rise and fall in size, like breathing: resting animals. */
  | { motion: "breathe"; amount?: number; speed?: number }
  /** Quick small shakes: butterflies, birds, leaves. */
  | { motion: "flutter"; amount?: number; speed?: number }
  /** Circles its home: planets, moons, electrons, a ring of things. */
  | { motion: "orbit"; radius?: number; speed?: number; tilt?: number; face?: boolean }
  /** A pendulum: its period comes from `length` (the pivot is the object's origin). */
  | { motion: "swing"; amount?: number; length?: number; axis?: "x" | "z" }
  /** One of a row: a hump travels along the row, index 0 first. */
  | { motion: "wave"; index: number; amount?: number; speed?: number; gap?: number }
  /** Roams a circle of `radius` round its home, stops now and then, faces where it goes. */
  | { motion: "wander"; radius?: number; speed?: number; pause?: number; yawOffset?: number }
  /** Holds still in the air with tiny drifts: bees, birds. */
  | { motion: "hover"; amount?: number; speed?: number }
  /** Brightens and dims: stars, lights (needs an emissive or see-through material). */
  | { motion: "twinkle"; amount?: number; speed?: number }
  /** Uneven quick glow and height: fire, candles. */
  | { motion: "flicker"; amount?: number; speed?: number };

export type MotionKind = MotionRecipe["motion"];

export const MOTION_KINDS: readonly MotionKind[] = [
  "sway",
  "bob",
  "paddle",
  "drift",
  "spin",
  "pulse",
  "breathe",
  "flutter",
  "orbit",
  "swing",
  "wave",
  "wander",
  "hover",
  "twinkle",
  "flicker",
];

/** An offset from home: added to position and rotation, multiplied into scale and glow. */
export interface MotionOffset {
  x: number;
  y: number;
  z: number;
  rx: number;
  ry: number;
  rz: number;
  sx: number;
  sy: number;
  sz: number;
  /** Brightness multiplier (1 = as built). */
  glow: number;
  /** When set, the object's heading (absolute, radians) instead of an added turn. */
  yaw: number | null;
}

export const emptyOffset = (): MotionOffset => ({ x: 0, y: 0, z: 0, rx: 0, ry: 0, rz: 0, sx: 1, sy: 1, sz: 1, glow: 1, yaw: null });

export function resetOffset(o: MotionOffset): MotionOffset {
  o.x = o.y = o.z = o.rx = o.ry = o.rz = 0;
  o.sx = o.sy = o.sz = o.glow = 1;
  o.yaw = null;
  return o;
}

/** A smooth, repeatable wobble in [-1, 1] from three sines that never line up. */
const noise = (t: number, seed: number) =>
  (Math.sin(t * 1.0 + seed * 1.7) * 0.5 + Math.sin(t * 2.3 + seed * 3.1) * 0.3 + Math.sin(t * 4.7 + seed * 5.3) * 0.2);

/** A repeatable 0..1 number for (n, seed): wander's next spot. */
const hash = (n: number, seed: number) => {
  const v = Math.sin(n * 127.1 + seed * 311.7) * 43758.5453;
  return v - Math.floor(v);
};

const ease = (t: number) => t * t * (3 - 2 * t);

const wanderSpot = (k: number, seed: number, radius: number) => {
  const a = hash(k, seed) * Math.PI * 2;
  const r = Math.sqrt(hash(k + 0.5, seed + 9)) * radius;
  return { x: Math.cos(a) * r, z: Math.sin(a) * r };
};

/**
 * Add `recipe`'s offset at time `t` (seconds) to `out`. `phase` (0..2π) is the
 * object's own rhythm, so twenty reeds never sway in step. `home` is needed
 * only by `drift` (where on its track the object starts).
 */
export function addMotion(out: MotionOffset, recipe: MotionRecipe, t: number, phase: number, home: { x: number; z: number } = { x: 0, z: 0 }): MotionOffset {
  switch (recipe.motion) {
    case "sway": {
      const v = Math.sin(t * (recipe.speed ?? 1.4) + phase) * (recipe.amount ?? 0.06);
      if (recipe.axis === "x") out.rx += v;
      else out.rz += v;
      break;
    }
    case "bob":
      out.y += Math.sin(t * (recipe.speed ?? 2.4) + phase) * (recipe.amount ?? 0.025);
      break;
    case "paddle": {
      const [rx, rz] = recipe.radius ?? [0.12, 0.05];
      const a = t * (recipe.speed ?? 0.55) + phase;
      out.x += Math.cos(a) * rx;
      out.z += Math.sin(a) * rz;
      // Facing along the path: the direction of travel is the derivative.
      out.yaw = Math.atan2(-Math.sin(a) * rx, Math.cos(a) * rz) + (recipe.yawOffset ?? 0);
      break;
    }
    case "drift": {
      const [min, max] = recipe.wrap;
      const span = max - min;
      const start = recipe.along === "z" ? home.z : home.x;
      const travelled = start - min + t * (recipe.speed ?? 0.08);
      const at = min + (((travelled % span) + span) % span);
      if (recipe.along === "z") out.z += at - start;
      else out.x += at - start;
      break;
    }
    case "spin": {
      const v = t * (recipe.speed ?? 1.5) + phase;
      if (recipe.axis === "x") out.rx += v;
      else if (recipe.axis === "z") out.rz += v;
      else out.ry += v;
      break;
    }
    case "pulse": {
      const k = 1 + Math.sin(t * (recipe.speed ?? 3) + phase) * (recipe.amount ?? 0.08);
      out.sx *= k;
      out.sy *= k;
      out.sz *= k;
      break;
    }
    case "breathe": {
      const v = Math.sin(t * (recipe.speed ?? 1.6) + phase) * (recipe.amount ?? 0.02);
      out.sy *= 1 + v;
      out.sx *= 1 - v * 0.5;
      out.sz *= 1 - v * 0.5;
      break;
    }
    case "flutter": {
      const amount = recipe.amount ?? 0.15;
      const speed = recipe.speed ?? 18;
      out.rz += Math.sin(t * speed + phase) * amount;
      out.y += Math.abs(Math.sin(t * speed * 0.5 + phase)) * amount * 0.12;
      break;
    }
    case "orbit": {
      const r = recipe.radius ?? 1;
      const a = t * (recipe.speed ?? 0.6) + phase;
      const tilt = recipe.tilt ?? 0;
      out.x += Math.cos(a) * r;
      out.z += Math.sin(a) * r * Math.cos(tilt);
      out.y += Math.sin(a) * r * Math.sin(tilt);
      if (recipe.face) out.yaw = Math.atan2(-Math.sin(a), Math.cos(a));
      break;
    }
    case "swing": {
      // A real pendulum: ω = √(g / L), so a longer rope swings slower.
      const w = Math.sqrt(GRAVITY / (recipe.length ?? 1));
      const v = Math.sin(t * w + phase) * (recipe.amount ?? 0.35);
      if (recipe.axis === "x") out.rx += v;
      else out.rz += v;
      break;
    }
    case "wave": {
      // A hump that passes along the row: index 0 rises first, then 1, then 2…
      const s = Math.sin(t * (recipe.speed ?? 2.2) - recipe.index * (recipe.gap ?? 0.45));
      out.y += Math.max(0, s) ** 3 * (recipe.amount ?? 0.15);
      break;
    }
    case "wander": {
      // Walk to a spot, stop, walk to the next: deterministic from time alone.
      const radius = recipe.radius ?? 0.8;
      const speed = recipe.speed ?? 0.35;
      const pause = recipe.pause ?? 1.2;
      const walk = (radius * 1.1) / speed;
      const period = walk + pause;
      const seed = phase * 100;
      const k = Math.floor(t / period);
      const local = t - k * period;
      const from = wanderSpot(k, seed, radius);
      const to = wanderSpot(k + 1, seed, radius);
      const p = ease(Math.min(1, local / walk));
      out.x += from.x + (to.x - from.x) * p;
      out.z += from.z + (to.z - from.z) * p;
      out.yaw = Math.atan2(to.x - from.x, to.z - from.z) + (recipe.yawOffset ?? 0);
      break;
    }
    case "hover": {
      const amount = recipe.amount ?? 0.05;
      const s = recipe.speed ?? 1;
      out.x += noise(t * s, phase) * amount;
      out.y += noise(t * s * 1.3, phase + 2) * amount;
      out.z += noise(t * s * 0.8, phase + 4) * amount * 0.6;
      out.rz += noise(t * s * 1.7, phase + 6) * 0.08;
      break;
    }
    case "twinkle":
      out.glow *= 1 + Math.sin(t * (recipe.speed ?? 2.5) + phase) * (recipe.amount ?? 0.6) * 0.5;
      break;
    case "flicker": {
      const n = noise(t * (recipe.speed ?? 9), phase);
      const amount = recipe.amount ?? 0.3;
      out.glow *= 1 + n * amount;
      out.sy *= 1 + n * amount * 0.25;
      break;
    }
  }
  return out;
}
