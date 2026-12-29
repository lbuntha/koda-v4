import { createMixer, growing, type Mixer } from "../../kit/early";
import { modeAt, type Pace, type RoundQuestion } from "../../kit";
import {
  ALIKE, COMPARED, EVERY_THINGS, KINDS, BOX_THINGS, PAINTS, PLATE_FOODS, PUT_THINGS, SHAPES, SIZES, SPOTS, STORIES, THINGS, TIMES,
  askNumber, closer, compare, digit, except, givenAs, nextId, pickThing, plate, range, solid, thing, thingLine, tile, upTo, where,
  type Art, type EarlySetup, type Kind, type Line, type Paint, type Pic, type PlateFood, type Shape, type Size, type Solid, type TapDraft, type Tapped, type TapQuestion, type Thing,
} from "./base";
import { MORE_LEAST, MORE_MOST, MORE_TAPS } from "./moreTaps";

export * from "./base";

/*
 * Every Pre-K Math question, made fresh each time: which thing, how many
 * choices, in what order and in which place. Nothing here draws or speaks.
 */

/* ---------- tap ---------- */

const ALL_THINGS: readonly Thing[] = THINGS.map((t) => t.id);

/** Every way of asking "tap the right one". `count` is how many pictures there will be. */
const TAPS = {
  /** The one that matches the big picture. */
  same(mix, count, pace) {
    const target = pickThing(mix, "same", ALL_THINGS);
    const kind = THINGS.find((t) => t.id === target)!.kind;
    const others = mix.shuffle(THINGS.filter((t) => t.id !== target));
    const alike = others.filter((t) => t.kind === kind);
    const unlike = others.filter((t) => t.kind !== kind);
    // Easier: things of another kind. Harder: a cat among dogs and birds.
    return { line: thingLine("same.find", target), model: thing(target), right: [thing(target)], others: (pace > 0 ? [...alike, ...unlike] : [...unlike, ...alike]).slice(0, count - 1).map((t) => thing(t.id)) };
  },
  /** All the same but one. */
  different(mix, count) {
    const odd = pickThing(mix, "different", ALL_THINGS);
    const rest = mix.pick("rest", except(ALL_THINGS, odd));
    return { line: { key: "different" }, right: [thing(odd)], others: Array.from({ length: count - 1 }, () => thing(rest)) };
  },
  /** Every dog, not only the first one. */
  every(mix, count) {
    const target = pickThing(mix, "every", EVERY_THINGS);
    const many = count > 3 ? 2 + Math.floor(mix.random() * 2) : 2;
    return { line: thingLine("every", target), right: Array.from({ length: many }, () => thing(target)), others: mix.shuffle(except(ALL_THINGS, target)).slice(0, count - many).map(thing) };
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
  size: (mix, count, pace, index) => compare("size", mix, count, closer(index, pace)),
  length: (mix, count, pace, index) => compare("length", mix, count, closer(index, pace)),
  height: (mix, count, pace, index) => compare("height", mix, count, closer(index, pace)),
  /** Two plates. The first pairs are clear at a glance; no counting needed. */
  more(mix, _count, pace, index) {
    const food = mix.pick("plate", PLATE_FOODS, 1);
    const few = 1 + Math.floor(mix.random() * 2);
    const many = closer(index, pace) ? few + 2 : few + 3;
    const ask = mix.pick("more", ["more", "fewer"] as const);
    const [right, other] = ask === "more" ? [many, few] : [few, many];
    return { line: { key: ask, words: { things: `many.${food}` } }, right: [plate(food, right, 0)], others: [plate(food, other, 0)] };
  },
  "same-number"(mix, count) {
    const food = mix.pick("plate", PLATE_FOODS, 1);
    const counts = [1, 2, 3, 4];
    const n = mix.pick("number", counts);
    return { line: { key: "sameNumber" }, model: plate(food, n, 0), right: [plate(food, n, 45)], others: mix.shuffle(except(counts, n)).slice(0, count - 1).map((c) => plate(food, c, 45)) };
  },
  "how-many"(mix, count, pace, index, numbers) {
    const food = mix.pick("plate", PLATE_FOODS, 1);
    const n = askNumber(mix, numbers, index, pace);
    return {
      line: { key: "howMany", words: { things: `many.${food}` } },
      model: { label: { key: `many.${food}` }, art: { kind: "group", food, count: n } },
      right: [digit(n)], others: mix.shuffle(except(upTo(...numbers), n)).slice(0, count - 1).map(digit),
    };
  },
  "hear-number"(mix, count, pace, index, numbers) {
    const n = askNumber(mix, numbers, index, pace);
    // The word, not the figure: the child listens instead of matching what is written.
    return { line: { key: "hearNumber", words: { n: `count.${n}` } }, right: [digit(n)], others: mix.shuffle(except(upTo(...numbers), n)).slice(0, count - 1).map(digit) };
  },
  "show-number"(mix, count, pace, index, [lo, hi]) {
    const most = Math.min(5, hi);
    const food = mix.pick("plate", PLATE_FOODS, 1);
    const n = askNumber(mix, [lo, most], index, pace);
    return { line: { key: "thisMany" }, model: digit(n), right: [plate(food, n, 0)], others: mix.shuffle(except(upTo(lo, most), n)).slice(0, count - 1).map((c) => plate(food, c, 0)) };
  },
  "one-more"(mix, count) {
    const food = mix.pick("plate", PLATE_FOODS, 1);
    const n = mix.pick("one-more", [2, 3, 4]);
    const by = mix.pick("one-more-ask", [1, -1] as const);
    return { line: { key: by > 0 ? "oneMore" : "oneLess" }, model: plate(food, n, 0), right: [plate(food, n + by, 45)], others: [n - by, n].slice(0, count - 1).map((c) => plate(food, c, 45)) };
  },
  "pattern-colour": (mix, count) => pattern(mix, count, colourTiles(mix), "ab"),
  "pattern-shape": (mix, count) => pattern(mix, count, shapeTiles(mix), "ab"),
  "pattern-size"(mix, count) {
    const subject = mix.pick("pattern-size", COMPARED.size);
    const one = (size: "big" | "small"): Tapped => ({ label: { key: `size.${size}Name`, words: { thing: `things.${subject}` } }, art: { kind: "sized", by: "size", thing: subject, size } });
    return pattern(mix, count, mix.shuffle([one("big"), one("small")]), "ab");
  },
  /** Three beats instead of two. */
  "pattern-long": (mix, count) => pattern(mix, count, mix.pick("long-of", [colourTiles, shapeTiles])(mix), mix.pick("beat", ["abc", "aab", "abb"] as const)),
  kind(mix, count) {
    const kind = mix.pick("kind", Object.keys(KINDS) as Kind[]);
    const rest = except(Object.keys(KINDS) as Kind[], kind).flatMap((k): readonly Pic[] => KINDS[k]);
    return { line: { key: `kind.${kind}` }, right: [thing(mix.pick<Pic>(kind, KINDS[kind]))], others: mix.shuffle(rest).slice(0, count - 1).map(thing) };
  },
  story(mix) {
    const story: readonly Pic[] = mix.pick("story", STORIES);
    const ask = mix.pick("story-ask", ["first", "last"] as const);
    const answer = story[ask === "first" ? 0 : 2];
    return { line: { key: `story.${ask}` }, right: [thing(answer)], others: except(story, answer).map(thing) };
  },
  "where-table": (mix, count) => where(mix, count, ["table-on", "table-under", "table-next"]),
  where: (mix, count) => where(mix, count, SPOTS),
  ...MORE_TAPS,
} satisfies Record<string, (mix: Mixer, count: number, pace: Pace, index: number, numbers: [number, number]) => TapDraft>;
export type TapMode = keyof typeof TAPS;
/** `different` needs two the same before one can be different; `every` needs something to leave out. */
const LEAST: Partial<Record<TapMode, number>> = { different: 3, every: 3, story: 3, ...MORE_LEAST };
/** Kinds of question with fewer pictures to choose from. */
const MOST: Partial<Record<TapMode, number>> = { "where-table": 3, size: 3, length: 3, height: 3, more: 2, "how-many": 3, "one-more": 3, "pattern-size": 2, story: 3, ...MORE_MOST };

const colourTiles = (mix: Mixer) => { const shape = mix.pick("pattern-of", SHAPES); return mix.shuffle(PAINTS).map((p) => tile(shape, p)); };
const shapeTiles = (mix: Mixer) => { const paint = mix.pick("pattern-in", PAINTS); return mix.shuffle(SHAPES).map((s) => tile(s, paint)); };

/** A row that repeats a beat ("ab", "aab") and stops: which one is next? `from` holds the pieces, all different. */
function pattern(mix: Mixer, count: number, from: Tapped[], beat: string): TapDraft {
  const at = (i: number) => from[beat.charCodeAt(i % beat.length) - 97];
  // Two beats at least, so there is something to see repeat; a stop in either place, so the answer changes.
  const shown = beat.length === 2 ? 4 + Math.floor(mix.random() * 2) : 5;
  const next = at(shown);
  return {
    line: { key: "nextOne" },
    model: { label: { key: "pattern" }, art: { kind: "row", items: Array.from({ length: shown }, (_, i) => at(i).art) } },
    right: [next],
    // The others in the row first: they are the real mistakes.
    others: except(from, next).slice(0, count - 1),
  };
}

export function tapQuestion(setup: EarlySetup, index: number, pace: Pace = 0, mix: Mixer = mixers.tap): TapQuestion {
  const asked = modeAt(setup, index, "same");
  const mode: TapMode = asked in TAPS ? asked as TapMode : "same";
  const count = Math.min(MOST[mode] ?? 4, growing(range(setup, LEAST[mode]), index, pace));
  const { line, model, inOrder, right, others }: TapDraft = TAPS[mode](mix, count, pace, index, setup.numbers ?? [1, 5]);
  const all = [...right.map((c) => ({ ...c, right: true })), ...others.map((c) => ({ ...c, right: false }))];
  const choices = (inOrder ? mix.shuffle(all).sort((a, b) => inOrder.indexOf(a.label.key) - inOrder.indexOf(b.label.key)) : mix.shuffle(all))
    .map((c, i) => ({ ...c, given: givenAs(c.label), id: `choice-${i}` }));
  return { id: nextId(mode), taskKind: `tap_${mode}`, expected: right.map((c) => givenAs(c.label)).join(","), itemCount: choices.length, line, model, inOrder: Boolean(inOrder), choices };
}

/* ---------- sort ---------- */

/** `landed`: how big it is once in its box, when that is not the usual small copy. */
export interface Piece { art: Art; label: Line; bin: string; size: number; landed?: number }
export interface Bin { id: string; label: Line; look: { kind: "hole"; shape: Shape } | { kind: "colour"; paint: Paint } | { kind: "thing"; thing: Thing } | { kind: "box"; size: "big" | "small"; paint: Paint } | { kind: "pair"; things: readonly [Art, Art] } | { kind: "stack"; n: number } | { kind: "sky"; time: keyof typeof TIMES } | { kind: "shadow"; thing: Thing; px: number } }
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
    const [a, b] = [pickThing(mix, "pairs", ALL_THINGS), pickThing(mix, "pairs", ALL_THINGS)];
    return {
      line: { key: "sort.pairs" },
      bins: mix.shuffle([a, b]).map((id) => ({ id, label: { key: `things.${id}` }, look: { kind: "thing", thing: id } })),
      piece: (bin) => ({ bin, size: 100, label: { key: `things.${bin}` }, art: { kind: "thing", thing: bin as Thing } }),
    };
  },
  kinds(mix) {
    const kinds = mix.shuffle(["animal", "food"] as const);
    return {
      line: { key: "sort.kinds" },
      bins: kinds.map((kind) => ({ id: kind, label: { key: `kinds.${kind}` }, look: { kind: "pair", things: [thing(KINDS[kind][0]).art, thing(KINDS[kind][1]).art] } })),
      piece: (bin) => pictured(bin, mix.pick<Pic>(`sort-${bin}`, KINDS[bin as Kind], 2)),
    };
  },
  day(mix) {
    return {
      line: { key: "sort.day" },
      bins: (["day", "night"] as const).map((time) => ({ id: time, label: { key: `times.${time}` }, look: { kind: "sky", time } })),
      piece: (bin) => pictured(bin, mix.pick<Pic>(`sort-${bin}`, TIMES[bin as keyof typeof TIMES], 2)),
    };
  },
  /** A big box and a small box. */
  size(mix) {
    const paint = mix.pick("size-paint", PAINTS);
    const thing = mix.pick<Thing>("size", COMPARED.size);
    const px = { big: 124, small: 58 };
    return {
      line: { key: "sort.size" },
      bins: mix.shuffle(["big", "small"] as const).map((size) => ({ id: size, label: { key: `sizes.${size}` }, look: { kind: "box", size, paint } })),
      piece: (bin) => { const size = px[bin as keyof typeof px]; return { bin, size, landed: size * 0.36, label: { key: `sizes.${bin}` }, art: { kind: "thing", thing } }; },
    };
  },
  /** Three sizes in a row, one for each shadow. */
  order(mix) {
    const thing = mix.pick<Thing>("order", COMPARED.size);
    const px = { small: 38, middle: 62, big: 90 };
    const up = mix.pick("order-way", [true, false]);
    return {
      once: true,
      line: { key: up ? "sort.up" : "sort.down" },
      bins: (up ? SIZES : [...SIZES].reverse()).map((size) => ({ id: size, label: { key: `sizes.${size}` }, look: { kind: "shadow", thing, px: px[size] } })),
      piece: (bin) => ({ bin, size: px[bin as Size], landed: px[bin as Size], label: { key: `sizes.${bin}` }, art: { kind: "thing", thing } }),
    };
  },
  /** Three numbers in a row, each over a stack of that many cubes. */
  numbers(mix) {
    const first = mix.pick("numbers", [1, 2, 3]);
    return {
      once: true,
      line: { key: "sort.numbers" },
      bins: [0, 1, 2].map((i) => ({ id: String(first + i), label: { key: `count.${first + i}` }, look: { kind: "stack", n: first + i } })),
      piece: (bin) => ({ bin, size: 100, landed: 46, label: { key: `count.${bin}` }, art: { kind: "number", n: Number(bin) } }),
    };
  },
  /** A shape on paper, or one you can hold. */
  flat(mix) {
    const paper = (shape: Shape): Art => ({ kind: "picture", name: `paper-${shape}` });
    return {
      line: { key: "sort.flat" },
      bins: mix.shuffle(["flat", "solid"] as const).map((id) => ({ id, label: { key: `flatness.${id}` }, look: { kind: "pair", things: id === "flat" ? [paper("circle"), paper("square")] : [solid("sphere", "purple"), solid("cube", "purple")] } })),
      piece: (bin) => ({ bin, size: 104, label: { key: `flatness.${bin}` }, art: bin === "flat" ? paper(mix.pick("flat", SHAPES)) : solid(mix.pick<Solid>("solid", ["sphere", "cube", "cylinder", "cone"]), mix.pick("solid-paint", PAINTS)) }),
    };
  },
} satisfies Record<string, (mix: Mixer) => SortDraft>;
export type SortMode = keyof typeof SORTS;
const pictured = (bin: string, pic: Pic): Piece => ({ bin, size: 100, label: { key: `things.${pic}` }, art: { kind: "thing", thing: pic } });

/** `once`: exactly one piece for each box. */
interface SortDraft { line: Line; bins: Bin[]; once?: boolean; piece(bin: string): Piece }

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
  const { line, bins, piece, once }: SortDraft = SORTS[mode](mix);
  const count = once ? bins.length : Math.max(bins.length, growing(range(setup), index, pace));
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

/* ---------- count out ---------- */

export interface GiveQuestion extends RoundQuestion { line: Line; n: number; food: PlateFood; /** How many there are to take from: always some left over. */ ready: number }

/** "Put three apples on the plate." Harder than counting: the child has to know when to stop. */
export function giveQuestion(setup: EarlySetup, index: number, pace: Pace = 0, mix: Mixer = mixers.give): GiveQuestion {
  const n = askNumber(mix, setup.numbers ?? [1, 3], index, pace);
  const food = mix.pick("give", PLATE_FOODS, 1);
  return { id: nextId("give"), taskKind: "count_out", expected: String(n), itemCount: n, n, food, ready: n + 2, line: { key: "give", words: { n: `count.${n}`, things: n === 1 ? `things.${food}` : `many.${food}` } } };
}

/** Kept between rounds, so playing again asks about different things. */
const mixers = { tap: createMixer(), sort: createMixer(), place: createMixer(), give: createMixer() };
