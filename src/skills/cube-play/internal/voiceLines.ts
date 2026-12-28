import { translate } from "../../../lib/i18n";
import { localizeLesson } from "../../../lib/lessonText";
import type { VoiceLine } from "../../types";
import { playCopy } from "../../kit";
import lessonsJson from "../lessons.json";
import { names } from "../cube";
import en from "../locales/en.json";

type Lesson = Parameters<typeof localizeLesson>[1];

/** Every fixed sentence Koda speaks here, for the owner to record. */
export function cubeVoiceLines(lang: string): VoiceLine[] {
  const lines = (code: string) => {
    const say = (key: string, vars?: Record<string, string>) => translate(`skills.cube-play.${key}`, vars, code);
    return [
      ...(lessonsJson.lessons as unknown as Lesson[]).flatMap((lesson) => {
        const copy = playCopy(localizeLesson("cube-play", lesson, code).params);
        return [copy.audioPrompt, copy.kidTip];
      }),
      ...Object.keys(en.hint).filter((key) => key !== "try").map((key) => say(`hint.${key}`)),
      ...names.flatMap((name) => ["clockwise", "anticlockwise"].map((way) =>
        say("hint.try", { move: say(`move.${way}`, { colour: say(`colours.${name}`) }) }))),
      ...Object.keys(en.tutorial.say).map((key) => say(`tutorial.say.${key}`)),
    ];
  };
  const base = lines("en");
  const seen = new Set<string>();
  return lines(lang).flatMap((text, i) => {
    if (!text || !base[i] || seen.has(text)) return [];
    seen.add(text);
    return [{ text, base: base[i] }];
  });
}
