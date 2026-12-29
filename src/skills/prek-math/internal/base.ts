import type { Interest } from "../../../lib/interests";
import { growing, type Mixer } from "../../kit/early";
import { preferInterests, type Pace, type RoundQuestion } from "../../kit";

/* What questions are made of: the things, the pictures of them, and the words for them. */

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

export const SHAPES = ["circle", "square", "triangle", "rectangle"] as const;
export type Shape = (typeof SHAPES)[number];
/** The colours the tiles are painted in `scripts/prek-pictures`. */
export const PAINTS = ["red", "blue", "green", "purple", "orange"] as const;
export type Paint = (typeof PAINTS)[number];

/** Everyday things that look like a shape. */
export const ALIKE = { circle: "plate", square: "gift", triangle: "pizza", rectangle: "door" } as const satisfies Record<Shape, string>;

/** Few enough things that every sentence can be recorded by hand. */
export const EVERY_THINGS = ["dog", "cat", "apple", "ball", "car", "flower"] as const satisfies readonly Thing[];
export const PUT_THINGS = ["ball", "cup", "book", "apple"] as const satisfies readonly Thing[];
export const SEEK_THINGS = ["cat", "ball"] as const satisfies readonly Thing[];

/** Compare: the same thing in three sizes. `middle` is for closer, harder pairs. */
export const SIZES = ["small", "middle", "big"] as const;
export type Size = (typeof SIZES)[number];
/** What is compared, and the things that show it. Long and tall things have a picture for each size. */
export const COMPARED = {
  size: ["dog", "cat", "ball", "car", "hat", "fish"],
  length: ["pencil", "snake", "carrot"],
  height: ["tree", "tower", "flower"],
  width: ["door", "ladder", "sofa"],
  holds: ["cup", "bucket", "bowl"],
} as const;
export type Compared = keyof typeof COMPARED;
export type SizedThing = (typeof COMPARED)[Compared][number];
export const PLATE_FOODS = ["apple", "mango", "egg"] as const;
export type PlateFood = (typeof PLATE_FOODS)[number];

/** What happens to one thing, first to last. */
export const STORIES = [["egg", "egg-cracked", "chick"], ["apple", "apple-bitten", "apple-core"], ["flower-small", "flower-middle", "flower-big"]] as const;
/** What we see or do by day, and at night. */
export const TIMES = { day: ["sun", "bag", "kite"], night: ["moon", "star", "bed"] } as const;
/** Groups a small child would never argue with: no fish (is it food?) and no cup. */
export const KINDS = { animal: ["dog", "cat", "bird"], food: ["apple", "mango", "egg"], toy: ["ball", "car", "kite"] } as const;
export type Kind = keyof typeof KINDS;
/** Part 2: things with a clear solid shape, a line of friends, what is heavy or light, and money. */
export const SOLIDS = { sphere: ["orange"], cube: ["dice"], cylinder: ["can", "drum"], cone: ["party-hat", "ice-cream"] } as const;
export type Solid = keyof typeof SOLIDS;
export const FRIENDS = ["dog", "cat", "bird", "chick", "rabbit"] as const;
export const WEIGHTS = { heavy: ["elephant", "rock", "bag"], light: ["balloon", "flower", "chick"] } as const;
export const COINS = ["penny", "nickel", "dime", "quarter"] as const;
export const NOTES = ["100", "500", "1000"] as const;
/** Every single picture that has a name in `things`. */
export type Pic = Thing | PlateFood | (typeof STORIES)[number][number] | (typeof TIMES)[keyof typeof TIMES][number] | (typeof KINDS)[Kind][number]
  | (typeof SOLIDS)[Solid][number] | (typeof FRIENDS)[number] | (typeof WEIGHTS)[keyof typeof WEIGHTS][number] | (typeof COINS)[number];

/** One picture on screen. */
export type Art =
  | { kind: "thing"; thing: Pic }
  | { kind: "number"; n: number }
  /** A picture with no name of its own: a solid, a shape on paper, a note. */
  | { kind: "picture"; name: string }
  /** Things in lines of five, to count. */
  | { kind: "group"; food: Pic; count: number }
  /** A number over the same number of dots, or only the dots in trays of ten. */
  | { kind: "dots"; n: number }
  | { kind: "trays"; n: number }
  /** Friends side by side; `door` when they are waiting in line for it. */
  | { kind: "friends"; items: readonly Pic[]; door?: boolean }
  | { kind: "seesaw"; down: Pic; up: Pic }
  /** Some things, and how many more come (or, below zero, go). */
  | { kind: "sum"; thing: Pic; start: number; change: number }
  /** A pattern, with an empty place at the end. */
  | { kind: "row"; items: Art[] }
  | { kind: "tile"; shape: Shape; paint: Paint }
  | { kind: "alike"; shape: Shape }
  | { kind: "scene"; spot: Spot; thing: Pic }
  | { kind: "sized"; by: Compared; thing: SizedThing; size: Size }
  /** `turn` moves the food round the plate, so only the number can match. */
  | { kind: "plate"; food: PlateFood; count: number; turn: number };

/** A sentence from `locales/`; `words` are keys too, so each language uses its own. */
export interface Line { key: string; words?: Record<string, string> }

export interface EarlySetup {
  /** Fewest and most pictures (or pieces) on screen. */
  countRange?: [number, number];
  mode?: string;
  /** A practice lesson mixes several. */
  modes?: string[];
  practice?: boolean;
  /** Smallest and largest number a counting question may use. */
  numbers?: [number, number];
}

export const range = (setup: EarlySetup, least = 2): [number, number] => {
  const [a, b] = setup.countRange ?? [least, 4];
  const low = Math.min(4, Math.max(least, Math.round(a)));
  return [low, Math.min(4, Math.max(low, Math.round(b)))];
};

let made = 0;
export const nextId = (kind: string) => `${kind}-${(made += 1)}`;

export const pickThing = (mix: Mixer, key: string, from: readonly Thing[]): Thing => {
  const liked = preferInterests(info.filter((t) => from.includes(t.id)), (t) => t.interests, { random: mix.random, skillId: "prek-math" });
  return mix.pick(key, liked.map((t) => t.id));
};
export const except = <T>(all: readonly T[], one: T): T[] => all.filter((x) => x !== one);
export const thingLine = (key: string, thing: Thing): Line => ({ key, words: { thing: `things.${thing}` } });

/** What a choice is, for the learning log: the label and its words, so "big dog" is not "small dog". */
export const givenAs = (label: Line): string => [label.key, ...Object.values(label.words ?? {})].join(" ");
/** True once a round is under way or going well: time for closer pairs. */
export const closer = (index: number, pace: Pace) => pace > 0 || (pace === 0 && index > 2);

export interface Choice { id: string; label: Line; given: string; art: Art; right: boolean }
export interface TapQuestion extends RoundQuestion {
  line: Line;
  /** The picture to match, above the choices. */
  model?: { label: Line; art: Art };
  /** The place is the question: keep them in this order, on one line. */
  inOrder?: boolean;
  choices: Choice[];
}

export type TapDraft = Pick<TapQuestion, "line" | "model"> & { /** The labels of the choices, left to right, when the place is the question. */ inOrder?: readonly string[];  right: Tapped[]; others: Tapped[] };
export type Tapped = Pick<Choice, "label" | "art">;

export const thing = (id: Pic): Tapped => ({ label: { key: `things.${id}` }, art: { kind: "thing", thing: id } });
export const tile = (shape: Shape, paint: Paint): Tapped => ({ label: { key: "tile", words: { colour: `colours.${paint}`, shape: `shapeNames.${shape}` } }, art: { kind: "tile", shape, paint } });

export const solid = (shape: Solid, paint: Paint): Art => ({ kind: "picture", name: `${shape}-${paint}` });
export const digit = (n: number): Tapped => ({ label: { key: `count.${n}` }, art: { kind: "number", n } });
export const upTo = (lo: number, hi: number) => Array.from({ length: hi - lo + 1 }, (_, i) => lo + i);
/** A number to ask about: the small ones first, all of them as the round goes on. */
export const askNumber = (mix: Mixer, [lo, hi]: [number, number], index: number, pace: Pace) => mix.pick("ask-number", upTo(lo, growing([Math.min(hi, lo + 2), hi], index, pace)));

export const SPOTS = ["table-on", "table-under", "table-next", "box-in", "box-next"] as const;
/** Part 2. The cloud and the gift are solid: what is behind one is half hidden. */
export const FAR_SPOTS = { cloud: ["cloud-above", "cloud-below"], gift: ["gift-front", "gift-behind"] } as const;
export const SKY_THINGS = ["bird", "kite"] as const;
export type Spot = (typeof SPOTS)[number] | (typeof FAR_SPOTS)[keyof typeof FAR_SPOTS][number];

export const plate = (food: PlateFood, count: number, turn: number): Tapped =>
  ({ label: { key: "plate", words: { count: `numbers.${count}`, things: `many.${food}` } }, art: { kind: "plate", food, count, turn } });

/** One big among small ones, or one small among big ones. */
export function compare(by: Compared, mix: Mixer, count: number, near: boolean): TapDraft {
  const thing = mix.pick<SizedThing>(by, COMPARED[by]);
  const ask = mix.pick(`${by}-ask`, ["big", "small"] as const);
  const other = ask === "big" ? "small" : "big";
  const one = (word: "big" | "small", size: Size): Tapped => ({ label: { key: `${by}.${word}Name`, words: { thing: `things.${thing}` } }, art: { kind: "sized", by, thing, size } });
  return {
    line: { key: `${by}.${ask}`, words: { thing: `things.${thing}` } },
    right: [one(ask, ask)], others: Array.from({ length: count - 1 }, () => one(other, near ? "middle" : other)),
  };
}

export function where(mix: Mixer, count: number, spots: readonly Spot[], things: readonly Pic[] = SEEK_THINGS): TapDraft {
  const subject = mix.pick("seek", things, 1);
  const spot = mix.pick("spot", spots);
  const one = (s: Spot): Tapped => ({ label: { key: `where.${s}`, words: { thing: `things.${subject}` } }, art: { kind: "scene", spot: s, thing: subject } });
  return { line: one(spot).label, right: [one(spot)], others: mix.shuffle(except(spots, spot)).slice(0, count - 1).map(one) };
}

