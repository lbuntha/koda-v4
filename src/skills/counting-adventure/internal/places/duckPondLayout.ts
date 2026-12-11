import type { Vec3 } from "../../../kit/world3d/physics";
import { rowSlots } from "../../../kit/world3d/pictures/row";

/** The water, in scene units. The bank is behind it (z < −1.6). */
export const POND = { minX: -3, maxX: 3, minZ: -1.2, maxZ: 1.6 } as const;

const COLS = 4;
const ROWS = 3;
/** Ducks ride the water slightly above the ground plane. */
const WATER_Y = 0.05;

/**
 * Where `count` ducklings swim, and where each stands on the bank once counted.
 * Jittered grid: one duck per cell, cells shuffled, rows staggered and each duck
 * nudged sideways at most an eighth of a cell, so ducks look loose but never
 * overlap (≥ 0.9 apart; a duck is 0.7). Rows are only 0.93 deep, so the nudge
 * toward or away from the camera stays within 0.015.
 */
export function duckPondLayout(count: number, random: () => number = Math.random): { swim: Vec3[]; bank: Vec3[] } {
  if (!Number.isInteger(count) || count < 0 || count > COLS * ROWS) {
    throw new RangeError(`duckPondLayout: the pond holds 0–${COLS * ROWS} ducks, not ${count}`);
  }
  const cellW = (POND.maxX - POND.minX) / COLS;
  const cellD = (POND.maxZ - POND.minZ) / ROWS;
  const cells = Array.from({ length: COLS * ROWS }, (_, i) => i);
  for (let i = cells.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [cells[i], cells[j]] = [cells[j], cells[i]];
  }
  const nudge = (size: number) => (random() * 2 - 1) * (size / 8);
  const swim = cells.slice(0, count).map((cell) => {
    const row = Math.floor(cell / COLS);
    const stagger = row % 2 === 0 ? -cellW / 4 : cellW / 4;
    const x = POND.minX + ((cell % COLS) + 0.5) * cellW + stagger / 2 + nudge(cellW);
    return {
      x: Math.min(POND.maxX, Math.max(POND.minX, x)),
      y: WATER_Y,
      z: POND.minZ + (row + 0.5) * cellD + (random() * 2 - 1) * 0.015,
    };
  });
  const bank = rowSlots(count, { center: { x: 0, y: 0.12, z: -2.1 }, spacing: 0.95 });
  return { swim, bank };
}
