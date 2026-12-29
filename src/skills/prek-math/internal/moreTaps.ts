import type { Mixer } from "../../kit/early";
import type { Pace } from "../../kit";
import {
  COINS, FAR_SPOTS, FRIENDS, NOTES, PAINTS, PLATE_FOODS, SEEK_THINGS, SHAPES, SKY_THINGS, SOLIDS, WEIGHTS,
  askNumber, closer, compare, digit, except, plate, solid, thing, tile, upTo, where,
  type Pic, type Solid, type TapDraft, type Tapped,
} from "./base";

/* Part 2: numbers to 20, more places, solid shapes, more ways to compare, first sums and money. */

const CORNERS = { circle: 0, triangle: 3, square: 4, rectangle: 4 } as const;
const SIDES = ["left", "middle", "right"] as const;
const SOLID_NAMES = Object.keys(SOLIDS) as Solid[];

/** What happens in a story: who, and whether more come or some go. */
export const TALES = [
  { id: "birds-come", thing: "bird", by: 1 }, { id: "cats-come", thing: "cat", by: 1 },
  { id: "balloons-go", thing: "balloon", by: -1 }, { id: "apples-go", thing: "apple", by: -1 },
] as const satisfies readonly { id: string; thing: Pic; by: 1 | -1 }[];

/** The nearest wrong numbers first: one too many, one too few. */
const nearly = (n: number, [lo, hi]: readonly [number, number], count: number) =>
  upTo(lo, hi).filter((x) => x !== n).sort((a, b) => Math.abs(a - n) - Math.abs(b - n)).slice(0, count - 1).map(digit);

/** Some and more, or some and fewer. The answer is a number of the lesson. */
function sum(mix: Mixer, thing: Pic, by: 1 | -1, whole: number, count: number): Pick<TapDraft, "model" | "right" | "others"> {
  const part = 1 + Math.floor(mix.random() * (whole - 1));
  const [start, change] = by > 0 ? [whole - part, part] : [whole, -part];
  const n = start + change;
  return { model: { label: { key: "picture" }, art: { kind: "sum", thing, start, change } }, right: [digit(n)], others: nearly(n, [1, Math.max(4, whole)], count) };
}

export const MORE_TAPS = {
  "next-number"(mix, count, pace, index, [lo, hi]) {
    const first = askNumber(mix, [lo, hi - 3], index, pace);
    return {
      line: { key: "nextNumber" },
      model: { label: { key: "numberRow" }, art: { kind: "row", items: [0, 1, 2].map((i) => digit(first + i).art) } },
      right: [digit(first + 3)], others: nearly(first + 3, [lo, hi], count),
    };
  },
  /** A line of friends at a door: who is second? */
  ordinal(mix, count, pace, index) {
    const line = mix.shuffle(FRIENDS).slice(0, closer(index, pace) ? 5 : 3);
    const place = mix.pick("ordinal", upTo(1, line.length));
    const answer = line[place - 1];
    return {
      line: { key: `ordinal.${place}` }, model: { label: { key: "inLine" }, art: { kind: "friends", items: line, door: true } },
      right: [thing(answer)], others: mix.shuffle(except(line, answer)).slice(0, count - 1).map(thing),
    };
  },
  bigger(mix, _count, pace, index, [lo, hi]) {
    const a = mix.pick("bigger", upTo(lo, hi));
    const far = closer(index, pace) ? 1 : 3;
    const others = except(upTo(lo, hi), a);
    // Far apart first. In a short range there may be none that far, so any other number will do.
    const apart = others.filter((n) => Math.abs(n - a) >= far && Math.abs(n - a) <= far + 3);
    const b = mix.pick("bigger-than", apart.length ? apart : others);
    const ask = mix.pick("bigger-ask", ["biggerNumber", "smallerNumber"] as const);
    const one = (n: number): Tapped => ({ label: { key: `count.${n}` }, art: { kind: "dots", n } });
    const [low, high] = [Math.min(a, b), Math.max(a, b)].map(one);
    return { line: { key: ask }, right: [ask === "biggerNumber" ? high : low], others: [ask === "biggerNumber" ? low : high] };
  },
  /** Ten to a tray, so 13 is seen as ten and three. */
  trays(mix, count, pace, index, numbers) {
    const n = askNumber(mix, numbers, index, pace);
    return { line: { key: "howManyDots" }, model: { label: { key: "dots" }, art: { kind: "trays", n } }, right: [digit(n)], others: nearly(n, numbers, count) };
  },
  /** One for each friend: enough, not too many. */
  enough(mix, count, pace, index) {
    const food = mix.pick("plate", PLATE_FOODS, 1);
    const n = closer(index, pace) ? mix.pick("enough", [3, 4]) : mix.pick("enough", [2, 3]);
    return {
      line: { key: "oneEach", words: { thing: `things.${food}` } }, model: { label: { key: "friends" }, art: { kind: "friends", items: mix.shuffle(FRIENDS).slice(0, n) } },
      right: [plate(food, n, 0)], others: mix.shuffle([n - 1, n + 1]).slice(0, count - 1).map((c) => plate(food, c, 0)),
    };
  },
  "where-cloud": (mix, count) => where(mix, count, FAR_SPOTS.cloud, SKY_THINGS),
  "where-gift": (mix, count) => where(mix, count, FAR_SPOTS.gift, SEEK_THINGS),
  "left-right"(mix) {
    const side = mix.pick("side", SIDES, 1);
    const things = mix.shuffle(["ball", "cup", "car", "apple", "hat", "book"] as const);
    const at = (s: (typeof SIDES)[number], i: number): Tapped => ({ label: { key: `side.${s}Name`, words: { thing: `things.${things[i]}` } }, art: { kind: "thing", thing: things[i] } });
    const all = SIDES.map(at);
    const answer = all[SIDES.indexOf(side)];
    return { line: { key: `side.${side}` }, inOrder: SIDES.map((s) => `side.${s}Name`), right: [answer], others: except(all, answer) };
  },
  corners(mix, count) {
    const [part, n] = mix.pick("corners", [["corners", 0], ["corners", 3], ["corners", 4], ["sides", 3], ["sides", 4]] as const);
    const paints = mix.shuffle(PAINTS);
    const shapes = mix.shuffle(SHAPES);
    const answer = shapes.find((s) => CORNERS[s] === n)!;
    return { line: { key: `${part}.${n}` }, right: [tile(answer, paints[0])], others: shapes.filter((s) => CORNERS[s] !== n).slice(0, count - 1).map((s, i) => tile(s, paints[i + 1])) };
  },
  solid(mix, count) {
    const answer = mix.pick("solid", SOLID_NAMES);
    const paints = mix.shuffle(PAINTS);
    const one = (s: Solid, i: number): Tapped => ({ label: { key: `solids.${s}` }, art: solid(s, paints[i]) });
    return { line: { key: "findSolid", words: { solid: `solids.${answer}` } }, right: [one(answer, 0)], others: mix.shuffle(except(SOLID_NAMES, answer)).slice(0, count - 1).map((s, i) => one(s, i + 1)) };
  },
  /** A can is the same shape as a drum. */
  "solid-thing"(mix, count) {
    const answer = mix.pick("solid-thing", SOLID_NAMES);
    const one = (s: Solid) => thing(mix.pick<Pic>(s, SOLIDS[s], 1));
    return { line: { key: "sameSolid" }, model: { label: { key: `solids.${answer}` }, art: solid(answer, mix.pick("paint", PAINTS)) }, right: [one(answer)], others: mix.shuffle(except(SOLID_NAMES, answer)).slice(0, count - 1).map(one) };
  },
  width: (mix, count, pace, index) => compare("width", mix, count, closer(index, pace)),
  holds: (mix, count, pace, index) => compare("holds", mix, count, closer(index, pace)),
  heavy(mix) {
    const [heavy, light]: Pic[] = [mix.pick("heavy", WEIGHTS.heavy), mix.pick("light", WEIGHTS.light)];
    const ask = mix.pick("heavy-ask", ["heavier", "lighter"] as const);
    const [right, other] = ask === "heavier" ? [heavy, light] : [light, heavy];
    return { line: { key: ask }, model: { label: { key: "seesaw" }, art: { kind: "seesaw", down: heavy, up: light } }, right: [thing(right)], others: [thing(other)] };
  },
  together(mix, count, pace, index, [lo, hi]) {
    const food = mix.pick("plate", PLATE_FOODS, 1);
    return { line: { key: "inAll", words: { things: `many.${food}` } }, ...sum(mix, food, 1, askNumber(mix, [Math.max(2, lo), hi], index, pace), count) };
  },
  "take-away"(mix, count, pace, index, [lo, hi]) {
    const food = mix.pick("plate", PLATE_FOODS, 1);
    return { line: { key: "areLeft", words: { things: `many.${food}` } }, ...sum(mix, food, -1, askNumber(mix, [Math.max(2, lo), hi], index, pace), count) };
  },
  tale(mix, count) {
    const { id, thing: who, by } = mix.pick("tale", TALES);
    return { line: { key: `tales.${id}` }, ...sum(mix, who, by, mix.pick("tale-number", [3, 4, 5]), count) };
  },
  note(mix, count) {
    const answer = mix.pick("note", NOTES, 1);
    const one = (n: string): Tapped => ({ label: { key: `notes.${n}` }, art: { kind: "picture", name: `note-${n}` } });
    return { line: { key: "find", words: { thing: `notes.${answer}` } }, right: [one(answer)], others: mix.shuffle(except<string>(NOTES, answer)).slice(0, count - 1).map(one) };
  },
  coin(mix, count) {
    const answer = mix.pick("coin", COINS);
    return { line: { key: "find", words: { thing: `things.${answer}` } }, right: [thing(answer)], others: mix.shuffle(except(COINS, answer)).slice(0, count - 1).map(thing) };
  },
  cents(mix, count, pace, index, numbers) {
    const n = askNumber(mix, numbers, index, pace);
    return { line: { key: "howManyCents" }, model: { label: { key: "pennies" }, art: { kind: "group", food: "penny", count: n } }, right: [digit(n)], others: nearly(n, numbers, count) };
  },
} satisfies Record<string, (mix: Mixer, count: number, pace: Pace, index: number, numbers: [number, number]) => TapDraft>;

type MoreMode = keyof typeof MORE_TAPS;
export const MORE_LEAST: Partial<Record<MoreMode, number>> = { "left-right": 3 };
export const MORE_MOST: Partial<Record<MoreMode, number>> = {
  "next-number": 3, ordinal: 3, bigger: 2, trays: 3, enough: 3, "where-cloud": 2, "where-gift": 2, "left-right": 3, corners: 3, width: 3, holds: 3, heavy: 2,
  together: 3, "take-away": 3, tale: 3, note: 3, cents: 3,
};
