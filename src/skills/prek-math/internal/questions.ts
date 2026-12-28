import type { Interest } from "../../../lib/interests";
import { createMixer, growing, type Mixer } from "../../kit/early";
import { modeAt, preferInterests, type Pace, type RoundQuestion } from "../../kit";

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

/** One picture on screen. */
export type Art =
  | { kind: "thing"; thing: Thing }
  | { kind: "tile"; shape: Shape; paint: Paint }
  | { kind: "alike"; shape: Shape }
  | { kind: "scene"; spot: Spot; thing: Thing };

/** A sentence from `locales/`; `words` are keys too, so each language uses its own. */
export interface Line { key: string; words?: Record<string, string> }

export interface EarlySetup {
  /** Fewest and most pictures (or pieces) on screen. */
  countRange?: [number, number];
  mode?: string;
  /** A practice lesson mixes several. */
  modes?: string[];
  practice?: boolean;
}

const range = (setup: EarlySetup, least = 2): [number, number] => {
  const [a, b] = setup.countRange ?? [least, 4];
  const low = Math.min(4, Math.max(least, Math.round(a)));
  return [low, Math.min(4, Math.max(low, Math.round(b)))];
};

let made = 0;
const nextId = (kind: string) => `${kind}-${(made += 1)}`;

const pickThing = (mix: Mixer, key: string, from: readonly Thing[]): Thing => {
  const liked = preferInterests(info.filter((t) => from.includes(t.id)), (t) => t.interests, { random: mix.random, skillId: "prek-math" });
  return mix.pick(key, liked.map((t) => t.id));
};
const except = <T>(all: readonly T[], one: T): T[] => all.filter((x) => x !== one);
const thingLine = (key: string, thing: Thing): Line => ({ key, words: { thing: `things.${thing}` } });

/* ---------- tap ---------- */

export interface Choice { id: string; label: Line; art: Art; right: boolean }
export interface TapQuestion extends RoundQuestion {
  line: Line;
  /** The picture to match, above the choices. */
  model?: { label: Line; art: Art };
  choices: Choice[];
}

type TapDraft = Pick<TapQuestion, "line" | "model"> & { right: Omit<Choice, "id" | "right">[]; others: Omit<Choice, "id" | "right">[] };
type Tapped = Omit<Choice, "id" | "right">;

const thing = (id: Thing): Tapped => ({ label: { key: `things.${id}` }, art: { kind: "thing", thing: id } });
const tile = (shape: Shape, paint: Paint): Tapped => ({ label: { key: "tile", words: { colour: `colours.${paint}`, shape: `shapeNames.${shape}` } }, art: { kind: "tile", shape, paint } });

/** Every way of asking "tap the right one". `count` is how many pictures there will be. */
const TAPS = {
  /** The one that matches the big picture. */
  same(mix, count, pace) {
    const target = pickThing(mix, "same", info.map((t) => t.id));
    const kind = info.find((t) => t.id === target)!.kind;
    const others = mix.shuffle(info.filter((t) => t.id !== target));
    const alike = others.filter((t) => t.kind === kind);
    const unlike = others.filter((t) => t.kind !== kind);
    // Easier: things of another kind. Harder: a cat among dogs and birds.
    return { line: thingLine("same.find", target), model: thing(target), right: [thing(target)], others: (pace > 0 ? [...alike, ...unlike] : [...unlike, ...alike]).slice(0, count - 1).map((t) => thing(t.id)) };
  },
  /** All the same but one. */
  different(mix, count) {
    const odd = pickThing(mix, "different", info.map((t) => t.id));
    const rest = mix.pick("rest", except(info.map((t) => t.id), odd));
    return { line: { key: "different" }, right: [thing(odd)], others: Array.from({ length: count - 1 }, () => thing(rest)) };
  },
  /** Every dog, not only the first one. */
  every(mix, count) {
    const target = pickThing(mix, "every", EVERY_THINGS);
    const many = count > 3 ? 2 + Math.floor(mix.random() * 2) : 2;
    return { line: thingLine("every", target), right: Array.from({ length: many }, () => thing(target)), others: mix.shuffle(except(info.map((t) => t.id), target)).slice(0, count - many).map(thing) };
  },
  /** The same colour on another shape. */
  "same-colour"(mix, count) {
    const paint = mix.pick("same-colour", PAINTS);
    const [shape, ...shapes] = mix.shuffle(SHAPES);
    return { line: { key: "sameColour" }, model: tile(shape, paint), right: [tile(shapes[0], paint)], others: mix.shuffle(except(PAINTS, paint)).slice(0, count - 1).map((p, i) => tile(shapes[(i + 1) % shapes.length], p)) };
  },
  colour(mix, count) {
    const paint = mix.pick("colour", PAINTS);
    // One shape for all of them, so only the colour can be the answer.
    const shape = mix.pick("colour-shape", SHAPES);
    return { line: { key: "colour", words: { colour: `colours.${paint}` } }, right: [tile(shape, paint)], others: mix.shuffle(except(PAINTS, paint)).slice(0, count - 1).map((p) => tile(shape, p)) };
  },
  shape(mix, count) {
    const shape = mix.pick("shape", SHAPES);
    const paints = mix.shuffle(PAINTS);
    return { line: { key: "shape", words: { shape: `shapeNames.${shape}` } }, right: [tile(shape, paints[0])], others: mix.shuffle(except(SHAPES, shape)).slice(0, count - 1).map((s, i) => tile(s, paints[i + 1])) };
  },
  /** A plate is round like a circle. */
  alike(mix, count) {
    const shape = mix.pick("alike", SHAPES);
    const one = (s: Shape): Tapped => ({ label: { key: `alike.${ALIKE[s]}` }, art: { kind: "alike", shape: s } });
    return { line: { key: "looksLike", words: { shape: `shapeNames.${shape}` } }, model: tile(shape, mix.pick("paint", PAINTS)), right: [one(shape)], others: mix.shuffle(except(SHAPES, shape)).slice(0, count - 1).map(one) };
  },
  "where-table": (mix, count) => where(mix, count, ["table-on", "table-under", "table-next"]),
  where: (mix, count) => where(mix, count, SPOTS),
} satisfies Record<string, (mix: Mixer, count: number, pace: Pace) => TapDraft>;
export type TapMode = keyof typeof TAPS;
/** `different` needs two the same before one can be different; `every` needs something to leave out. */
const LEAST: Partial<Record<TapMode, number>> = { different: 3, every: 3 };
/** Kinds of question with fewer pictures to choose from. */
const MOST: Partial<Record<TapMode, number>> = { "where-table": 3 };

export const SPOTS = ["table-on", "table-under", "table-next", "box-in", "box-next"] as const;
export type Spot = (typeof SPOTS)[number];

function where(mix: Mixer, count: number, spots: readonly Spot[]): TapDraft {
  const subject = mix.pick("seek", SEEK_THINGS, 1);
  const spot = mix.pick("spot", spots);
  const one = (s: Spot): Tapped => ({ label: { key: `where.${s}`, words: { thing: `things.${subject}` } }, art: { kind: "scene", spot: s, thing: subject } });
  return { line: one(spot).label, right: [one(spot)], others: mix.shuffle(except(spots, spot)).slice(0, count - 1).map(one) };
}

export function tapQuestion(setup: EarlySetup, index: number, pace: Pace = 0, mix: Mixer = mixers.tap): TapQuestion {
  const asked = modeAt(setup, index, "same");
  const mode: TapMode = asked in TAPS ? asked as TapMode : "same";
  const count = Math.min(MOST[mode] ?? 4, growing(range(setup, LEAST[mode]), index, pace));
  const { line, model, right, others }: TapDraft = TAPS[mode](mix, count, pace);
  const choices = mix.shuffle([...right.map((c) => ({ ...c, right: true })), ...others.map((c) => ({ ...c, right: false }))])
    .map((c, i) => ({ ...c, id: `choice-${i}` }));
  return { id: nextId(mode), taskKind: `tap_${mode}`, expected: right.map((c) => c.label.words?.thing ?? c.label.key).join(","), itemCount: choices.length, line, model, choices };
}

/* ---------- sort ---------- */

export interface Piece { art: Art; label: Line; bin: string; size: number }
export interface Bin { id: string; label: Line; look: { kind: "hole"; shape: Shape } | { kind: "colour"; paint: Paint } | { kind: "thing"; thing: Thing } }
export interface SortQuestion extends RoundQuestion { line: Line; bins: Bin[]; pieces: Piece[] }

const someSize = (mix: Mixer) => 88 + Math.floor(mix.random() * 4) * 12;

/** Which boxes there are, and how to make a piece for one of them. */
const SORTS = {
  shape: (mix) => shapeSort(mix, ["circle", "square"]),
  "three-shapes": (mix) => shapeSort(mix, ["circle", "square", "triangle"]),
  colour(mix) {
    const paints = mix.shuffle(PAINTS).slice(0, 2);
    return {
      line: { key: "sort.colour" },
      bins: paints.map((paint) => ({ id: paint, label: { key: `colours.${paint}` }, look: { kind: "colour", paint } })),
      // Different shapes on purpose: only the colour says where it goes.
      piece: (bin) => ({ bin, size: someSize(mix), label: { key: `colours.${bin}` }, art: { kind: "tile", shape: mix.pick("sort-shape", SHAPES), paint: bin as Paint } }),
    };
  },
  pairs(mix) {
    const [a, b] = [pickThing(mix, "pairs", info.map((t) => t.id)), pickThing(mix, "pairs", info.map((t) => t.id))];
    return {
      line: { key: "sort.pairs" },
      bins: mix.shuffle([a, b]).map((id) => ({ id, label: { key: `things.${id}` }, look: { kind: "thing", thing: id } })),
      piece: (bin) => ({ bin, size: 100, label: { key: `things.${bin}` }, art: { kind: "thing", thing: bin as Thing } }),
    };
  },
} satisfies Record<string, (mix: Mixer) => SortDraft>;
export type SortMode = keyof typeof SORTS;
interface SortDraft { line: Line; bins: Bin[]; piece(bin: string): Piece }

function shapeSort(mix: Mixer, shapes: readonly Shape[]): SortDraft {
  const paints = mix.shuffle(PAINTS);
  let used = 0;
  return {
    line: { key: "sort.put" },
    bins: shapes.map((shape) => ({ id: shape, label: { key: `shapes.${shape}` }, look: { kind: "hole", shape } })),
    piece: (bin) => ({ bin, size: someSize(mix), label: { key: `shapes.${bin}` }, art: { kind: "tile", shape: bin as Shape, paint: paints[(used += 1) % paints.length] } }),
  };
}

export function sortQuestion(setup: EarlySetup, index: number, pace: Pace = 0, mix: Mixer = mixers.sort): SortQuestion {
  const asked = modeAt(setup, index, "shape");
  const mode: SortMode = asked in SORTS ? asked as SortMode : "shape";
  const { line, bins, piece }: SortDraft = SORTS[mode](mix);
  const count = Math.max(bins.length, growing(range(setup), index, pace));
  // One for each box first, so none stays empty; then mixed up.
  const order = mix.shuffle([...bins.map((b) => b.id), ...Array.from({ length: count - bins.length }, () => bins[Math.floor(mix.random() * bins.length)].id)]);
  return { id: nextId("sort"), taskKind: `sort_${mode}`, expected: order.join(","), itemCount: count, line, bins, pieces: order.map(piece) };
}

/* ---------- place ---------- */

/** Where things can be put, two places at a time. */
export const SETS = {
  box: { places: ["in", "out"], things: BOX_THINGS },
  table: { places: ["on", "under"], things: PUT_THINGS },
  shelf: { places: ["top", "bottom"], things: PUT_THINGS },
  beside: { places: ["dog", "cat"], things: ["ball", "cup", "book"] },
} as const satisfies Record<string, { places: readonly [string, string]; things: readonly Thing[] }>;
export type SetName = keyof typeof SETS;

export interface PlaceQuestion extends RoundQuestion {
  line: Line;
  set: SetName;
  /** Where it has to go. */
  place: string;
  /** Where everything begins: the mat, or inside the box when the job is to take out. */
  start: string;
  target: Thing;
  things: Thing[];
}

/** The place everything waits on, outside the scene. For the box, "out" is that same mat. */
export const MAT = "mat";

export function placeQuestion(setup: EarlySetup & { first?: 0 | 1 }, index: number, pace: Pace = 0, mix: Mixer = mixers.place): PlaceQuestion {
  const asked = modeAt(setup, index, "box");
  const set: SetName = asked in SETS ? asked as SetName : "box";
  const { places, things } = SETS[set];
  // The first two questions are one of each, in either order; later ones are a surprise.
  const first = setup.first ?? 0;
  const place = places[index === 1 ? first : index === 2 ? 1 - first : Math.floor(mix.random() * 2)];
  const target = pickThing(mix, "target", things);
  const count = Math.min(things.length, growing(range(setup, 1), index, pace));
  const others = mix.shuffle(except<Thing>(things, target)).slice(0, count - 1);
  return {
    id: nextId("place"), taskKind: `place_${place}`, expected: target, itemCount: count,
    line: thingLine(`place.${place}`, target), set, place, target,
    start: set !== "box" ? MAT : place === "in" ? "out" : "in",
    things: mix.shuffle([target, ...others]),
  };
}

/** Kept between rounds, so playing again asks about different things. */
const mixers = { tap: createMixer(), sort: createMixer(), place: createMixer() };
