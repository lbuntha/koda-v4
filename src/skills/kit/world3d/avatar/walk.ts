/** Shared by the dressing room, the actor and the moving shoe rig. */
export const WALK = {
  rate: 7, // radians per second at a comfortable walk
  maxRate: 10.5, // keep individual steps readable on long city routes
  legLength: 0.365,
  hipAngle: 0.60,
  lift: 0.064,
  toeAngle: 0.15,
} as const;

export const RUN = {
  rate: 12.5,
  maxRate: 15,
  stride: 1.18,
  lift: 1.32,
  flight: 0.125,
  lean: 0.135,
} as const;

/** Keep the existing path and steering. A long city trip is already brisk. */
export function runPace(speed: number) {
  return Math.max(speed, Math.min(5.8, speed * 1.4 + 0.85));
}

const stepLength = 2 * WALK.legLength * Math.sin(WALK.hipAngle);
const comfortableSpeed = stepLength * WALK.rate / Math.PI;

/** On a scooter: a steady glide, brisker on a long street. */
export function ridePace(speed: number) {
  return Math.max(2.8, Math.min(7.4, speed * 1.75));
}

/** Short trips use the preview cadence. Long streets keep their faster travel times. */
export function walkPace(distance: number) {
  if (distance > 16) return 4.4;
  if (distance > 7) return 3.2;
  return Math.min(1.35, comfortableSpeed + distance * 0.10);
}

export function walkRate(speed: number) {
  return Math.min(WALK.maxRate, Math.max(WALK.rate, Math.PI * speed / stepLength));
}

/** One foot passes the other at peak lift. Both touch down at full extension. */
export function walkCycle(phase: number, speed = comfortableSpeed, remaining = Infinity) {
  const t = Math.max(0, Math.min(1, remaining / (stepLength / 2)));
  const amount = Math.min(1, speed / comfortableSpeed) * t * t * (3 - 2 * t);
  return { stride: Math.sin(phase) * amount, swing: -Math.cos(phase) * amount };
}

/** Blend into running without resetting the phase when the child changes pace. */
export function runCycle(phase: number, blend = 1, speed = comfortableSpeed, remaining = Infinity) {
  const { stride, swing } = walkCycle(phase, speed, remaining);
  return {
    stride: stride * (1 + (RUN.stride - 1) * blend),
    swing: swing * (1 + (RUN.lift - 1) * blend),
    // At full extension both feet briefly clear the floor.
    bob: RUN.flight * stride * stride * blend,
  };
}
