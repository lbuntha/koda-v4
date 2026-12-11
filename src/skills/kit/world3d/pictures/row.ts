import type { Vec3 } from "../physics";

/**
 * The row picture: where counted things stand, in counting order, left to right.
 * Wraps into rows of `maxPerRow` (default 10, a ten-strip), each next row behind
 * the last (−z) and left-aligned with the first.
 */
export function rowSlots(
  count: number,
  opts: { center: Vec3; spacing: number; maxPerRow?: number; rowGap?: number },
): Vec3[] {
  if (!Number.isInteger(count) || count < 0) throw new RangeError(`rowSlots: bad count ${count}`);
  const perRow = opts.maxPerRow ?? 10;
  const gap = opts.rowGap ?? opts.spacing;
  const firstRow = Math.min(count, perRow);
  const left = opts.center.x - ((firstRow - 1) * opts.spacing) / 2;
  return Array.from({ length: count }, (_, i) => ({
    x: left + (i % perRow) * opts.spacing,
    y: opts.center.y,
    z: opts.center.z - Math.floor(i / perRow) * gap,
  }));
}
