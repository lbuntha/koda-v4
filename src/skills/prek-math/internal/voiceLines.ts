import { translate } from "../../../lib/i18n";
import type { VoiceLine } from "../../types";
import { BOX_THINGS, SHAPES, THINGS } from "./questions";

/**
 * Every sentence Koda can say here, for the owner to record. Whole sentences,
 * one clip each: joining "Put the" to "ball" sounds wrong to a small child
 * learning to talk, and does not work in Khmer.
 */
export function preKVoiceLines(lang: string): VoiceLine[] {
  const lines = (code: string) => {
    const say = (key: string, vars?: Record<string, string>) => translate(`skills.prek-math.${key}`, vars, code);
    const thing = (id: string) => ({ thing: say(`things.${id}`) });
    return [
      say("watch"), say("yourTurn"),
      ...THINGS.map((t) => say("same.find", thing(t.id))), say("same.yes"),
      say("sort.put"), ...SHAPES.map((s) => say(`shapes.${s}`)), say("sort.yes"),
      ...BOX_THINGS.flatMap((id) => [say("place.in", thing(id)), say("place.out", thing(id))]),
      say("place.yes.in"), say("place.yes.out"),
    ];
  };
  const base = lines("en");
  return lines(lang).map((text, i) => ({ text, base: base[i] }));
}
