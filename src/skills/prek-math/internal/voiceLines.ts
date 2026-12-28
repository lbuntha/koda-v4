import { translate } from "../../../lib/i18n";
import type { VoiceLine } from "../../types";
import { EVERY_THINGS, PAINTS, SEEK_THINGS, SETS, SHAPES, SPOTS, THINGS } from "./questions";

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
    ];
  };
  const base = lines("en");
  return lines(lang).map((text, i) => ({ text, base: base[i] }));
}
