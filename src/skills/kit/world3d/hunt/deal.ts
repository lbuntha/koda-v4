import { THING_KINDS, TINTS, type FairPairs, type Hidden, type HuntSpec, type Thing, type AnyKind, type Tint } from "./types";

export const shuffled = <T>(list: readonly T[], random: () => number): T[] => {
  const out = [...list];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
};

/** Who hides this time, wanted ones first. */
function cast(spec: HuntSpec, random: () => number): { thing: Thing; wanted: boolean }[] {
  const decoys = spec.decoys ?? 0;
  if (spec.decoy !== "colour") {
    return shuffled(THING_KINDS, random)
      .slice(0, spec.find + decoys)
      .map((kind, i) => ({ thing: { kind }, wanted: i < spec.find }));
  }
  const kinds = shuffled(THING_KINDS.filter((kind) => TINTS[kind]), random).slice(0, spec.find);
  const tints = kinds.map((kind) => shuffled(TINTS[kind] as readonly Tint[], random));
  return [
    ...kinds.map((kind, i) => ({ thing: { kind, tint: tints[i][0] }, wanted: true })),
    ...kinds.slice(0, decoys).map((kind, i) => ({ thing: { kind, tint: tints[i][1] }, wanted: false })),
  ];
}

/** Gives every thing its own fair nook, or null when this cast cannot all hide. */
function seat(things: { thing: Thing; wanted: boolean }[], pairs: Readonly<Record<string, number>>, last: ReadonlyMap<AnyKind, string> | null, random: () => number): Hidden[] | null {
  const nooks = [...new Set(Object.keys(pairs).map((pair) => pair.split("@")[1]))];
  const go = (i: number, used: ReadonlySet<string>): Hidden[] | null => {
    if (i === things.length) return [];
    const { thing, wanted } = things[i];
    for (const nook of shuffled(nooks, random)) {
      const show = pairs[`${thing.kind}@${nook}`];
      if (show === undefined || used.has(nook) || last?.get(thing.kind) === nook) continue;
      const rest = go(i + 1, new Set(used).add(nook));
      if (rest) return [{ thing, nook, show, wanted }, ...rest];
    }
    return null;
  };
  return go(0, new Set());
}

const TRIES = 24;

/**
 * Deals one hunt: who hides where. Random every time, but only from pairs
 * measured to be fair, and not where the same animal hid last time if it can
 * be helped. Pure: the same `random` gives the same hunt on every device.
 */
export function dealHunt(spec: HuntSpec, fair: FairPairs, random: () => number = Math.random, last: ReadonlyMap<AnyKind, string> = new Map()): Hidden[] {
  for (const avoid of [last, null]) {
    for (let i = 0; i < TRIES; i++) {
      const hunt = seat(cast(spec, random), fair[spec.show], avoid, random);
      if (hunt) return hunt;
    }
  }
  throw new Error(`No fair hunt for ${JSON.stringify(spec)}: the place needs more nooks`);
}
