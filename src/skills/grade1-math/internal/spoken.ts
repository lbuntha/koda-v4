import type { VoiceLine } from "../../types";
import { aloud } from "./aloud";
import lessons from "../lessons.json";
import { translate } from "../../../lib/i18n";
import { voiceLines as tensLines } from "./lines";
import type { Line } from "./question";
import { ENDS_WITH, FIXES, MAKERS } from "./units";
import { SAID } from "./units/data";
import { HEARD } from "./units/numbers";
import { FINDS } from "./units/shapes";
import { TALES } from "./units/stories";

const all = (keys: string[], prefix: string): Line[] => keys.map((key) => ({ key: `${prefix}.${key}` }));
const counted = (key: string, from: number, to: number): Line[] => Array.from({ length: to - from + 1 }, (_, i) => ({ key, vars: { n: from + i } }));

/** The questions that are not simply `ask.<lesson>`: more than one sentence, or a number inside. */
const QUESTIONS: Record<string, Line[]> = {
  "hear-number": [{ key: "ask.hear-number" }, ...HEARD.flat().map((n) => ({ key: "spoken.hear", vars: { n } }))],
  "tens-decide": all(["more"], "ask"),
  "ones-decide": all(["greater", "less"], "ask"),
  "place-in-line": [1, 2, 3, 4, 5].flatMap((n) => all([`left.${n}`, `right.${n}`], "place")),
  "join-groups": counted("ask.join-groups", 1, 9),
  "take-away": counted("ask.take-away", 1, 6),
  "with-string": all(["with-string", "shorter"], "ask"),
  "heavier-lighter": all(["heavier", "lighter"], "ask"),
  "holds-more": all(["holds-more", "holds-less"], "ask"),
  "calendar-week": all(["next-day", "week-after", "week-before"], "ask"),
  "know-notes": ["100", "500", "1,000", "2,000", "5,000"].map((n) => ({ key: "ask.know-notes", vars: { n } })),
  "worth-more": all(["worth-more", "worth-least"], "ask"),
  "count-sides": all(["count-sides", "count-corners"], "ask"),
  "turned-shapes": all(["triangle", "square", "circle"], "find"),
  "name-solids": all(["cube", "sphere", "cone", "cylinder"], "solid"),
  "shape-clues": all(["triangle", "square", "circle", "rectangle", "pentagon", "hexagon"], "clue"),
  "bigger-share": all(["bigger-share", "smaller-share"], "ask"),
  "two-rules": all(FINDS.map((f) => f.join("-")), "find"),
  "finish-graph": all(["finish-graph", "graph-fix"], "ask"),
  "compare-graph": all(["graph-more", "graph-all"], "ask"),
  "two-answers": counted("ask.two-answers", 5, 13),
  "good-question": Array.from({ length: SAID }, (_, i) => ({ key: `survey.${i}.ask` })),
  "useful-fact": Array.from({ length: SAID }, (_, i) => ({ key: `useful.${i}.ask` })),
  "missing-clue": Array.from({ length: SAID }, (_, i) => ({ key: `clueless.${i}.ask` })),
  ...Object.fromEntries(Object.entries(TALES).map(([mode, steps]) => [mode, steps.flatMap((step) => step.map(([a, b], telling) => ({ key: `tale.${mode}.${telling}`, vars: { a, b } })))])),
};

/** The lesson that asks this kind of question, by name. */
function lessonOf(mode: string, lang: string): string | undefined {
  const lesson = lessons.lessons.find((l) => "mode" in l.params.question && l.params.question.mode === mode);
  return lesson && (lang === "en" ? lesson.title : translate(`skills.grade1-math.lessons.${lesson.id}.title`, undefined, lang));
}

/** Every sentence Koda says in Grade 1 Math, for the owner to record in either language. */
export function voiceLines(lang: string): VoiceLine[] {
  const say = ({ key, vars }: Line): VoiceLine => ({
    text: translate(`skills.grade1-math.${key}`, vars, lang),
    base: translate(`skills.grade1-math.${key}`, vars, "en"),
  });
  const lessonFor = (fix: string) => Object.keys(ENDS_WITH).find((mode) => ENDS_WITH[mode] === fix) ?? fix;
  const lines = [
    ...tensLines(lang, lessonOf),
    say({ key: "tip.same-way" }),
    ...Object.keys(MAKERS).flatMap((mode) => [
      ...(QUESTIONS[mode] ?? [{ key: `ask.${mode}` }]),
      ...["teach", "how", "tip", "praise"].map((part) => ({ key: `${part}.${mode}` })),
    ].map((line) => ({ ...say(line), label: lessonOf(mode, lang) }))),
    ...Object.keys(FIXES).flatMap((fix) => ["ask", "how", "tip", "praise"].map((part) => ({ ...say({ key: `${part}.${fix}` }), label: lessonOf(lessonFor(fix), lang) }))),
  ];
  const said = lines.map(({ text, base, label }) => ({ label, text: aloud(text, lang), base: aloud(base ?? text, "en") }));
  // The same sentence twice needs one recording.
  return [...new Map(said.map((line) => [line.text, line])).values()];
}
