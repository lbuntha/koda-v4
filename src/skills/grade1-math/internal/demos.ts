import { createMixer } from "../../kit/early";
import { choose, finish, inPlace, order, picture, text, type, wide, words, type Art, type Cut, type Draft, type Paint, type Question, type ShapeName } from "./question";

/*
 * The one example Koda works in each lesson, with numbers of its own: a child is never asked it.
 * `../locales` says what it shows, in `teach.<lesson>`.
 */
const model = (...numbers: number[]): Art => ({ is: "model", numbers });
const named = (n: number): Art => ({ is: "model", numbers: [n], named: true });
const line = (to: number, ...marks: number[]): Art => ({ is: "line", from: 0, to, marks });
const frames = (first: number, then = 0): Art => ({ is: "frames", first, then });
const shape = (name: ShapeName, paint: Paint = "blue", turn = 0): Art => ({ is: "shapes", shapes: [{ shape: name, paint, ...(turn ? { turn } : {}) }] });
const pieces = (a: ShapeName, b: ShapeName): Art => ({ is: "shapes", shapes: [{ shape: a, paint: "red" }, { shape: b, paint: "blue" }] });
const parts = (cut: Cut, shaded = 0, whole: "circle" | "square" | "rectangle" = "square"): Art => ({ is: "parts", shape: whole, cut, paint: "purple", ...(shaded ? { shaded } : {}) });
const [A, B] = ["apple", "egg"];
const pattern = (...places: (string | null)[]): Art => ({ is: "pattern", places });
const clock = (minutes: number): Art => ({ is: "clock", minutes });
const notes = (...list: number[]): Art => ({ is: "notes", notes: list });
const riel = (n: string) => words("riel", { n });
const bars = (...list: [number, Paint, number?][]): Art => ({ is: "bars", bars: list.map(([length, paint, from = 0]) => ({ length, paint, from })) });
const scatter = (...groups: [string, number][]): Art => ({ is: "scatter", things: groups.flatMap(([name, count]) => Array<string>(count).fill(name)), seed: 5 });
const written = (set: string): Draft => ({ reply: wide(choose(words(`${set}.6.yes`), words(`${set}.6.a`), words(`${set}.6.b`))) });

export const DEMOS: Record<string, Draft> = {
  recount: { art: scatter(["mango", 6]), reply: type(6) },
  "hear-number": { reply: type(12) },
  "next-number": { reply: type(10, "8, 9, □") },
  "number-before": { reply: type(11, "13, 12, □") },
  "hundred-chart": { art: { is: "chart", hide: 15 }, reply: type(15) },
  "past-hundred": { reply: type(105, "103, 104, □") },
  "equal-groups": { art: { is: "groups", groups: Array.from({ length: 3 }, () => ({ name: "duck", count: 2 })) }, reply: type(6) },
  "hops-of-ten": { art: { is: "line", from: 0, to: 60, by: 10, marks: [0], hops: 3 }, reply: type(30) },

  "match-groups": { reply: { type: "build", name: "apple", begin: 1, want: 3, beside: [{ name: "cat", count: 3 }], sum: "3 = 3" } },
  "tens-decide": { reply: choose(named(31), named(19)) },
  "ones-decide": { reply: choose(text(47), text(42)) },
  signs: { art: text("12 □ 15"), reply: inPlace([text("<"), text("="), text(">")], 0) },
  "order-three": { reply: order([8, 13, 20].map((n) => text(n))) },
  "place-in-line": { reply: inPlace(["cat", "duck", "frog", "pig", "hen"].map(picture), 1) },

  "join-groups": { reply: { type: "build", name: "star", begin: 2, want: 4, sum: "2 + 2 = 4" } },
  "read-plus": { art: { is: "groups", groups: [{ name: "star", count: 2 }, { name: "star", count: 1 }] }, reply: choose(text("2 + 1"), text("2 + 2"), text("3 + 2")) },
  "zero-one": { reply: type(6, "6 + 0 = □") },
  "count-on": { art: line(10, 7), reply: type(9, "7 + 2 = □") },
  "turn-around": { art: text("2 + 6 = 8"), reply: type(8, "6 + 2 = □") },
  "partners-of-ten": { art: frames(8), reply: type(2, "8 + □ = 10") },
  "join-story": { art: picture("frog"), reply: choose(text("3 + 1"), text("3 − 1"), text("3 + 3")) },

  "take-away": { reply: { type: "build", take: true, name: "star", begin: 4, want: 3, sum: "4 − 1 = 3" } },
  "hidden-part": { art: { is: "cover", name: "star", shown: 3, all: 5 }, reply: type(2, "3 + □ = 5") },
  "read-minus": { art: { is: "groups", groups: [{ name: "star", count: 5 }], out: 2 }, reply: choose(text("5 − 2"), text("5 − 3"), text("5 + 2")) },
  "take-none-all": { reply: type(0, "5 − 5 = □") },
  "count-back": { art: line(10, 7), reply: type(5, "7 − 2 = □") },
  "count-up": { art: line(10, 7, 9), reply: type(2, "9 − 7 = □") },
  "fact-family": { art: text("2 + 3 = 5"), reply: type(3, "5 − 2 = □") },

  "past-ten": { art: line(20, 9), reply: type(12, "9 + 3 = □") },
  doubles: { art: { is: "rows", rows: [{ name: "star", count: 6 }, { name: "star", count: 6 }] }, reply: type(12, "6 + 6 = □") },
  "near-doubles": { art: text("3 + 3 = 6"), reply: type(7, "3 + 4 = □") },
  "split-to-fill": { art: frames(8, 5), reply: type(3, "8 + 5 = 8 + 2 + □") },
  "ten-first": { art: frames(9, 5), reply: type(4, "9 + 5 = 10 + □") },
  "three-numbers": { art: { is: "groups", groups: [7, 3, 4].map((count) => ({ name: "star", count })) }, reply: type(14, "7 + 3 + 4 = □") },
  "same-sum": { art: text("9 + 4"), reply: choose(text("10 + 3"), text("10 + 4"), text("10 + 2")) },
  "sum-story": { art: picture("frog"), reply: choose(text("8 + 6"), text("8 − 6"), text("8 + 8")) },

  "back-past-ten": { art: line(20, 12), reply: type(9, "12 − 3 = □") },
  "take-ten": { art: model(16), reply: type(6, "16 − 10 = □") },
  "split-the-take": { art: frames(10, 3), reply: type(2, "13 − 5 = 13 − 3 − □") },
  "down-to-ten": { art: frames(10, 4), reply: type(2, "14 − 6 = 10 − □") },
  "close-numbers": { art: line(20, 11, 13), reply: type(2, "13 − 11 = □") },
  "use-doubles": { art: text("6 + 6 = 12"), reply: type(6, "12 − 6 = □") },
  "think-plus": { art: text("8 + ? = 15"), reply: type(7, "15 − 8 = □") },
  "check-it": { art: text("13 − 4 = 9"), reply: choose(text("9 + 4 = 13"), text("13 + 4 = 17"), text("4 + 4 = 8")) },

  "both-sides": { reply: { type: "build", name: "star", begin: 2, want: 4, beside: [{ name: "star", count: 2 }, { name: "apple", count: 2 }], sum: "2 + 2 = 4" } },
  "true-false": { art: text("2 + 3 = 5"), reply: inPlace([words("true"), words("false")], 0) },
  "missing-part": { reply: type(2, "3 + □ = 5") },
  "what-went": { reply: type(2, "6 − □ = 4") },
  "what-first": { reply: type(4, "□ + 2 = 6") },
  "repair-it": { art: text("3 + 4 = 8", true), reply: type(5, "3 + □ = 8") },

  "how-many-now": { art: picture("cat"), reply: type(7) },
  "how-many-came": { art: picture("chick"), reply: type(2) },
  "how-many-first": { art: picture("duck"), reply: type(2) },
  "other-part": { art: picture("star"), reply: type(2) },
  "how-many-more": { art: { is: "rows", rows: [{ name: "star", count: 5 }, { name: "star", count: 2 }] }, reply: type(3) },
  "the-bigger": { art: picture("star"), reply: type(5) },
  "the-smaller": { art: picture("star"), reply: type(6) },
  "story-equation": { art: picture("bird"), reply: choose(text("5 + □ = 7"), text("5 + 7 = □"), text("□ − 5 = 7")) },

  "ten-more": { art: model(23), reply: type(33, "23 + 10 = □") },
  "add-tens": { art: model(20, 20), reply: type(40, "20 + 20 = □") },
  "take-tens": { art: model(50), reply: type(30, "50 − 20 = □") },
  "add-ones": { art: model(14, 3), reply: type(17, "14 + 3 = □") },
  "add-more-tens": { art: model(15, 20), reply: type(35, "15 + 20 = □") },
  "add-both": { art: model(12, 15), reply: type(27, "12 + 15 = □") },
  "cross-ten": { art: model(18, 5), reply: type(23, "18 + 5 = □") },
  "big-story": { art: picture("egg"), reply: type(32) },

  "line-up-ends": { reply: wide(choose(bars([7, "red"], [5, "blue"]), bars([7, "red"], [5, "blue", 3]), bars([7, "red", 2], [5, "blue"]))) },
  "order-lengths": { reply: order([bars([2, "green"]), bars([5, "red"]), bars([9, "blue"])]) },
  "with-string": { art: { is: "string", string: 5, ribbons: [7, 3] }, reply: inPlace([{ is: "letter", at: 0 }, { is: "letter", at: 1 }], 0) },
  "count-blocks": { art: { is: "units", length: 4 }, reply: type(4) },
  "fair-blocks": { reply: wide(choose({ is: "units", length: 9 }, { is: "units", length: 9, fault: "gap" }, { is: "units", length: 9, fault: "overlap" })) },
  "read-ruler": { art: { is: "ruler", length: 6 }, reply: type(6, "□ cm") },
  "heavier-lighter": { art: { is: "balance", left: "pot", right: "leaf", down: "left" }, reply: inPlace([picture("pot"), picture("leaf")], 0) },
  "holds-more": { art: { is: "jars", cups: [6, 2] }, reply: inPlace([{ is: "letter", at: 0 }, { is: "letter", at: 1 }], 0) },

  "read-hour": { art: clock(180), reply: choose(text("3:00"), text("12:00"), text("4:00")) },
  "set-half-past": { art: text("2:30"), reply: { type: "clock", begin: 120, want: 150 } },
  "match-clocks": { art: text("6:00"), reply: choose(clock(360), clock(390), clock(540)) },
  "day-order": { reply: order(["sun", "eat", "sleep"].map((name) => ({ is: "moment", name, line: { key: `day.${name}` } }))) },
  "hour-later": { art: clock(240), reply: choose(text("5:00"), text("3:00"), text("4:30")) },
  "calendar-week": { art: { is: "calendar", first: 2, mark: 10 }, reply: type(17) },
  seasons: { reply: { type: "sort", bins: [{ line: { key: "rainy" }, picture: "rain" }, { line: { key: "dry" }, picture: "sun" }], cards: [{ art: words("month.7"), bin: 0 }, { art: words("month.1"), bin: 1 }] } },

  "know-notes": { reply: choose(notes(500), notes(100), notes(1000)) },
  "worth-more": { reply: choose(notes(1000), notes(500), notes(100)) },
  "count-notes": { art: notes(100, 100, 100), reply: choose(riel("300"), riel("400"), riel("200")) },
  "pay-exactly": { art: { is: "shop", items: [{ name: "cup", price: 1500 }] }, reply: { type: "pay", want: 1500, from: [100, 500, 1000], ways: 1, look: "notes" } },
  "pay-two-ways": { art: { is: "shop", items: [{ name: "cup", price: 500 }] }, reply: { type: "pay", want: 500, from: [100, 500], ways: 2, look: "notes" } },
  "enough-money": { art: { is: "shop", have: 500, items: [{ name: "cup", price: 200 }, { name: "spoon", price: 200 }] }, reply: inPlace([words("yes"), words("no")], 0) },
  "save-up": { art: { is: "shop", have: 100, items: [{ name: "cup", price: 300 }] }, reply: choose(riel("200"), riel("300"), riel("100")) },

  "sort-shapes": { reply: { type: "sort", bins: [{ line: { key: "sides", vars: { n: 3 } } }, { line: { key: "sides", vars: { n: 4 } } }], cards: [{ art: shape("triangle", "red"), bin: 0 }, { art: shape("square", "blue"), bin: 1 }] } },
  "count-sides": { art: shape("triangle", "green", 15), reply: type(3) },
  "turned-shapes": { reply: { type: "all", cards: [shape("triangle", "red"), shape("square"), shape("triangle", "green", 90), shape("circle", "purple")], right: [0, 2] } },
  "join-shapes": { art: shape("square", "purple"), reply: choose(pieces("slope", "slope"), pieces("half", "half"), pieces("circle", "slope")) },
  "name-solids": { reply: choose(picture("sphere-red"), picture("cube-blue"), picture("cone-green")) },
  "flat-faces": { art: picture("cube-red"), reply: choose(shape("square"), shape("circle"), shape("triangle")) },
  "build-tower": { art: { is: "tower", solids: ["cube-red", "cone-blue"] }, reply: order([picture("cube-red"), picture("cone-blue")]) },
  "shape-clues": { reply: choose(shape("triangle"), shape("square"), shape("circle")) },

  "equal-shares": { reply: choose(parts("half-v"), parts("bad-half"), parts("bad-cross")) },
  "make-halves": { reply: choose(parts("half-h", 0, "circle"), parts("bad-half", 0, "circle"), parts("cross", 0, "circle")) },
  "make-fourths": { reply: choose(parts("cross", 0, "circle"), parts("half-v", 0, "circle"), parts("bad-cross", 0, "circle")) },
  "another-way": { art: parts("cross"), reply: choose(parts("strips"), parts("bad-strips"), parts("half-v")) },
  "name-share": { art: parts("half-v", 1, "circle"), reply: choose(words("share.half"), words("share.fourth"), words("share.whole")) },
  "bigger-share": { reply: choose(parts("half-v", 1), parts("thirds", 1), parts("strips", 1)) },

  "repeating-part": { art: pattern(A, B, A, B, A, B), reply: wide(choose(pattern(A, B), pattern(A, A, B), pattern(A, B, B))) },
  "what-comes-next": { reply: { type: "pattern", row: [A, B, A, B], beat: 2, from: [A, B], want: [0, 1] } },
  "fix-pattern": { reply: { type: "fix", row: [A, B, A, A, A, B], beat: 2, from: [A, B], want: [0, 1, 0, 1, 0, 1] } },
  "mend-pattern": { art: pattern(A, B, null, null, A, B), reply: choose(pattern(A, B), pattern(B, A), pattern(A, A)) },
  "growing-numbers": { art: text("+ 2"), reply: type(8, "2, 4, 6, □") },
  "two-rules": { reply: { type: "all", cards: [shape("circle", "purple"), shape("circle", "red"), shape("square", "purple"), shape("circle", "purple")], right: [0, 3] } },
  "both-rules": { art: { is: "venn", paint: "red", shape: "circle" }, reply: choose(shape("circle", "red"), shape("circle", "blue"), shape("square", "red")) },

  "good-question": written("survey"),
  "count-votes": { art: scatter(["apple", 2], ["egg", 1]), reply: { type: "graph", names: ["apple", "egg"], begin: [0, 0], want: [2, 1] } },
  "tally-fives": { art: { is: "tally", count: 7 }, reply: type(7) },
  "finish-graph": { art: scatter(["apple", 3], ["egg", 2]), reply: { type: "graph", names: ["apple", "egg"], begin: [3, 0], want: [3, 2] } },
  "compare-graph": { art: { is: "graph", rows: [{ name: "apple", count: 5 }, { name: "egg", count: 3 }] }, reply: type(2) },
  "vote-moves": { art: { is: "change", from: "egg", to: "apple" }, reply: { type: "graph", names: ["apple", "egg"], begin: [2, 3], want: [3, 2] } },

  "find-mistake": { reply: inPlace([2, 3, 9, 5, 6].map((n) => text(n)), 2) },
  "two-answers": { reply: { type: "pay", want: 4, from: [1, 2, 3, 4, 5, 6, 7, 8, 9], ways: 2, count: 2, look: "cards" } },
  "test-claim": { art: text("4 + 2 > 5"), reply: inPlace([words("true"), words("false")], 0) },
  "useful-fact": written("useful"),
  "missing-clue": written("clueless"),
  "plan-stall": {
    art: { is: "shop", have: 500, items: [] },
    reply: wide(choose(
      { is: "shop", items: [{ name: "cup", price: 200 }, { name: "egg", price: 300 }] },
      { is: "shop", items: [{ name: "mango", price: 400 }, { name: "pen", price: 300 }] },
      { is: "shop", items: [{ name: "ball", price: 500 }, { name: "book", price: 200 }] },
    )),
  },
};

/** The same card order every time, so the example never moves between looks. */
const still = createMixer(() => 0.4);
export const demoOf = (mode: string): Question => ({ ...finish(mode, { ...DEMOS[mode], ask: { key: `teach.${mode}` } }, still), id: `demo-${mode}` });
