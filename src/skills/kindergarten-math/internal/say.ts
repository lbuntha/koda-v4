import phrases from "../locales/en.json";
import type { Line } from "../../kit/early";
import type { VoiceLine } from "../../types";

/** This skill teaches in English whatever language the app is in, so it reads its own words. */
export const words = phrases;

type Counted = keyof typeof phrases.numbers;
export const numberName = (n: number): string => phrases.numbers[String(n) as Counted] ?? String(n);
/** A sentence with a number in it: one whole clip, never joined from two. */
export const withNumber = (sentence: string, n: number): string => sentence.replace("{n}", numberName(n));
export const addLine = (n: number) => (n === 1 ? words.addOne : withNumber(words.addMore, n));
export const takeLine = (n: number) => (n === 1 ? words.takeOne : withNumber(words.takeOut, n));
export const say = (text: string): Line => ({ key: text });
export const textOf = (line: Line): string => line.key;

const from = (least: number, most: number) => Array.from({ length: most - least + 1 }, (_, i) => least + i);

/** Every sentence Koda can say here, for the owner to record. */
export function voiceLines(): VoiceLine[] {
  const lines = [
    words.watch, words.turn, words.yes, words.made,
    ...Object.values(words.ask), ...Object.values(words.ordinal),
    ...from(0, 10).map((n) => withNumber(words.hear, n)),
    ...from(3, 8).map((n) => withNumber(words.makeSet, n)),
    ...from(11, 15).map((n) => withNumber(words.buildTeen, n)),
    ...from(1, 5).flatMap((n) => [addLine(n), takeLine(n)]),
    words.fillFive, words.fillTen, words.fillTwenty, words.hop, words.measure, words.pay,
    words.graph, words.rolls, words.order, words.sorted, words.rollsYes, words.rollsNo,
    ...[words.places, words.fruit, words.sides, words.two, words.read, words.weigh, words.money, words.tales].flatMap((set) => Object.values(set)),
    // Counted aloud as each thing goes in.
    ...from(1, 10).map(numberName),
  ];
  return [...new Set(lines)].map((text) => ({ text, base: text }));
}
