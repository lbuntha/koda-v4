import type { Vec3 } from "../../../kit/world3d/physics";
import { rowSlots } from "../../../kit/world3d/pictures/row";
import { crownFront, type TreeSpec } from "../../../kit/world3d/props/fruitTree";

export interface Mango {
  at: Vec3;
  /** Which tree it hangs on. */
  tree: number;
  /** Leaves half cover it until its tree is shaken (or it is picked). */
  hidden: boolean;
}

export interface OrchardLayout {
  trees: TreeSpec[];
  mangoes: Mango[];
  /** Where the mangoes stand on the table at the end, in picking order. */
  row: Vec3[];
}

const tree = (x: number, radius: number): TreeSpec => ({ x, z: -0.9, crownY: 3.55, radius });
const ORCHARDS: Record<1 | 2 | 3, TreeSpec[]> = {
  1: [tree(0, 1.9)],
  2: [tree(-1.95, 1.55), tree(1.95, 1.55)],
  3: [tree(-2.9, 1.3), tree(0, 1.45), tree(2.9, 1.3)],
};
/** The market table, where the basket is set down and the mangoes line up. */
export const TABLE = { x: 0, y: 0.56, z: 2.55, width: 6.2, depth: 0.95 } as const;
export const MANGO_R = 0.27;
/** Most one tree can hold with room for a small finger between mangoes. */
const PER_TREE = 6;
const MIN_GAP = 0.9;

function shuffled<T>(items: T[], random: () => number): T[] {
  for (let i = items.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [items[i], items[j]] = [items[j], items[i]];
  }
  return items;
}

/**
 * `count` mangoes spread over the trees, as evenly as they go. On each tree
 * they hang in a loose ring (one in the middle when there are many), turned and
 * nudged at random but always at least MIN_GAP apart.
 */
export function orchardLayout(count: number, trees: 1 | 2 | 3, hidden = 0, random: () => number = Math.random): OrchardLayout {
  if (!Number.isInteger(count) || count < trees || count > trees * PER_TREE) {
    throw new RangeError(`orchardLayout: ${trees} tree(s) cannot hold ${count} mangoes`);
  }
  const specs = ORCHARDS[trees];
  const perTree = specs.map(() => Math.floor(count / trees));
  for (const i of shuffled(specs.map((_, k) => k), random).slice(0, count % trees)) perTree[i] += 1;

  const mangoes: Mango[] = [];
  specs.forEach((spec, t) => {
    const n = perTree[t];
    const inRing = n === 1 ? 0 : n > 5 ? n - 1 : n;
    const a = spec.radius * 0.68;
    const b = spec.radius * 0.6;
    const turn = random() * Math.PI * 2;
    const spots = Array.from({ length: inRing }, (_, i) => {
      const angle = turn + (i / inRing) * Math.PI * 2;
      return { dx: Math.cos(angle) * a, dy: Math.sin(angle) * b };
    });
    if (inRing < n) spots.push({ dx: 0, dy: 0 });
    for (const s of spots) {
      const nudge = () => (random() * 2 - 1) * 0.04;
      mangoes.push({ at: crownFront(spec, s.dx + nudge(), s.dy + nudge()), tree: t, hidden: false });
    }
  });
  for (const i of shuffled(mangoes.map((_, k) => k), random).slice(0, Math.min(hidden, count - 1))) mangoes[i].hidden = true;

  const row = rowSlots(count, { center: { x: 0.62, y: TABLE.y + MANGO_R, z: TABLE.z }, spacing: 0.58 });
  return { trees: specs, mangoes, row };
}

/** Three numbers to choose from, smallest first, the right one anywhere among them. */
export function answerChoices(count: number, random: () => number = Math.random): number[] {
  const first = Math.max(1, count - Math.floor(random() * 3));
  return [first, first + 1, first + 2];
}

export { MIN_GAP };
