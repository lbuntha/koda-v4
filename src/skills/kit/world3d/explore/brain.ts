import type { Pace } from "../../round/pace";
import { shuffled } from "../hunt/deal";
import { SETS, TINTS, type AnyKind, type Hidden, type SetId, type Thing } from "../hunt/types";
import type { ExploreMap, Spot } from "./types";

/**
 * Who hides where in a big place, and when Koda helps. Rules, not AI: it works
 * offline, and a test can read every choice. It sends the child somewhere new,
 * a little further after quick finds and nearer after misses.
 */
export interface ExploreSpec {
  /** What the child gets to go by: `sound` is its call, `part` a close look at one bit of it, `map` the picture and where somebody hides. */
  clue: "picture" | "colour" | "shadow" | "sound" | "part" | "map";
  /** Others hiding too, before the pace changes it. */
  decoys: number;
  /** A clock runs: in time earns a star, and late brings help, never a loss. */
  timed?: boolean;
}

export interface DealInput {
  map: ExploreMap;
  spec: ExploreSpec;
  pace: Pace;
  /** What may hide: the first set is this level's own, and the friend to find comes from it. */
  sets: readonly SetId[];
  /** How far Koda walks to a spot from where Koda is now. */
  walk(spot: Spot): number;
  /** How often each zone has been visited. */
  visits: ReadonlyMap<string, number>;
  /** Spots used last time. */
  recent: ReadonlySet<string>;
  /** Animals already walking with Koda. */
  found: ReadonlySet<AnyKind>;
  /** The same friend hides again, somewhere near: the child walked away from it. */
  again?: Thing;
  random(): number;
}

/** The walk to the friend: easier, usual, harder. */
export const WALK: Record<Pace, readonly [near: number, far: number]> = { [-1]: [4, 9], 0: [8, 16], 1: [13, 30] };

/** Nobody hides nearer to Koda than this. */
const BESIDE = 5;

/** How good a spot is for the friend to find: the right walk, somewhere new, not where it was. */
export function spotScore(spot: Spot, { pace, walk, visits, recent }: Pick<DealInput, "pace" | "walk" | "visits" | "recent">): number {
  const d = walk(spot);
  const [near, far] = WALK[pace];
  const off = d < near ? near - d : d > far ? d - far : 0;
  return -off - 2.5 * Math.min(3, visits.get(spot.zone) ?? 0) - (recent.has(spot.id) ? 6 : 0);
}

/** The friend to find first, then the others. */
export function dealExplore(input: DealInput): Hidden[] {
  const { map, spec, pace, found, random } = input;
  const colour = spec.clue === "colour";
  const able = input.again ? [input.again.kind] : shuffled<AnyKind>(SETS[input.sets[0]], random).filter((kind) => !colour || (TINTS[kind]?.length ?? 0) > 1);
  if (!able.length) throw new Error(`Nothing in "${input.sets[0]}" comes in more than one colour`);
  // Somebody new, while there is anybody new.
  const fresh = able.filter((kind) => !found.has(kind));
  const kinds = fresh.length ? fresh : able;
  // Never right beside Koda: there is always something to look for.
  const away = map.spots.filter((spot) => input.walk(spot) > BESIDE);
  const scored = away.map((spot) => ({ spot, score: spotScore(spot, input) + random() * 3 })).sort((a, b) => b.score - a.score);
  const goal = kinds.flatMap((kind) => scored.filter(({ spot }) => spot.fits[kind]).slice(0, 1).map((best) => ({ kind, ...best }))).sort((a, b) => b.score - a.score)[0];
  const tints = shuffled(TINTS[goal.kind] ?? [], random).sort((a, b) => Number(b === input.again?.tint) - Number(a === input.again?.tint));
  const first: Thing = colour ? { kind: goal.kind, tint: tints[0] } : { kind: goal.kind };
  const hunt: Hidden[] = [{ thing: first, nook: goal.spot.id, show: goal.spot.fits[goal.kind]!, wanted: true }];

  /* The others: some on the way, never beside the friend, one in each spot. */
  const many = Math.max(1, Math.min(5, spec.decoys + pace));
  const others: Thing[] = colour ? tints.slice(1).map((tint) => ({ kind: goal.kind, tint })) : input.sets.flatMap<AnyKind>((id) => [...SETS[id]]).filter((kind) => kind !== goal.kind && !found.has(kind)).map((kind) => ({ kind }));
  const way = input.walk(goal.spot);
  const places = shuffled(away, random).sort((a, b) => Number(input.walk(a) > way) - Number(input.walk(b) > way));
  for (const thing of shuffled(others, random).slice(0, many)) {
    const spot = places.find((s) => s.fits[thing.kind] && hunt.every((h) => {
      const taken = map.spots.find(({ id }) => id === h.nook)!;
      return Math.hypot(taken.x - s.x, taken.z - s.z) > 3;
    }));
    if (spot) hunt.push({ thing, nook: spot.id, show: spot.fits[thing.kind]!, wanted: false });
  }
  return hunt;
}

/** Seconds on the clock: time to walk there and look about, a little more after misses and less after quick finds. */
export const timeFor = (walk: number, pace: Pace): number => Math.round((16 + walk * 0.95) * (pace > 0 ? 0.85 : pace < 0 ? 1.3 : 1));

/** 0 on the way · 1 Koda points and the friend calls · 2 Koda goes part of the way · 3 Koda goes there. */
export type Help = 0 | 1 | 2 | 3;

/**
 * Is the child lost? Getting nearer than ever before, or looking in a new
 * spot, is progress and starts the wait again; each help waits for the last
 * one to have had its time.
 */
export function createCompass(wait: number) {
  let nearest = Infinity;
  let still = 0;
  let given: Help = 0;
  return {
    /** Every frame: how far the friend is now. Answers a help once, when it is time. */
    step(dt: number, distance: number): Help {
      if (distance < nearest - 0.5) {
        nearest = distance;
        still = 0;
      } else still += dt;
      if (still < wait) return 0;
      return this.help();
    },
    /** The child asked: the next help, now. */
    help(): Help {
      still = 0;
      given = Math.min(3, given + 1) as Help;
      return given;
    },
    /** The child looked somewhere: that is work, not being lost. */
    looked() {
      still = 0;
    },
  };
}
