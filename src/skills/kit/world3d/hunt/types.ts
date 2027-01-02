import type { Object3D } from "three";
import type { Vec3 } from "../physics";
import type { FindKind } from "./finds";

/**
 * A hunt: friends hide in a place, each with a small part showing, and the
 * child finds them. Four kinds of data that do not know about each other:
 * things (what can hide), nooks (where), places (the scenery) and the spec of a
 * level (how many, how much shows). A new level is data; a new place is one file.
 */

export const THING_KINDS = ["turtle", "frog", "bird", "monkey", "snail", "rabbit"] as const;
export type ThingKind = (typeof THING_KINDS)[number];
/** Anything that can hide: the first friends, and everything in `finds.ts`. */
export type AnyKind = ThingKind | FindKind;

/** What the big places open, set by set, as the child levels up. */
export const SETS = {
  friends: THING_KINDS,
  animals: ["ladybug", "caterpillar", "crab", "fish", "duck", "mouse", "owl", "elephant", "tiger", "panda", "hedgehog"],
  fruit: ["mango", "coconut", "dragonfruit", "watermelon", "mangosteen", "rambutan", "pineapple", "papaya", "banana"],
  nature: ["leaf", "lotus", "pinecone", "egg", "nest", "feather", "shell"],
  explorer: ["hat", "boot", "backpack", "lamp", "compass", "binoculars", "bottle", "umbrella", "key", "bell"],
  treasure: ["ball", "kite", "teddy", "drum", "crown", "gem", "chest", "boat", "balloon", "rocket"],
} as const satisfies Record<string, readonly AnyKind[]>;
export type SetId = keyof typeof SETS;
export const SET_IDS = Object.keys(SETS) as SetId[];
export const ALL_KINDS: readonly AnyKind[] = SET_IDS.flatMap((id) => [...SETS[id]]);
/** A friend walks along with Koda; a thing goes in Koda's bag. */
export const isAlive = (kind: AnyKind): boolean => ([...SETS.friends, ...SETS.animals] as AnyKind[]).includes(kind);

/** The colours an animal can come in; the first is its usual one. Never yellow. */
export const TINTS: Partial<Record<AnyKind, readonly Tint[]>> = {
  bird: ["blue", "red", "green"],
  snail: ["pink", "blue", "purple"],
  rabbit: ["white", "pink", "brown"],
  fish: ["blue", "red", "green"],
  ball: ["red", "blue", "green"],
  balloon: ["red", "blue", "purple"],
  umbrella: ["pink", "blue", "green"],
  gem: ["purple", "red", "green"],
};
export type Tint = "blue" | "red" | "green" | "pink" | "purple" | "white" | "brown";

export interface Thing {
  kind: AnyKind;
  /** Only when the colour matters to the question. */
  tint?: Tint;
}
export const thingKey = (thing: Thing): string => (thing.tint ? `${thing.kind}-${thing.tint}` : thing.kind);

/** How a hidden thing shows itself: over the rim, past one side, or over a low plant. */
export type PeekWay = "up" | "left" | "right" | "behind";

export interface Nook {
  id: string;
  /** What hides the thing. Tapping it counts as tapping the thing. */
  cover: Object3D;
  /** Where the thing starts to show: the rim, the side, or the ground behind. */
  edge: Vec3;
  way: PeekWay;
  /** The biggest thing that fits without poking through. */
  room?: { w?: number; h?: number; d?: number };
}

/** How much of a thing may be seen, as a share of it: a lot, or only a clue. */
export type Show = "easy" | "hard";
export const SHOW_RANGE: Record<Show, readonly [number, number]> = { easy: [0.42, 0.68], hard: [0.2, 0.45] };

/** For each `kind@nook` that is fair on every screen: how far out the thing stands (0 to 1). Made by the fairness test. */
export type FairPairs = Record<Show, Readonly<Record<string, number>>>;

export interface HuntSpec {
  /** How many to find. */
  find: number;
  /** Others hiding too, that were not asked for. */
  decoys?: number;
  /** `colour`: each decoy is the same animal in another colour. */
  decoy?: "kind" | "colour";
  show: Show;
  /** The pictures show only the outline. */
  shadow?: boolean;
  /** The pictures turn over after a look, so the child must remember them. */
  remember?: boolean;
}

export interface Hidden {
  thing: Thing;
  nook: string;
  show: number;
  /** False for a decoy. */
  wanted: boolean;
}
