/**
 * Where Koda goes next when nobody says: a random pick, but a smart one. Near
 * spots and spots with something to do come up more often, and the last few
 * are left out, so a walk never goes back and forth. A kit tool: the place
 * brings its own spots.
 */
export interface Outing {
  readonly id: string;
  readonly at: { x: number; z: number };
  /** How much there is to do here now: 1 = ordinary, 3 = three times as likely. */
  readonly pull: number;
}

/** From this far away a spot is half as likely. */
const HALF_WAY = 30;
/** How many of the last spots stay out of the draw. */
const REMEMBERED = 4;

export function createOutings(random: () => number = Math.random) {
  let recent: string[] = [];
  return {
    next<T extends Outing>(spots: readonly T[], from: { x: number; z: number }): T | null {
      const chance = (spot: T) => spot.pull / (1 + Math.hypot(spot.at.x - from.x, spot.at.z - from.z) / HALF_WAY);
      const open = spots.filter((spot) => spot.pull > 0);
      /* Few spots: forget the oldest first, but never go straight back to the last one. */
      let left: T[] = [];
      for (let keep = REMEMBERED; keep >= 1 && !left.length; keep--) {
        const out = new Set(recent.slice(-keep));
        left = open.filter((spot) => !out.has(spot.id));
      }
      if (!left.length) return null;
      let draw = random() * left.reduce((sum, spot) => sum + chance(spot), 0);
      const pick = left.find((spot) => (draw -= chance(spot)) < 0) ?? left[left.length - 1];
      recent = [...recent, pick.id].slice(-REMEMBERED);
      return pick;
    },
  };
}
