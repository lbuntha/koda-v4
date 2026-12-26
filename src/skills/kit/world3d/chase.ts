import type { Vec3 } from "./physics";

/** How long the eye takes to settle into Koda's pace. Longer is calmer, but Koda gets further ahead. */
export const SETTLE = 0.42;

/**
 * An eye that glides after something moving: it starts and stops gently and
 * keeps an even pace, with no jump in speed (a jump in speed is what makes a
 * moving picture tiring to watch). It only slides; it never turns or zooms.
 */
export function createChase() {
  const speed = { x: 0, y: 0, z: 0 };
  const was = { x: 0, y: 0, z: 0 };
  let known = false;
  return {
    /** Move `eye` toward `to`. Call every frame it follows. */
    step(eye: Vec3, to: Vec3, dt: number) {
      if (dt <= 0) return;
      const omega = 2 / SETTLE;
      const fade = Math.exp(-omega * dt);
      for (const k of ["x", "y", "z"] as const) {
        const off = eye[k] - to[k];
        const pull = (speed[k] + omega * off) * dt;
        speed[k] = (speed[k] - omega * pull) * fade;
        eye[k] = to[k] + (off + pull) * fade;
      }
    },
    /** Moved by something else this frame (a flight, a drag): go on at that pace afterwards. */
    watch(eye: Vec3, dt: number) {
      for (const k of ["x", "y", "z"] as const) {
        speed[k] = known && dt > 0 ? (eye[k] - was[k]) / dt : 0;
        was[k] = eye[k];
      }
      known = true;
    },
    /** Remember where the eye is, after a step. */
    mark(eye: Vec3) {
      Object.assign(was, { x: eye.x, y: eye.y, z: eye.z });
      known = true;
    },
    /** Slowing down after Koda stopped: true while the eye still drifts. */
    coast(eye: Vec3, dt: number) {
      const v = Math.hypot(speed.x, speed.y, speed.z);
      if (v < 0.02) {
        speed.x = speed.y = speed.z = 0;
        return false;
      }
      const fade = Math.exp(-dt / (SETTLE / 2));
      for (const k of ["x", "y", "z"] as const) {
        eye[k] += speed[k] * dt;
        speed[k] *= fade;
      }
      return true;
    },
  };
}
