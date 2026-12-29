import { translate } from "../../../lib/i18n";
import type { VoiceLine } from "../../types";
import { BUILDS, FOLDED } from "../../kit/early/art";
import { FEELS, IDEAS, MAKES, MIXES, PAINTED, SCENES, SHADES, TRIPS } from "./questions";

/** Every sentence Koda can say here, for the owner to record: whole sentences, one clip each. */
export function artVoiceLines(lang: string): VoiceLine[] {
  const lines = (code: string) => {
    const say = (key: string, vars?: Record<string, string>) => translate(`skills.prek-art.${key}`, vars, code);
    return [
      ...["watch", "yourTurn", "tap.yes", "sort.yes", "trace.yes", "build.yes", "paint.yes", "made", "ready", "finishLine", "sort.warm", "paint.match", "paint.print", "paint.free"].map((key) => say(key)),
      ...Object.keys(MIXES).map((m) => say(`mix.${m}`)), ...SHADES.map((s) => say("find", { paint: say(`paints.${s}`) })), ...Object.keys(PAINTED).map((t) => say("paintFor", { thing: say(`things.${t}`) })),
      ...Object.values(FEELS).flat().map((p) => say(`paints.${p}`)), ...TRIPS.map(([who, where]) => say("trip", { who: say(`things.${who}`), where: say(`things.${where}`) })),
      ...BUILDS.map((b) => say(`build.${b}`)), ...FOLDED.map((f) => say(`paint.${f}`)), ...Object.entries(MAKES).flatMap(([name, { steps }]) => [say(`make.${name}`), ...steps.slice(1).map((s) => say(`choose.${s.id}`))]),
      ...Object.keys(SCENES).map((s) => say(`scene.${s}`)), ...IDEAS.map((i) => say(`draw.${i}`)),
    ];
  };
  const english = lines("en");
  const seen = new Set<string>();
  return lines(lang).map((text, i) => ({ text, base: english[i] })).filter(({ text }) => !seen.has(text) && seen.add(text));
}
