import { localizeLesson } from "../../../lib/lessonText";
import { translate, type TranslateVars } from "../../../lib/i18n";
import type { VoiceLine } from "../../types";
import { playCopy } from "../../kit";
import lessonsJson from "../lessons.json";
import en from "../locales/en.json";
import { goalFor, labelFor } from "./goal";
import { RACK_SPECS } from "./specs";

type Lesson = Parameters<typeof localizeLesson>[1];

const upTo = (n: number) => Array.from({ length: n }, (_, i) => i + 1);
const most = (of: (spec: (typeof RACK_SPECS)[number]) => number) => Math.max(...RACK_SPECS.map(of));

/**
 * Every fixed sentence Koda speaks here, for the owner to record: hints, "do it
 * with Koda" and the prompts. Lesson openings are listed by Voice Studio itself.
 */
export function bottleVoiceLines(lang: string): VoiceLine[] {
  const lines = (code: string) => {
    const say = (key: string, vars?: TranslateVars) => translate(`skills.bottle-sort.${key}`, vars, code);
    const uniform = RACK_SPECS.filter((s) => !s.goal && s.colours > 2);
    const orders = RACK_SPECS.map((s) => ({ s, goal: goalFor(s) }))
      .flatMap(({ s, goal }) => (goal.kind === "order" && s.goal !== "pattern"
        ? [say("prompt.order", { order: goal.order.map((c) => labelFor(goal, s, c)).join(", ") })] : []));
    const pattern = goalFor(RACK_SPECS.find((s) => s.goal === "pattern")!);
    return [
      ...(lessonsJson.lessons as unknown as Lesson[]).map((l) => playCopy(localizeLesson("bottle-sort", l, code).params).kidTip),
      say("prompt.both"),
      ...[...new Set(uniform.map((s) => s.colours))].map((count) => say("prompt.all", { count: String(count) })),
      ...orders,
      ...(pattern.kind === "order"
        ? [say("prompt.order", { order: pattern.order.map((c) => say(`shapes.${["circle", "square", "triangle", "diamond", "cross", "bar"][c]}`)).join(", ") })] : []),
      say("prompt.group"),
      say("hint.try"), say("hint.stuck"), say("hint.noneEmpty"),
      ...[1, 2].map((count) => say("hint.left", { count })),
      ...RACK_SPECS.flatMap((s) => (s.lock ? [say("hint.corked", { n: String(s.lock.tube + 1), by: String(s.lock.on + 1) })] : [])),
      ...RACK_SPECS.flatMap((s) => (s.oneWay === undefined ? [] : [say("hint.oneWay", { n: String(s.oneWay + 1) })])),
      ...upTo(most((s) => s.bottles)).map((n) => say("hint.free", { n: String(n) })),
      ...["start", "from", "to", "done"].map((k) => say(`together.${k}`)),
      ...Object.keys(en.predict.together).map((k) => say(`predict.together.${k}`)),
      ...upTo(5).flatMap((n) => [say("predict.onTop", { n: String(n) }), say("predict.roomOne", { n: String(n) })]),
      say("predict.roomTwo"),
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
