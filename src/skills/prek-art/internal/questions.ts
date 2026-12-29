import { createMixer, growing, nextId, sortFrom, tapFrom, type Mixer } from "../../kit/early";
import type * as Early from "../../kit/early";
import { modeAt, type Pace } from "../../kit";
import {
  BUILDS, DRAWINGS, FOLDED, LINES, LINE_NAMES, POTS, evenly, inkOf, partsOf, type DrawingName, type LineName, type Paint, type Part, type ShapeName,
  type BuildQuestion, type DrawQuestion, type MakeQuestion, type PaintQuestion, type SceneQuestion, type Step, type TraceQuestion,
} from "../../kit/early/art";

/*
 * Every question of Art for Little Ones, made fresh each time: which colours,
 * which picture, how much of it is left to do. Nothing here draws or speaks.
 */

export type Art = { kind: "paint"; paint: Paint } | { kind: "mix"; paints: readonly [Paint, Paint] } | { kind: "picture"; name: string };
export type Look = { name: string };
export type Line = Early.Line;
type TapDraft = Early.TapDraft<Art>;
export type TapQuestion = Early.TapQuestion<Art>;
export type SortQuestion = Early.SortQuestion<Art, Look>;

export interface ArtSetup {
  /** Fewest and most choices, or parts left to do. */
  countRange?: [number, number];
  mode?: string;
  /** A practice lesson mixes several. */
  modes?: string[];
  practice?: boolean;
  /** Which pictures: "house", or "kite,beetle". */
  pool?: string;
}

const except = <T>(all: readonly T[], ...out: readonly T[]): T[] => all.filter((x) => !out.includes(x));
const some = <T>(mix: Mixer, from: readonly T[], n: number): T[] => mix.shuffle(from).slice(0, n);
const paint = (p: Paint): Early.Tapped<Art> => ({ label: { key: `paints.${p}` }, art: { kind: "paint", paint: p } });
const range = ({ countRange: [a, b] = [2, 4] }: ArtSetup, most = 6): [number, number] => {
  const low = Math.min(most, Math.max(1, Math.round(a)));
  return [low, Math.min(most, Math.max(low, Math.round(b)))];
};
const oneOf = <T extends string>(mix: Mixer, key: string, all: readonly T[], pool?: string): T => {
  const asked = all.filter((x) => pool?.split(",").includes(x));
  return mix.pick(key, asked.length ? asked : all);
};

/* ---- Tap: which paint? ---- */

export const MIXES = { purple: ["red", "blue"], orange: ["red", "yellow"], green: ["blue", "yellow"], pink: ["red", "white"] } as const satisfies Partial<Record<Paint, readonly [Paint, Paint]>>;
export const SHADES = ["light-blue", "dark-blue", "light-green", "dark-green", "light-purple", "dark-purple"] as const satisfies readonly Paint[];
/** Pictures that are clearly one colour. */
export const PAINTED = { apple: "red", car: "red", frog: "green", van: "green", bird: "blue", book: "blue", orange: "orange", carrot: "orange", hat: "purple", umbrella: "purple" } as const satisfies Record<string, Paint>;
export type Painted = keyof typeof PAINTED;

const TAPS = {
  mix(mix, count) {
    const made = mix.pick("mix", Object.keys(MIXES) as (keyof typeof MIXES)[]);
    return {
      line: { key: `mix.${made}` }, model: { label: { key: `mix.${made}` }, art: { kind: "mix", paints: MIXES[made] } },
      right: [paint(made)], others: some(mix, except(Object.keys(MIXES) as Paint[], made), count - 1).map(paint),
    };
  },
  shade(mix, count) {
    const right = mix.pick<Paint>("shade", SHADES);
    const [how, colour] = right.split("-");
    const twin = `${how === "light" ? "dark" : "light"}-${colour}` as Paint;
    return { line: { key: "find", words: { paint: `paints.${right}` } }, right: [paint(right)], others: [twin, ...some(mix, except<Paint>(SHADES, right, twin), count - 2)].map(paint) };
  },
  "paint-for"(mix, count) {
    const thing = mix.pick("paint-for", Object.keys(PAINTED) as Painted[]);
    const right = PAINTED[thing];
    // Red and orange, side by side, are hard to tell apart on a small screen.
    const near: Paint[] = right === "red" ? ["orange", "pink"] : right === "orange" ? ["red", "yellow"] : [];
    return {
      line: { key: "paintFor", words: { thing: `things.${thing}` } }, model: { label: { key: `things.${thing}` }, art: { kind: "picture", name: thing === "carrot" ? "carrot-middle" : thing } },
      right: [paint(right)], others: some(mix, except<Paint>(POTS, right, ...near), count - 1).map(paint),
    };
  },
} satisfies Record<string, (mix: Mixer, count: number) => TapDraft>;
export type TapMode = keyof typeof TAPS;
export const TAP_MODES = Object.keys(TAPS) as TapMode[];

export function tapQuestion(setup: ArtSetup, index: number, pace: Pace = 0, mix: Mixer = mixers.tap): TapQuestion {
  const asked = modeAt(setup, index, "mix");
  const mode = asked in TAPS ? (asked as TapMode) : "mix";
  return tapFrom(mode, TAPS[mode](mix, Math.min(4, Math.max(2, growing(range(setup), index, pace)))), mix);
}

/* ---- Sort: warm or cool ---- */

export const FEELS = { warm: ["red", "orange", "yellow", "pink"], cool: ["blue", "green", "light-blue", "dark-blue"] } as const satisfies Record<string, readonly Paint[]>;
export function sortQuestion(setup: ArtSetup, index: number, pace: Pace = 0, mix: Mixer = mixers.sort): SortQuestion {
  return sortFrom<Art, Look>("warm-cool", {
    line: { key: "sort.warm" },
    bins: (["warm", "cool"] as const).map((id) => ({ id, label: { key: `feels.${id}` }, look: { name: id === "warm" ? "sun" : "igloo" } })),
    piece: (bin) => ({ bin, size: 104, ...paint(mix.pick<Paint>(bin, FEELS[bin as keyof typeof FEELS])) }),
  }, growing(range(setup), index, pace), mix);
}

/* ---- Trace a line ---- */

/** Who goes where. */
export const TRIPS = [["bee", "flower"], ["rabbit", "carrot-middle"], ["bird", "nest"], ["hen", "egg"], ["cat", "milk"], ["frog", "bug"]] as const;
export function traceQuestion(setup: ArtSetup, index: number, _pace: Pace = 0, mix: Mixer = mixers.trace): TraceQuestion {
  const asked = modeAt(setup, index, "straight");
  const finish = asked === "finish";
  const name = !finish && asked in LINES ? (asked as LineName) : oneOf(mix, "line", LINE_NAMES, setup.pool);
  const points = evenly(LINES[name](mix.random));
  const trip = mix.pick<readonly [string, string]>("trip", TRIPS);
  return {
    id: nextId("trace"), taskKind: `trace_${finish ? "finish" : name}`, expected: name, itemCount: 1, name, points, trip, start: finish ? Math.floor(points.length * 0.45) : 0,
    line: finish ? { key: "finishLine" } : { key: "trip", words: { who: `things.${trip[0]}`, where: `things.${trip[1]}` } },
  };
}

/* ---- Build a picture from shapes ---- */

export function buildQuestion(setup: ArtSetup, index: number, pace: Pace = 0, mix: Mixer = mixers.build): BuildQuestion {
  const drawing = oneOf(mix, "build", BUILDS, setup.pool);
  const colours = mix.shuffle(POTS);
  const inks = [...new Set(partsOf(drawing).filter((p) => !p.fixed).map(inkOf))];
  const parts = partsOf(drawing).map((p) => (p.fixed ? p : { ...p, paint: colours[inks.indexOf(inkOf(p)) % colours.length] }));
  const loose = parts.filter((p) => !p.fixed);
  const missing = new Set(some(mix, loose, Math.min(loose.length, Math.max(2, growing(range(setup), index, pace)))).map((p) => p.id));
  const order = loose.filter((p) => missing.has(p.id)).map((p) => p.id);
  return { id: nextId("build"), taskKind: `build_${drawing}`, expected: order.join(","), itemCount: order.length, line: { key: `build.${drawing}` }, drawing, parts, missing: order, tray: mix.shuffle(order) };
}

/* ---- Paint ---- */

export const PRINTS = ["circle", "star", "heart", "square"] as const satisfies readonly ShapeName[];
const PATTERNS = { print: ["AB"], "print-more": ["AAB", "ABB", "ABC"] } as const;

const PAINTS = {
  match(mix, count, pool) {
    const { parts } = coloured(mix, oneOf(mix, "match", BUILDS, pool));
    const inks = [...new Set(parts.filter((p) => !p.fixed).map(inkOf))];
    return { line: { key: "paint.match" }, parts, blank: some(mix, inks, count), model: true, tall: 240 };
  },
  /** Fold it down the middle: both sides are the same. */
  mirror(mix, count, pool) {
    const drawing = oneOf(mix, "mirror", FOLDED, pool);
    const { parts } = coloured(mix, drawing);
    const twins = parts.flatMap((p) => (p.twin ? [p.twin] : []));
    return { line: { key: `paint.${drawing}` }, parts, blank: some(mix, twins, count), model: false, tall: 240 };
  },
  print: (mix, count) => printed(mix, count, "print"),
  "print-more": (mix, count) => printed(mix, count, "print-more"),
  free(mix, _count, pool) {
    const drawing = oneOf(mix, "free", Object.keys(DRAWINGS) as DrawingName[], pool);
    return { line: { key: "paint.free" }, parts: partsOf(drawing), blank: [], model: false, tall: 240 };
  },
} satisfies Record<string, (mix: Mixer, count: number, pool?: string) => { line: Line; parts: readonly Part[]; blank: string[]; model: boolean; tall: number }>;
export type PaintMode = keyof typeof PAINTS;
export const PAINT_MODES = Object.keys(PAINTS) as PaintMode[];

/** The picture in new colours; both sides of a folded one the same. */
function coloured(mix: Mixer, drawing: DrawingName) {
  const all = partsOf(drawing);
  const owner = (p: Part) => all.find((o) => o.twin === p.id) ?? p;
  const inks = [...new Set(all.filter((p) => !p.fixed).map((p) => inkOf(owner(p))))];
  const paints = mix.shuffle(POTS);
  return { parts: all.map((p): Part => (p.fixed ? p : { ...p, paint: paints[inks.indexOf(inkOf(owner(p))) % paints.length] })) };
}
function printed(mix: Mixer, count: number, mode: keyof typeof PATTERNS) {
  const beat = mix.pick<string>(mode, PATTERNS[mode]);
  const colours = mix.shuffle(POTS);
  const shape = mix.pick("stamp", PRINTS);
  const parts = Array.from({ length: 6 }, (_, i): Part => ({ id: `stamp-${i}`, shape, x: 27 + i * 49.2, y: 45, w: 42, h: 42, paint: colours["ABC".indexOf(beat[i % beat.length])] }));
  return { line: { key: "paint.print" }, parts, blank: parts.slice(6 - Math.min(3, count)).map((p) => p.id), model: false, tall: 90 };
}

export function paintQuestion(setup: ArtSetup, index: number, pace: Pace = 0, mix: Mixer = mixers.paint): PaintQuestion {
  const asked = modeAt(setup, index, "match");
  const mode = asked in PAINTS ? (asked as PaintMode) : "match";
  const { blank, ...asks } = PAINTS[mode](mix, growing(range(setup, 4), index, pace), setup.pool);
  const todo = Object.fromEntries(asks.parts.filter((p) => (blank as readonly string[]).includes(inkOf(p))).map((p) => [inkOf(p), p.paint]));
  const used = [...new Set(asks.parts.filter((p) => !p.fixed).map((p) => p.paint))];
  // At least two pots, or there is nothing to choose.
  const pots = mode === "free" ? [...POTS] : mix.shuffle([...new Set([...Object.values(todo), ...used])].slice(0, 4));
  return { id: nextId("paint"), taskKind: `paint_${mode}`, expected: Object.values(todo).join(",") || "any", itemCount: Object.keys(todo).length || 1, todo, pots, free: mode === "free", fold: mode === "mirror", ...asks };
}

/* ---- Make something of your own: nothing here is wrong ---- */

export const MAKES = {
  face: {
    base: "plate",
    steps: [
      { id: "eyes", at: [{ x: 34, y: 38, size: 25 }, { x: 66, y: 38, size: 25 }], options: ["orange", "egg", "apple", "ball", "flower", "pizza"] },
      { id: "nose", at: [{ x: 50, y: 53, size: 22 }], options: ["carrot-middle", "nut", "mango", "bug", "star"] },
      { id: "mouth", at: [{ x: 50, y: 74, size: 34 }], options: ["banana", "boat", "fish", "snake-middle", "log"] },
      { id: "hair", at: [{ x: 50, y: 6, size: 42 }], options: ["hat", "cloud", "nest", "party-hat", "octopus"] },
    ],
  },
  dress: {
    base: "rabbit",
    steps: [
      { id: "hat", at: [{ x: 50, y: 7, size: 36 }], options: ["hat", "party-hat", "bowl", "flower"] },
      { id: "hand", at: [{ x: 82, y: 50, size: 42 }], options: ["balloon", "umbrella", "ice-cream", "kite", "flower-big"] },
      { id: "friend", at: [{ x: 14, y: 80, size: 40 }], options: ["drum", "gift", "ball", "cake", "duck", "chick"] },
    ],
  },
} as const satisfies Record<string, { base: string; steps: readonly Step[] }>;
export type MakeName = keyof typeof MAKES;
export function makeQuestion(setup: ArtSetup, index: number, _pace: Pace = 0, mix: Mixer = mixers.make): MakeQuestion {
  const asked = modeAt(setup, index, "face");
  const name = asked in MAKES ? (asked as MakeName) : "face";
  const { base, steps } = MAKES[name];
  return { id: nextId("make"), taskKind: `make_${name}`, expected: "any", itemCount: steps.length, line: { key: `make.${name}` }, base, steps: steps.map((s: Step) => ({ ...s, options: some(mix, s.options, 3) })) };
}

export const SCENES = {
  sea: { sky: "#cdeeff", ground: "#3aa7e0", things: ["fish", "octopus", "boat", "duck", "sun", "cloud"] },
  farm: { sky: "#d9f2ff", ground: "#6cc56f", things: ["pig", "goat", "hen", "tree-middle", "flower", "sun"] },
  sky: { sky: "#b9dcff", ground: "#8fd19a", things: ["kite", "bird", "balloon", "cloud", "bee", "star"] },
} as const;
export type SceneName = keyof typeof SCENES;
export function sceneQuestion(setup: ArtSetup, _index: number, _pace: Pace = 0, mix: Mixer = mixers.scene): SceneQuestion {
  const name = oneOf(mix, "scene", Object.keys(SCENES) as SceneName[], setup.pool);
  return { id: nextId("scene"), taskKind: "make_scene", expected: "any", itemCount: 1, line: { key: `scene.${name}` }, ...SCENES[name], things: mix.shuffle(SCENES[name].things) };
}

export const IDEAS = ["sun", "house", "fish", "flower", "family", "anything"] as const;
export function drawQuestion(_setup: ArtSetup, _index: number, _pace: Pace = 0, mix: Mixer = mixers.draw): DrawQuestion {
  return { id: nextId("draw"), taskKind: "draw_free", expected: "any", itemCount: 1, line: { key: `draw.${mix.pick("draw", IDEAS)}` } };
}

/** Kept between rounds, so playing again is different. */
const mixers = { tap: createMixer(), sort: createMixer(), trace: createMixer(), build: createMixer(), paint: createMixer(), make: createMixer(), scene: createMixer(), draw: createMixer() };
