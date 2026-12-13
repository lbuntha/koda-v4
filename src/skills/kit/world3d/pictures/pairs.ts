import type { Vec3 } from "../physics";
import { rowSlots } from "./row";

export interface PairSlots {
  /** Two lines, in order; number i of one stands straight across from number i of the other. */
  back: Vec3[];
  front: Vec3[];
  /** How many have a partner. */
  pairs: number;
  /** The ones with no partner: which line, from which place on. null = both lines are the same. */
  leftover: { line: "back" | "front"; from: number; count: number } | null;
}

/**
 * The matching picture: two groups in two lines, one to one. Whoever has no
 * partner is what one group has more than the other. `gap` is between the lines,
 * `center` the middle of the whole picture.
 */
export function pairSlots(back: number, front: number, opts: { center: Vec3; spacing: number; gap: number }): PairSlots {
  const longest = Math.max(back, front);
  const line = (count: number, z: number) => {
    if (!Number.isInteger(count) || count < 0) throw new RangeError(`pairSlots: bad count ${count}`);
    return rowSlots(longest, { center: { ...opts.center, z }, spacing: opts.spacing, maxPerRow: Math.max(1, longest) }).slice(0, count);
  };
  const pairs = Math.min(back, front);
  return {
    back: line(back, opts.center.z - opts.gap / 2),
    front: line(front, opts.center.z + opts.gap / 2),
    pairs,
    leftover: back === front ? null : { line: back > front ? "back" : "front", from: pairs, count: longest - pairs },
  };
}
