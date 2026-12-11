/** Small, deterministic physics for 3D scenes: no physics library, no network, easy to test. */
export interface Vec3 {
  x: number;
  y: number;
  z: number;
}

/** Downward pull in scene units per second², the value the 3D preview tuned by eye. */
export const GRAVITY = 8.8;

/** Height above the ground `t` seconds after leaving it at `launch` upward speed. */
export function arcHeight(t: number, launch: number, gravity = GRAVITY): number {
  return Math.max(0, launch * t - 0.5 * gravity * t * t);
}

/** Seconds from leaving the ground to landing again. */
export function airTime(launch: number, gravity = GRAVITY): number {
  return (2 * launch) / gravity;
}

const clamp01 = (t: number) => Math.min(1, Math.max(0, t));
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

/** A hop from `from` to `to`: straight across, lifted by `height` at the middle. */
export function hopPath(from: Vec3, to: Vec3, t: number, height: number): Vec3 {
  const k = clamp01(t);
  if (k === 0) return { ...from };
  if (k === 1) return { ...to };
  return { x: lerp(from.x, to.x, k), y: lerp(from.y, to.y, k) + 4 * height * k * (1 - k), z: lerp(from.z, to.z, k) };
}

/** One step of a damped spring pulling `x` toward `target` (semi-implicit Euler). */
export function springStep(
  s: { x: number; v: number },
  target: number,
  dt: number,
  stiffness = 180,
  damping = 18,
): { x: number; v: number } {
  const v = s.v + (stiffness * (target - s.x) - damping * s.v) * dt;
  return { x: s.x + v * dt, v };
}

/** Landing squash over t∈[0,1]: flattened at touchdown, back to round by 1, volume kept. */
export function squash(t: number): { xz: number; y: number } {
  const k = clamp01(t);
  if (k === 1) return { xz: 1, y: 1 };
  const ease = (1 - k) * (1 - k);
  const y = 1 - 0.16 * ease;
  return { xz: 1 / Math.sqrt(y), y };
}
