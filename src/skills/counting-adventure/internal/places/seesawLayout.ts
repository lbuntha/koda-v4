import type { Vec3 } from "../../../kit/world3d/physics";
import type { SeesawStep } from "../../activities/setup";

export type Side = "left" | "right";
/** What the child can say: one side has more, or they are the same. */
export type CompareAnswer = Side | "same";

export interface Groups {
  left: number;
  right: number;
  /** The side that stands far apart (and so looks like more), when the question has one. */
  spread?: Side;
}

export interface SeesawLayout {
  left: Vec3[];
  right: Vec3[];
}

function shuffled<T>(items: T[], random: () => number): T[] {
  for (let i = items.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [items[i], items[j]] = [items[j], items[i]];
  }
  return items;
}
const pick = <T,>(items: readonly T[], random: () => number): T => items[Math.floor(random() * items.length)];

/** Which questions of one round have "the same" as their answer: one or two of them, never the first. */
export function planSame(steps: readonly SeesawStep[], random: () => number = Math.random): boolean[] {
  const later = shuffled(steps.map((_, i) => i).slice(1), random);
  const chosen = new Set(later.slice(0, random() < 0.5 ? 1 : 2));
  return steps.map((_, i) => chosen.has(i));
}

/** How many on each side. The group that stands far apart never has more: that is the trap. */
export function compareGroups(step: SeesawStep, same: boolean, random: () => number = Math.random): Groups {
  const [low, high] = step.size;
  const [near, far] = step.apart;
  if (same) {
    const n = low + Math.floor(random() * (high - low + 1));
    return { left: n, right: n, spread: step.spread ? pick(["left", "right"] as const, random) : undefined };
  }
  const all: [number, number][] = [];
  for (let few = low; few <= high; few++) for (let gap = near; gap <= far; gap++) if (few + gap <= high) all.push([few, few + gap]);
  if (!all.length) throw new RangeError(`compareGroups: no two groups ${near}–${far} apart in ${low}–${high}`);
  const [few, many] = pick(all, random);
  const fewer: Side = random() < 0.5 ? "left" : "right";
  return { left: fewer === "left" ? few : many, right: fewer === "left" ? many : few, spread: step.spread ? fewer : undefined };
}

export const answerOf = ({ left, right }: Groups): CompareAnswer => (left === right ? "same" : left > right ? "left" : "right");

/** Closest two bunnies ever stand: room for a small finger. */
export const MIN_GAP = 0.72;
/** Each side's patch of grass: its middle, and how far apart its nine places are. */
const PATCH = { x: 2.12, z: 1.15 };
const SPACING = { loose: { x: 1.15, z: 1.22 }, close: { x: 0.78, z: 0.95 }, spread: { x: 1.28, z: 1.25 } };
/** The middle row stands between the others, so nobody hides behind the one in front. */
const OFFSET = { loose: 0.3, close: 0.1, spread: 0 };
/** The nine places, middle first, corners last. */
const PLACES = [[0, 0], [-1, 0], [1, 0], [0, -1], [0, 1], [-1, -1], [1, 1], [1, -1], [-1, 1]] as const;

/** Where the bunnies stand: scattered on two patches, or one group far apart and the other close together. */
export function seesawLayout(left: number, right: number, spread: Side | undefined, random: () => number = Math.random): SeesawLayout {
  const patch = (count: number, side: Side): Vec3[] => {
    if (!Number.isInteger(count) || count < 1 || count > PLACES.length) throw new RangeError(`seesawLayout: cannot place ${count}`);
    const shape = !spread ? "loose" : spread === side ? "spread" : "close";
    const gap = SPACING[shape];
    const places = shape === "loose" ? shuffled([...PLACES], random) : shape === "spread" ? [...PLACES].reverse() : [...PLACES];
    const jitter = shape === "loose" ? 0.1 : 0.03;
    const nudge = () => (random() * 2 - 1) * jitter;
    const out = side === "left" ? -1 : 1; // away from the middle, so the two groups stay apart
    return places.slice(0, count).map(([x, z]) => ({ x: out * (PATCH.x + x * gap.x + (z === 0 ? OFFSET[shape] : 0)) + nudge(), y: 0, z: PATCH.z + z * gap.z + nudge() }));
  };
  return { left: patch(left, "left"), right: patch(right, "right") };
}
