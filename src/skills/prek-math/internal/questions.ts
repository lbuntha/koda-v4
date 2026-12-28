import type { Interest } from "../../../lib/interests";
import { createMixer, growing, type Mixer } from "../../kit/early";
import { preferInterests, type Pace, type RoundQuestion } from "../../kit";

/*
 * Every Pre-K Math question, made fresh each time: which thing, how many
 * choices, in what order and in which place. Nothing here draws or speaks.
 */

interface ThingInfo {
  id: string;
  kind: "animal" | "food" | "toy" | "nature";
  interests: readonly Interest[];
  /** Small enough to go in the toy box. */
  fits?: boolean;
}

/** Things a child of 3 knows by name. A new one needs a model in `scripts/prek-pictures` and a word in `locales/`. */
export const THINGS = [
  { id: "ball", kind: "toy", interests: ["shapes"], fits: true },
  { id: "cup", kind: "toy", interests: ["family"], fits: true },
  { id: "car", kind: "toy", interests: ["places"], fits: true },
  { id: "hat", kind: "toy", interests: ["family"], fits: true },
  { id: "book", kind: "toy", interests: ["drawing"], fits: true },
  { id: "apple", kind: "food", interests: ["food"], fits: true },
  { id: "mango", kind: "food", interests: ["food"], fits: true },
  { id: "dog", kind: "animal", interests: ["animals"] },
  { id: "cat", kind: "animal", interests: ["animals"] },
  { id: "fish", kind: "animal", interests: ["animals"] },
  { id: "bird", kind: "animal", interests: ["animals"] },
  { id: "flower", kind: "nature", interests: ["nature"] },
] as const satisfies readonly ThingInfo[];
export type Thing = (typeof THINGS)[number]["id"];

const info: readonly (ThingInfo & { id: Thing })[] = THINGS;
export const BOX_THINGS: readonly Thing[] = info.filter((t) => t.fits).map((t) => t.id);

export const SHAPES = ["circle", "square"] as const;
export type Shape = (typeof SHAPES)[number];
export const PAINTS = ["#f43f5e", "#38bdf8", "#34d399", "#a78bfa", "#fb923c"] as const;

export interface EarlySetup {
  /** Fewest and most pictures (or pieces) on screen. */
  countRange?: [number, number];
  practice?: boolean;
}
export const DEFAULT_COUNT: [number, number] = [2, 4];

const range = (setup: EarlySetup): [number, number] => {
  const [a, b] = setup.countRange ?? DEFAULT_COUNT;
  const least = Math.min(4, Math.max(2, Math.round(a)));
  return [least, Math.min(4, Math.max(least, Math.round(b)))];
};

let made = 0;
const nextId = (kind: string) => `${kind}-${(made += 1)}`;

const pickThing = (mix: Mixer, key: string, from: readonly Thing[]): Thing => {
  const liked = preferInterests(info.filter((t) => from.includes(t.id)), (t) => t.interests, { random: mix.random, skillId: "prek-math" });
  return mix.pick(key, liked.map((t) => t.id));
};

export interface SameQuestion extends RoundQuestion { target: Thing; choices: Thing[] }

export function sameQuestion(setup: EarlySetup, index: number, pace: Pace = 0, mix: Mixer = mixers.same): SameQuestion {
  const target = pickThing(mix, "target", info.map((t) => t.id));
  const kind = info.find((t) => t.id === target)!.kind;
  const others = mix.shuffle(info.filter((t) => t.id !== target));
  // Easier: things of another kind. Harder: a cat among dogs and birds.
  const order = pace > 0
    ? [...others.filter((t) => t.kind === kind), ...others.filter((t) => t.kind !== kind)]
    : [...others.filter((t) => t.kind !== kind), ...others.filter((t) => t.kind === kind)];
  const count = growing(range(setup), index, pace);
  const choices = mix.shuffle([target, ...order.slice(0, count - 1).map((t) => t.id)]);
  return { id: nextId("same"), taskKind: "match_same", expected: target, itemCount: count, target, choices };
}

export interface Piece { shape: Shape; paint: string; size: number }
export interface SortQuestion extends RoundQuestion { pieces: Piece[] }

export function sortQuestion(setup: EarlySetup, index: number, pace: Pace = 0, mix: Mixer = mixers.sort): SortQuestion {
  const count = growing(range(setup), index, pace);
  // One of each first, so every question has both shapes; then mixed up.
  const shapes = mix.shuffle([...SHAPES, ...Array.from({ length: count - SHAPES.length }, () => SHAPES[Math.floor(mix.random() * SHAPES.length)])]);
  const paints = mix.shuffle(PAINTS);
  const pieces = shapes.map((shape, i) => ({ shape, paint: paints[i % paints.length], size: 76 + Math.floor(mix.random() * 4) * 12 }));
  return { id: nextId("sort"), taskKind: "sort_shape", expected: shapes.join(","), itemCount: count, pieces };
}

export type Way = "in" | "out";
export interface PlaceQuestion extends RoundQuestion { way: Way; target: Thing; things: Thing[] }

export const WAYS: readonly Way[] = ["in", "out"];

export function placeQuestion(setup: EarlySetup & { firstWay?: Way }, index: number, pace: Pace = 0, mix: Mixer = mixers.place): PlaceQuestion {
  // The first two questions are one of each, in either order; later ones are a surprise.
  const first = setup.firstWay ?? "in";
  const way = index === 1 ? first : index === 2 ? (first === "in" ? "out" : "in") : WAYS[Math.floor(mix.random() * 2)];
  const target = pickThing(mix, "target", BOX_THINGS);
  const count = growing(range(setup), index, pace);
  const others = mix.shuffle(BOX_THINGS.filter((id) => id !== target)).slice(0, count - 1);
  return { id: nextId("place"), taskKind: way === "in" ? "put_inside" : "take_outside", expected: target, itemCount: count, way, target, things: mix.shuffle([target, ...others]) };
}

/** Kept between rounds, so playing again asks about different things. */
const mixers = { same: createMixer(), sort: createMixer(), place: createMixer() };
