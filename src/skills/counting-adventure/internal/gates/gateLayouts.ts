import type { Vec3 } from "../../../kit/world3d/physics";

/** Stepping stones across the stream, from the near bank to the far one. */
export function stonesLayout(count: number): Vec3[] {
  return Array.from({ length: count }, (_, i) => ({ x: (i % 2 ? 0.35 : -0.35), y: 0.05, z: 1.6 - (i * 3.2) / Math.max(1, count - 1) }));
}

/** Lanterns scattered in a garden: one per cell of a shuffled grid, nudged, never touching. */
export function lanternsLayout(count: number, random: () => number = Math.random): Vec3[] {
  const cols = 4;
  const rows = 3;
  const cells = Array.from({ length: cols * rows }, (_, i) => i);
  for (let i = cells.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [cells[i], cells[j]] = [cells[j], cells[i]];
  }
  return cells.slice(0, Math.min(count, cells.length)).map((cell) => ({
    x: -3 + ((cell % cols) + 0.5) * 1.5 + (random() - 0.5) * 0.4,
    y: 0,
    z: -1.4 + (Math.floor(cell / cols) + 0.5) * 1.25 + (random() - 0.5) * 0.15,
  }));
}

/** Two bridges with different numbers of planks (2–6): cross the one with more. */
export function bridgesPuzzle(random: () => number = Math.random): { left: number; right: number } {
  const left = 2 + Math.floor(random() * 5);
  let right = 2 + Math.floor(random() * 4);
  if (right >= left) right += 1;
  return { left, right: Math.min(6, right) === left ? (left === 6 ? 5 : left + 1) : Math.min(6, right) };
}
