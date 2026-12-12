import type { Vec3 } from "../physics";

export type JourneyPhase = "map" | "trail" | "gate" | "intro" | "play";

/**
 * The way into a lesson: where am I (map), getting there (trail), the warm-up
 * puzzle (gate), what to do (intro), then the lesson. Practice is the lesson
 * with the scaffolding taken away, so it goes straight in. Without motion or
 * without 3D there is no trail to run, but the gate puzzle still plays.
 */
export function journeyPhases(o: { practice: boolean; motion: boolean; flat: boolean; trailOn: boolean; seenBefore: boolean }): JourneyPhase[] {
  if (o.practice) return ["play"];
  if (!o.trailOn) return ["intro", "play"];
  if (!o.motion || o.flat) return ["gate", "intro", "play"];
  return ["map", "trail", "gate", "intro", "play"];
}

/** Stop positions on the journey map: a path winding away from the camera. */
export function mapStops(count: number): Vec3[] {
  return Array.from({ length: count }, (_, i) => ({ x: Math.sin(i * 0.9) * 2.6, y: 0, z: 2 - i * 1.9 }));
}

/** Whether this learner has been through this lesson's way in before (Skip shows). */
export function seenJourney(key: string): boolean {
  try {
    return localStorage.getItem(`koda_journey_seen_${key}`) === "1";
  } catch {
    return false;
  }
}

export function markJourneySeen(key: string): void {
  try {
    localStorage.setItem(`koda_journey_seen_${key}`, "1");
  } catch {
    /* private mode: Skip just does not appear next time */
  }
}
