/**
 * Is this phone keeping up with the 3D scene?
 *
 * A frame meter for any World3D place: after a short warm-up (the scene
 * settling, textures arriving) it counts a few seconds of frames and answers
 * once, "slow" under `minFps`, else "ok". A long gap (the tab was hidden, the
 * phone slept) is skipped rather than read as slowness. Places use the answer
 * to *suggest* a lighter view, never to take the 3D away.
 */

export const SLOW_FPS = 20;
export const WARMUP_MS = 1500;
export const MEASURE_MS = 4000;
/** A frame gap longer than this is a pause, not a slow frame. */
const PAUSE_MS = 500;

export function createFrameMeter({ minFps = SLOW_FPS, warmupMs = WARMUP_MS, measureMs = MEASURE_MS } = {}) {
  let warm = 0;
  let measured = 0;
  let frames = 0;
  let done = false;
  return {
    /** One frame, `deltaMs` after the last: the verdict once it is known, else null. */
    tick(deltaMs: number): "slow" | "ok" | null {
      if (done || deltaMs > PAUSE_MS || deltaMs <= 0) return null;
      if (warm < warmupMs) {
        warm += deltaMs;
        return null;
      }
      measured += deltaMs;
      frames += 1;
      if (measured < measureMs) return null;
      done = true;
      return frames / (measured / 1000) < minFps ? "slow" : "ok";
    },
  };
}

/** Phones that say they have 2 GB of memory or less (Chrome on Android tells; others do not). */
export function lowMemoryDevice(nav: { deviceMemory?: number } = typeof navigator === "undefined" ? {} : (navigator as { deviceMemory?: number })): boolean {
  return typeof nav.deviceMemory === "number" && nav.deviceMemory <= 2;
}
