import { translate } from "../../../lib/i18n";
import type { VoiceLine } from "../../types";
import { COINS, COMPARED, FAR_SPOTS, FRIENDS, NOTES, SKY_THINGS, SOLIDS, KINDS, EVERY_THINGS, PAINTS, PLATE_FOODS, SEEK_THINGS, SETS, SHAPES, SIZES, SPOTS, TIMES, THINGS } from "./questions";
import { TALES } from "./moreTaps";

const numbers = (from: number, to: number) => Array.from({ length: to - from + 1 }, (_, i) => from + i);
const ONE_TO_TEN = numbers(1, 10);

/**
 * Every sentence Koda can say here, for the owner to record. Whole sentences,
 * one clip each: joining "Put the" to "ball" sounds wrong to a small child
 * learning to talk, and does not work in Khmer.
 */
export function preKVoiceLines(lang: string): VoiceLine[] {
  const lines = (code: string) => {
    const say = (key: string, vars?: Record<string, string>) => translate(`skills.prek-math.${key}`, vars, code);
    const thing = (id: string) => ({ thing: say(`things.${id}`) });
    const shape = (id: string) => ({ shape: say(`shapeNames.${id}`) });
    return [
      say("watch"), say("yourTurn"), say("tap.yes"), say("sort.yes"), say("place.yes"),
      ...THINGS.map((t) => say("same.find", thing(t.id))),
      say("different"), ...EVERY_THINGS.map((id) => say("every", thing(id))),
      say("sameColour"), ...PAINTS.map((p) => say("colour", { colour: say(`colours.${p}`) })),
      ...SHAPES.map((s) => say("shape", shape(s))), ...SHAPES.map((s) => say("looksLike", shape(s))),
      say("sort.put"), say("sort.colour"), say("sort.pairs"),
      // Said as each piece goes into its box.
      ...["circle", "square", "triangle"].map((s) => say(`shapes.${s}`)), ...PAINTS.map((p) => say(`colours.${p}`)), ...THINGS.map((t) => say(`things.${t.id}`)),
      ...Object.values(SETS).flatMap((set) => set.places.flatMap((place) => set.things.map((id) => say(`place.${place}`, thing(id))))),
      ...SPOTS.flatMap((spot) => SEEK_THINGS.map((id) => say(`where.${spot}`, thing(id)))),
      ...Object.entries(COMPARED).flatMap(([by, things]) => (["big", "small"] as const).flatMap((ask) => things.map((id) => say(`${by}.${ask}`, thing(id))))),
      ...["more", "fewer"].flatMap((ask) => PLATE_FOODS.map((id) => say(ask, { things: say(`many.${id}`) }))),
      say("sameNumber"), say("sort.size"), say("sort.up"), say("sort.down"), ...SIZES.map((s) => say(`sizes.${s}`)),
      ...PLATE_FOODS.map((id) => say("howMany", { things: say(`many.${id}`) })), say("thisMany"), say("oneMore"), say("oneLess"),
      ...ONE_TO_TEN.map((n) => say("hearNumber", { n: say(`count.${n}`) })), ...ONE_TO_TEN.map((n) => say(`count.${n}`)),
      ...ONE_TO_TEN.slice(0, 5).flatMap((n) => PLATE_FOODS.map((id) => say("give", { n: say(`count.${n}`), things: say(n === 1 ? `things.${id}` : `many.${id}`) }))),
      say("nextOne"), ...Object.keys(KINDS).map((k) => say(`kind.${k}`)), say("story.first"), say("story.last"), say("sort.kinds"), say("sort.day"),
      ...["egg", ...TIMES.day, ...TIMES.night].map((id) => say(`things.${id}`)),
      // Part 2.
      say("nextNumber"), say("sort.numbers"), ...FRIENDS.map((_, i) => say(`ordinal.${i + 1}`)), say("biggerNumber"), say("smallerNumber"), say("howManyDots"),
      ...numbers(11, 20).map((n) => say("hearNumber", { n: say(`count.${n}`) })), ...PLATE_FOODS.map((id) => say("oneEach", thing(id))),
      ...FAR_SPOTS.cloud.flatMap((spot) => SKY_THINGS.map((id) => say(`where.${spot}`, thing(id)))), ...FAR_SPOTS.gift.flatMap((spot) => SEEK_THINGS.map((id) => say(`where.${spot}`, thing(id)))),
      ...["left", "middle", "right"].map((s) => say(`side.${s}`)), ...[0, 3, 4].map((n) => say(`corners.${n}`)), ...[3, 4].map((n) => say(`sides.${n}`)),
      ...Object.keys(SOLIDS).map((s) => say("findSolid", { solid: say(`solids.${s}`) })), say("sameSolid"), say("sort.flat"), say("flatness.flat"), say("flatness.solid"),
      say("heavier"), say("lighter"), ...PLATE_FOODS.flatMap((id) => [say("inAll", { things: say(`many.${id}`) }), say("areLeft", { things: say(`many.${id}`) })]), ...TALES.map((t) => say(`tales.${t.id}`)),
      ...NOTES.map((n) => say("find", { thing: say(`notes.${n}`) })), ...COINS.map((id) => say("find", thing(id))), say("howManyCents"),
    ];
  };
  const base = lines("en");
  return lines(lang).map((text, i) => ({ text, base: base[i] }));
}
