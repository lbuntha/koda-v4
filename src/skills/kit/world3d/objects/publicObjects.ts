import type { Seat } from "../activities/activities";

/**
 * Things in a public space that a child can use, not only walk past (SC4).
 *
 * Objects are data: a map lists where its benches, signs, gardens and
 * playgrounds stand, and this module says what each kind does and what it may
 * ever count for. Any world with a Koda can use them, and a future Activity
 * Studio adds objects by adding data.
 *
 * The credit rule is the point. Resting and playing are free and count for
 * nothing; reading a sign leaves only a private "discovered" mark. No object
 * gives coins, XP, study minutes or a plan step: those come from real lessons.
 */
export type PublicObjectKind = "bench" | "sign" | "garden" | "playground";

/** What the child does there. */
export type ObjectAction = "rest" | "discover" | "practice" | "play";

/** The most an object can ever count for. There is deliberately no "coins" or "xp". */
export type ObjectCredit = "none" | "discovered";

export const OBJECT_RULES: Readonly<Record<PublicObjectKind, { action: ObjectAction; credit: ObjectCredit }>> = {
  bench: { action: "rest", credit: "none" },
  sign: { action: "discover", credit: "discovered" },
  garden: { action: "practice", credit: "none" },
  playground: { action: "play", credit: "none" },
};

export interface PublicObject {
  /** Stable within a map: `bench-0`, `sign-2`… */
  id: string;
  kind: PublicObjectKind;
  at: { x: number; z: number };
  /** For a bench: where Koda sits and which way a seated Koda faces. */
  seat?: Seat;
  /** For anything Koda looks at (a sign): where Koda stands, and the way Koda then faces. */
  stand?: { x: number; y: number; z: number };
  facing?: number;
  /** How far from its middle Koda stops to use it: a signpost is close, a flower bed wide. */
  reach?: number;
  /** For a playground: stepping stones to hop across, in order (`y` = the stone's top). */
  stones?: readonly { x: number; y: number; z: number }[];
}

/** What Koda can do at a playground. Fun only: OBJECT_RULES.playground pays nothing. */
export type PlayMove = "hop" | "dance" | "spin";
export const PLAY_MOVES: readonly PlayMove[] = ["hop", "dance", "spin"];

/** Stepping stones for a playground, in an easy zig-zag across its pad. */
export const PLAYGROUND_STONES: readonly [dx: number, dz: number][] = [[-2, 0.9], [-0.7, -0.5], [0.7, 0.5], [2, -0.9]];
export const STONE_HEIGHT = 0.22;

/** The pick id a world uses for an object, so a tap can tell objects from places. */
export const objectPickId = (object: Pick<PublicObject, "id">) => `object:${object.id}`;

/** The object a pick id names, or undefined for anything else. */
export function pickedObject(id: string, objects: readonly PublicObject[]): PublicObject | undefined {
  if (!id.startsWith("object:")) return undefined;
  return objects.find((object) => objectPickId(object) === id);
}

/**
 * A bench whose backrest stands `back` metres along +z from its centre: Koda
 * sits on the middle of the seat facing away from the backrest, after backing
 * onto it from a clear spot in front.
 */
export function benchSeat(x: number, z: number, opts: { height?: number; back?: number } = {}): Seat {
  const height = opts.height ?? 0.54;
  const facing = (opts.back ?? 1) > 0 ? Math.PI : 0;
  const front = Math.cos(facing);
  return {
    at: { x, y: height, z },
    facing,
    approach: { x, y: 0, z: z + front * 0.95 },
  };
}
