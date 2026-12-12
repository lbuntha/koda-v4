import { GRAVITY, type Vec3 } from "../physics";

/** A band of the view (screen heights, -1 bottom to 1 top) that the board must not cover. */
export interface ClearBand {
  top: number;
  bottom: number;
}

/**
 * Size and height of the verdict board in camera space, `distance` in front of
 * the camera. It sits at the top, unless `clear` names a band to leave in view
 * (the child's proof, e.g. the counted row): then it takes the roomier side,
 * staying above the bottom `reserve` (share of the view kept for the button).
 */
export function boardFit(fovDeg: number, aspect: number, distance: number, clear?: ClearBand | null, reserve = 0): { width: number; height: number; y: number } {
  const visibleH = 2 * distance * Math.tan(((fovDeg / 2) * Math.PI) / 180);
  const visibleW = visibleH * aspect;
  // Big enough to read, small enough to leave the scene (and Koda) in view.
  const width = Math.min(1.75, visibleW * 0.8, visibleH * 0.95);
  const height = width / 2;
  const margin = visibleH * 0.04;
  if (clear) {
    const half = visibleH / 2;
    const floor = (-1 + reserve * 2) * half;
    const above = { from: clear.top * half, to: half };
    const below = { from: floor, to: clear.bottom * half };
    const side = below.to - below.from > above.to - above.from ? below : above;
    const room = side.to - side.from;
    // Under a fifth of the view the words would be too small to read: use the top.
    if (room >= visibleH * 0.2) {
      const h = Math.min(height, room * 0.94);
      return { width: h * 2, height: h, y: (side.from + side.to) / 2 };
    }
  }
  return { width, height, y: visibleH / 2 - height / 2 - margin };
}

export interface ConfettiBit {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  spin: number;
  angle: number;
  age: number;
  life: number;
  opacity: number;
  color: number;
}

/** Violet, sky, rose, emerald, indigo: Koda's colours (never yellow). */
export const CONFETTI_COLORS = ["#8b5cf6", "#38bdf8", "#f472b6", "#34d399", "#6366f1"];

/** A burst of confetti thrown up and out from a point. */
export function burstConfetti(at: Vec3, count: number, random: () => number = Math.random): ConfettiBit[] {
  return Array.from({ length: count }, (_, i) => {
    const angle = (i / count) * Math.PI * 2 + random() * 0.4;
    const out = 0.8 + random() * 1.4;
    return {
      x: at.x,
      y: at.y,
      z: at.z,
      vx: Math.cos(angle) * out,
      vy: 3.2 + random() * 2.2,
      vz: Math.sin(angle) * out * 0.6,
      spin: (random() - 0.5) * 14,
      angle: random() * Math.PI,
      age: 0,
      life: 1.6 + random() * 0.8,
      opacity: 1,
      color: i % CONFETTI_COLORS.length,
    };
  });
}

/** Gravity with air drag (paper flutters down slowly), a floor at y = 0, and a fade at the end. */
export function stepConfetti(bits: ConfettiBit[], dt: number): void {
  for (const b of bits) {
    if (b.opacity === 0) continue;
    b.age += dt;
    b.vy -= GRAVITY * 0.55 * dt;
    const drag = 1 - dt * 1.6;
    b.vx *= drag;
    b.vz *= drag;
    if (b.vy < -1.4) b.vy = -1.4; // terminal speed of a paper scrap
    b.x += b.vx * dt;
    b.y += b.vy * dt;
    b.z += b.vz * dt;
    if (b.y < 0) {
      b.y = 0;
      b.vy = 0;
      b.vx *= 0.5;
      b.vz *= 0.5;
    }
    b.angle += b.spin * dt;
    const k = b.age / b.life;
    b.opacity = k >= 1 ? 0 : k > 0.7 ? (1 - k) / 0.3 : 1;
  }
}
