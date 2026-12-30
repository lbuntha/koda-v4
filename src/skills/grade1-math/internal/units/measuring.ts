import { choose, inPlace, order, picture, text, timeText, type, wide, words, type Art, type Paint, type Tools, type Unit } from "../question";
import { YES_NO } from "./numbers";

const PAINTS: Paint[] = ["red", "blue", "green", "purple"];
const letters: Art[] = [{ is: "letter", at: 0 }, { is: "letter", at: 1 }];

/** Heavier first in each pair. */
const WEIGHTS = [["rock", "leaf"], ["bucket", "spoon"], ["book", "paper"], ["pot", "egg"], ["lock", "leaf"], ["elephant", "cat"], ["pig", "chick"]];

/** Length, weight and how much a jar holds. */
export const MEASURING: Unit = {
  "line-up-ends": ({ pick, some, by }) => {
    const [a, b] = some(PAINTS, 2), long = pick(6, 8), short = long - pick(1, by(3, 2, 1));
    const pair = (from: number, second = 0): Art => ({ is: "bars", bars: [{ length: long, paint: a, from }, { length: short, paint: b, from: second }] });
    return { reply: wide(choose(pair(0), pair(0, by(3, 2, 2)), pair(by(2, 2, 1)))) };
  },
  "order-lengths": ({ pick, some, by }) => {
    const gap = by(3, 2, 1), least = pick(2, 9 - gap * 2);
    return { reply: order(some(PAINTS, 3).map((paint, i) => ({ is: "bars", bars: [{ length: least + gap * i, paint }] }))) };
  },
  "with-string": ({ pick, one, by }) => {
    const string = pick(4, 6), gap = by(2, 1, 1), longer = one([0, 1]), more = by(true, true, false);
    const ribbons: [number, number] = longer === 0 ? [string + gap, string - gap] : [string - gap, string + gap];
    return { ask: { key: more ? "ask.with-string" : "ask.shorter" }, art: { is: "string", string, ribbons }, reply: inPlace(letters, more ? longer : 1 - longer) };
  },
  "count-blocks": ({ pick, by }) => {
    const length = by(pick(3, 5), pick(4, 7), pick(5, 10));
    return { art: { is: "units", length }, reply: type(length) };
  },
  "fair-blocks": ({ pick, by }) => {
    const length = by(pick(3, 5), pick(5, 7), pick(6, 8));
    return { reply: wide(choose({ is: "units", length }, { is: "units", length, fault: "gap" }, { is: "units", length, fault: "overlap" })) };
  },
  "read-ruler": ({ pick, by }) => {
    const length = by(pick(2, 5), pick(4, 8), pick(7, 12));
    return { art: { is: "ruler", length }, reply: type(length, "□ cm") };
  },
  "heavier-lighter": ({ one, by }) => {
    const [heavy, light] = one(WEIGHTS), flip = one([true, false]), more = by(true, one([true, false]), false);
    const [left, right] = flip ? [light, heavy] : [heavy, light];
    const heavyAt = flip ? 1 : 0;
    return { ask: { key: more ? "ask.heavier" : "ask.lighter" }, art: { is: "balance", left, right, down: flip ? "right" : "left" }, reply: inPlace([picture(left), picture(right)], more ? heavyAt : 1 - heavyAt) };
  },
  "holds-more": ({ pick, one, by }) => {
    const a = pick(3, 7), b = a - by(2, 1, 1), first = one([true, false]), more = by(true, true, false);
    return { ask: { key: more ? "ask.holds-more" : "ask.holds-less" }, art: { is: "jars", cups: first ? [a, b] : [b, a] }, reply: inPlace(letters, first === more ? 0 : 1) };
  },
};

const clock = (minutes: number): Art => ({ is: "clock", minutes });
const HOUR = 60, HALF = 30;
/** A time on the clock face; on the hour first, then half past too. */
const timeAt = ({ pick, by, one }: Pick<Tools, "pick" | "by" | "one">) => pick(1, 12) * HOUR + by(0, one([0, HALF]), HALF);
const other = (minutes: number, by: number) => ((minutes + by - HOUR + 12 * HOUR) % (12 * HOUR)) + HOUR;
/** What a day is made of, in order. Lunch comes before the afternoon game, and the bath after it. */
const DAY = ["sun", "school", "eat", "ball", "bath", "sleep"];
const RAINY = [6, 7, 8, 9], DRY = [12, 1, 2, 3];

/** Clocks, days and seasons. */
export const TIME: Unit = {
  "read-hour": ({ pick, by }) => {
    const t = pick(1, 12) * HOUR;
    // The other hand's number is the usual mix-up.
    return { art: clock(t), reply: choose(text(timeText(t)), text(timeText(other(t, by(3, 1, 1) * HOUR))), text(timeText(other(t, -by(4, 2, 1) * HOUR)))) };
  },
  "set-half-past": ({ pick, by }) => {
    const want = pick(1, 12) * HOUR + HALF, begin = by(want - HALF, other(want, -HOUR - HALF), other(want, -2 * HOUR - HALF));
    return { art: text(timeText(want)), reply: { type: "clock", begin, want } };
  },
  "match-clocks": (tools) => {
    const t = timeAt(tools), swap = t % HOUR ? -HALF : HALF;
    return { art: text(timeText(t)), reply: choose(clock(t), clock(other(t, swap)), clock(other(t, tools.by(3, 2, 1) * HOUR))) };
  },
  "day-order": ({ some, by }) => {
    const pool = by(["sun", "eat", "bath", "sleep"], ["sun", "school", "eat", "ball", "sleep"], DAY);
    const cards = some(pool, 3).sort((a, b) => DAY.indexOf(a) - DAY.indexOf(b));
    return { reply: order(cards.map((name) => ({ is: "moment", name, line: { key: `day.${name}` } }))) };
  },
  "hour-later": (tools) => {
    const t = timeAt(tools);
    return { art: clock(t), reply: choose(text(timeText(other(t, HOUR))), text(timeText(other(t, -HOUR))), text(timeText(other(t, t % HOUR ? HALF : HOUR + HALF)))) };
  },
  "calendar-week": ({ pick, by }) => {
    const first = pick(0, 6), [key, d] = by(["ask.next-day", 1], ["ask.week-after", 7], ["ask.week-before", -7]);
    const mark = pick(d < 0 ? 8 : 1, 30 - Math.max(0, d));
    return { ask: { key }, art: { is: "calendar", first, mark }, reply: type(mark + d) };
  },
  seasons: ({ some, by }) => {
    const month = (n: number, bin: number) => ({ art: words(`month.${n}`), bin });
    const count = by(1, 2, 2);
    return { reply: { type: "sort", bins: [{ line: { key: "rainy" }, picture: "rain" }, { line: { key: "dry" }, picture: "sun" }], cards: [...some(RAINY, count + by(1, 0, 1)).map((n) => month(n, 0)), ...some(DRY, count).map((n) => month(n, 1))] } };
  },
};

const NOTES = [100, 500, 1000, 2000, 5000];
export const money = (n: number) => n.toLocaleString("en-US");
const note = (n: number): Art => ({ is: "notes", notes: [n] });
const riel = (n: number) => words("riel", { n: money(n) });
/** Things on the stall, with a price a child might meet. */
const GOODS = ["mango", "banana", "bread", "egg", "pen", "ball", "cake", "book"];

/** Riel, prices and choices. */
export const MONEY: Unit = {
  "know-notes": ({ one, some, by }) => {
    const n = one(NOTES.slice(0, by(3, 4, 5)));
    return { ask: { key: "ask.know-notes", vars: { n: money(n) } }, reply: choose(note(n), ...some(NOTES.filter((v) => v !== n), 2).map(note)) };
  },
  "worth-more": ({ some, by }) => {
    const [a, b, c] = some(NOTES, 3).sort((x, y) => y - x), least = by(false, false, true);
    return { ask: { key: least ? "ask.worth-least" : "ask.worth-more" }, reply: least ? choose(note(c), note(a), note(b)) : choose(note(a), note(b), note(c)) };
  },
  "count-notes": ({ one, pick, by }) => {
    const v = by(100, one([500, 1000]), one([500, 1000, 2000])), count = pick(2, by(5, 4, 5));
    return { art: { is: "notes", notes: Array(count).fill(v) }, reply: choose(riel(v * count), riel(v * (count + 1)), riel(v * (count - 1))) };
  },
  "pay-exactly": ({ one, by }) => {
    const price = one(by([600, 700, 1100, 1200], [1500, 1600, 2100, 2500], [2600, 3500, 4000, 6500]));
    return { art: { is: "shop", items: [{ name: one(GOODS), price }] }, reply: { type: "pay", want: price, from: by([100, 500, 1000], [100, 500, 1000], [500, 1000, 2000, 5000, 100]).sort((a, b) => a - b), ways: 1, look: "notes" } };
  },
  "pay-two-ways": ({ one, by }) => {
    const price = one(by([500, 1000], [1000, 1500, 2000], [2000, 2500, 3000, 5000]));
    return { art: { is: "shop", items: [{ name: one(GOODS), price }] }, reply: { type: "pay", want: price, from: by([100, 500, 1000], [100, 500, 1000, 2000], [500, 1000, 2000, 5000]), ways: 2, look: "notes" } };
  },
  "enough-money": ({ one, some, by, pick }) => {
    const [a, b] = some(GOODS, 2), p = pick(1, by(3, 5, 7)) * 100, q = pick(1, by(3, 5, 7)) * 100, enough = one([true, false]);
    const have = p + q + (enough ? pick(0, 2) : -pick(1, Math.min(2, (p + q) / 100 - 1))) * 100;
    return { art: { is: "shop", have, items: [{ name: a, price: p }, { name: b, price: q }] }, reply: inPlace(YES_NO, enough ? 0 : 1) };
  },
  "save-up": ({ one, pick, by }) => {
    const unit = by(100, 1000, one([500, 1000])), all = pick(4, 9), have = pick(1, all - 2), need = all - have;
    return { art: { is: "shop", have: have * unit, items: [{ name: one(["ball", "book", "doll", "kite", "drum"]), price: all * unit }] }, reply: choose(riel(need * unit), riel((need + 1) * unit), riel((need - 1) * unit)) };
  },
};
