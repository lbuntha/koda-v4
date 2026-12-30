import phrases from "../locales/en.json";
import type { Line } from "../../kit/early";
import type { VoiceLine } from "../../types";
import { liveWords } from "../../kit/i18n";
import { currentLanguage, translate, BASE_LANGUAGE } from "../../../lib/i18n";

/** Every line, in the language on screen. Read when a question is built, never at load. */
export const words = liveWords("kindergarten-math", phrases);

type Counted = keyof typeof phrases.numbers;
export const numberName = (n: number): string => words.numbers[String(n) as Counted] ?? String(n);
/** A sentence with a number in it: one whole clip, never joined from two. */
export const withNumber = (sentence: string, n: number): string => sentence.replace("{n}", numberName(n));
export const addLine = (n: number) => (n === 1 ? words.addOne : withNumber(words.addMore, n));
export const takeLine = (n: number) => (n === 1 ? words.takeOne : withNumber(words.takeOut, n));
export const say = (text: string): Line => ({ key: text });

/** What a screen reader says for a scene: "Price 5". */
export const scene = (id: keyof typeof phrases.scene, vars: Record<string, string | number> = {}): string =>
  words.scene[id].replace(/\{(\w+)\}/g, (_, name: string) => String(vars[name]));

/** The name of a picture or an answer. In English it is its own name; the answer in the log stays English. */
export function nameOf(key: string): string {
  if (currentLanguage() === BASE_LANGUAGE) return key;
  const names: Record<string, string> = words.names;
  if (names[key]) return names[key];
  const place = /^place (\d)$/.exec(key);
  if (place) return `${names.place} ${place[1]}`;
  // "red circle 1" and "circle-red" are both a red circle.
  const [, a, b] = /^([a-z]+)[ -]([a-z]+)(?: \d)?$/.exec(key) ?? [];
  if (!names[a] || !names[b]) return key;
  const [thing, colour] = key.includes("-") ? [a, b] : [b, a];
  return words.painted.replace("{thing}", names[thing]).replace("{colour}", names[colour]);
}
export const textOf = (line: Line): string => nameOf(line.key);

const from = (least: number, most: number) => Array.from({ length: most - least + 1 }, (_, i) => least + i);

/** Every sentence Koda can say here, for the owner to record: one list for each language. */
export function voiceLines(lang = currentLanguage()): VoiceLine[] {
  const line = (code: string) => (key: string, n?: number) =>
    translate(`skills.kindergarten-math.${key}`, n === undefined ? undefined : { n: numberIn(code, n) }, code);
  const numberIn = (code: string, n: number) => translate(`skills.kindergarten-math.numbers.${n}`, undefined, code);
  const list = (code: string) => {
    const say = line(code);
    return [
      ...["watch", "turn", "yes", "made"].map((key) => say(key)),
      ...(["ask", "ordinal"] as const).flatMap((set) => Object.keys(phrases[set]).map((id) => say(`${set}.${id}`))),
      ...from(0, 10).map((n) => say("hear", n)),
      ...from(3, 8).map((n) => say("makeSet", n)),
      ...from(11, 15).map((n) => say("buildTeen", n)),
      ...from(1, 5).flatMap((n) => (n === 1 ? [say("addOne"), say("takeOne")] : [say("addMore", n), say("takeOut", n)])),
      ...["fillFive", "fillTen", "fillTwenty", "hop", "measure", "pay", "graph", "rolls", "order", "sorted", "rollsYes", "rollsNo"].map((key) => say(key)),
      ...(["places", "fruit", "sides", "two", "read", "weigh", "money", "tales"] as const).flatMap((set) => Object.keys(phrases[set]).map((id) => say(`${set}.${id}`))),
      // Counted aloud as each thing goes in.
      ...from(1, 10).map((n) => numberIn(code, n)),
    ];
  };
  const base = list(BASE_LANGUAGE);
  return [...new Map(list(lang).map((text, i) => [text, { text, base: base[i] }])).values()];
}
