import type { Cut, Paint } from "../../../kit/early/drawn/shapes";
import { choose, picture, text, words, write, type Art, type PolyName, type Unit } from "../../../kit/board/question";
import { squaresOf } from "../../../kit/board/geometry";

const PAINTS: Paint[] = ["red", "blue", "green", "purple"];
const parts = (cut: Cut, paint: Paint, shaded = 0, shape: "circle" | "square" | "rectangle" = "square"): Art => ({ is: "parts", shape, cut, paint, ...(shaded ? { shaded } : {}) });

/** M18 · Equal shares */
const EQUAL: Cut[] = ["half-v", "half-h", "half-d", "thirds", "cross", "strips"], UNEQUAL: Cut[] = ["bad-half", "bad-strips", "bad-cross"];
const SHARES: Unit = {
  "m18-01": ({ some, by, one }) => { const paint = one(PAINTS); return { reply: { type: "sort", bins: [{ key: "equalParts" }, { key: "unequalParts" }], cards: [...some(EQUAL, by(2, 2, 3)).map((c) => ({ art: parts(c, paint), bin: 0 })), ...some(UNEQUAL, by(1, 2, 2)).map((c) => ({ art: parts(c, paint), bin: 1 }))] } }; },
  "m18-02": ({ one, by }) => ({ reply: { type: "cut", width: one(by([4, 6], [6, 8, 10], [8, 10, 12])), parts: 2, look: one(PAINTS) } }),
  "m18-03": ({ one, by }) => ({ reply: { type: "cut", width: one(by([6, 9], [6, 9, 12], [9, 12])), parts: 3, look: one(PAINTS) } }),
  "m18-04": ({ step, one }) => {
    const paint = one(PAINTS);
    if (step % 2 === 1 && step < 5) return { reply: { type: "cut", width: one([8, 12]), parts: 4, look: paint } };
    const [cut, shaded, name] = one([["cross", 1, "¼"], ["strips", 3, "¾"], ["cross", 3, "¾"], ["half-v", 1, "½"], ["strips", 1, "¼"]] as [Cut, number, string][]);
    return { ask: { key: "ask.m18-04-name" }, art: parts(cut, paint, shaded, one(["square", "circle"])), reply: choose(text(name), ...["½", "¼", "¾"].filter((n) => n !== name).map((n) => text(n))) };
  },
  "m18-05": ({ one, by }) => { const [cut, all] = one(by([["half-v", 2], ["thirds", 3]], [["thirds", 3], ["cross", 4]], [["cross", 4], ["strips", 4]]) as [Cut, number][]), shaded = one(all === 2 ? [1] : all === 3 ? [1, 2] : [1, 2, 3]); return { art: parts(cut, one(PAINTS), shaded, one(["square", "circle"])), reply: write("□", all - shaded) }; },
  "m18-06": ({ one, some, last }) => { const paint = one(PAINTS), sets: [Cut, number][] = [["half-v", 2], ["thirds", 3], ["strips", 4]], two = some(sets, last ? 3 : 2).sort((a, b) => a[1] - b[1]); return { reply: choose(parts(two[0][0], paint, 1), ...two.slice(1).map(([c]) => parts(c, paint, 1))) }; },
  "m18-challenge": ({ one }) => { const [cols, rows] = one([[4, 3], [3, 4], [6, 2]]); return { reply: { type: "paint", cols, rows, colours: 3, each: (cols * rows) / 3 } }; },
};

/** M17 · Shapes and solids */
const poly = (name: PolyName, paint: Paint, turn = 0): Art => ({ is: "poly", name, paint, ...(turn ? { turn } : {}) });
const THREE: PolyName[] = ["triangle", "right-triangle"], FOUR: PolyName[] = ["square", "rectangle", "trapezoid", "lean", "kite"], MORE: PolyName[] = ["pentagon", "hexagon", "house"];
const SQUARE_CORNERS: PolyName[] = ["right-triangle", "square", "rectangle", "house"], NO_CORNERS: PolyName[] = ["triangle", "trapezoid", "lean", "kite", "hexagon"];
/** The faces of a solid: flat circles, or flat rectangles and squares. */
const ROUND = ["cylinder-red", "cylinder-blue", "cone-green", "cone-purple", "can"], BOXY = ["cube-red", "cube-green", "box", "dice", "book"];
const CLUES = ["rollStack", "rollPoint", "rollAny", "stackNoRoll"] as const;
const SOLID: Record<(typeof CLUES)[number], string[]> = { rollStack: ["cylinder-purple", "can", "cylinder-green"], rollPoint: ["cone-orange", "cone-red", "party-hat"], rollAny: ["sphere-blue", "ball", "sphere-green"], stackNoRoll: ["cube-blue", "box", "dice"] };
const SHAPES: Unit = {
  "m17-01": ({ some, by, one, pick }) => { const cards = (from: PolyName[], bin: number, n: number) => some(from, n).map((name) => ({ art: poly(name, one(PAINTS), by(0, pick(-1, 1) * 15, pick(-2, 2) * 20)), bin })); return { reply: { type: "sort", bins: [{ key: "sides", vars: { n: 3 } }, { key: "sides", vars: { n: 4 } }, { key: "moreSides" }], cards: [...cards(THREE, 0, 1), ...cards(FOUR, 1, by(1, 2, 2)), ...cards(MORE, 2, by(1, 1, 2))] } }; },
  "m17-02": ({ one }) => ({ reply: { type: "dots", begin: one([[0, 3], [4, 6], [1, 2], [12, 14], [5, 9], [0, 8], [13, 15], [3, 11], [2, 7], [8, 13]]) } }),
  "m17-03": ({ some, by, one, pick }) => { const n = by(2, 2, 3), card = (bin: number) => (name: PolyName) => ({ art: poly(name, one(PAINTS), by(0, 0, pick(-1, 1) * 20)), bin }); return { reply: { type: "sort", bins: [{ key: "hasRight" }, { key: "noRight" }], cards: [...some(SQUARE_CORNERS, n).map(card(0)), ...some(NO_CORNERS, by(1, 2, 2)).map(card(1))] } }; },
  "m17-04": ({ pick, by }) => ({ reply: { type: "turn", puzzle: by(pick(0, 1), pick(2, 3), pick(3, 5)), begin: pick(1, 3) } }),
  "m17-05": ({ some, by }) => { const card = (bin: number) => (name: string) => ({ art: picture(name), bin }); return { reply: { type: "sort", bins: [{ key: "circleFace" }, { key: "boxFace" }], cards: [...some(ROUND, by(2, 2, 3)).map(card(0)), ...some(BOXY, by(1, 2, 3)).map(card(1))] } }; },
  "m17-06": ({ one, some }) => { const clue = one(CLUES), others = some(CLUES.filter((c) => c !== clue), 2); return { ask: { key: `solid.${clue}` }, reply: choose(picture(one(SOLID[clue])), ...others.map((c) => picture(one(SOLID[c])))) }; },
  "m17-challenge": ({ pick }) => ({ reply: { type: "turn", puzzle: 0, begin: pick(1, 3) } }),
};

/** M19 · Area and boundary */
const sizes = (by: <T>(...s: [T, T, T]) => T, pick: (a: number, b: number) => number): [number, number] => [pick(by(2, 3, 4), by(4, 5, 6)), pick(by(1, 2, 2), by(3, 3, 4))];
const around = (c: number, r: number) => 2 * (c + r);
const PAIRS: [area: number, sizes: [number, number][]][] = [[6, [[2, 3], [1, 6]]], [8, [[2, 4], [1, 8]]], [12, [[3, 4], [2, 6]]], [10, [[2, 5], [1, 10]]], [12, [[2, 6], [3, 4]]], [8, [[1, 8], [2, 4]]]];
const AREA: Unit = {
  "m19-01": ({ step, by, pick }) => { const [cols, rows] = sizes(by, pick); return step % 2 ? { reply: { type: "paint", cols, rows: Math.min(3, rows), colours: 1, each: cols * Math.min(3, rows) } } : { ask: { key: "ask.m19-01-right" }, reply: choose({ is: "tiles", cols, rows }, { is: "tiles", cols, rows, fault: "gap" }, { is: "tiles", cols, rows, fault: "overlap" }) }; },
  "m19-02": ({ by, pick }) => { const [cols, rows] = sizes(by, pick), bite = by(0, 1, 2); return { art: { is: "grids", sizes: [[cols, rows]], bite }, reply: write("□", squaresOf(cols, rows, bite).length) }; },
  "m19-03": ({ by, pick, last }) => { const [cols, rows] = sizes(by, pick); return { ...(last ? { art: words("rowsOf", { rows, cols }) } : { art: { is: "grids", sizes: [[cols, rows]] } as Art }), reply: write("□ × □ = □", [rows, cols, rows * cols]) }; },
  "m19-04": ({ by, pick }) => { const [cols, rows] = [pick(2, 4), pick(1, by(2, 2, 3))]; return { reply: { type: "edges", cols, rows, bite: rows > 1 ? by(0, 1, 1) : 0 } }; },
  "m19-05": ({ by, pick, last }) => { const [cols, rows] = sizes(by, pick); return { art: { is: "grids", sizes: [[cols, rows]], edge: !last }, reply: write("□", around(cols, rows), { slip: [String(cols * rows)] }) }; },
  "m19-06": ({ one }) => { const [, [begin, want]] = one(PAIRS); return { reply: { type: "array", goal: "same", begin, want } }; },
  "m19-challenge": ({ one }) => { const [a, b] = one([[[6, 2], [4, 3]], [[5, 2], [10, 1]], [[4, 2], [8, 1]]] as [number, number][][]); return { art: { is: "grids", sizes: [a, b], edge: true }, reply: write("□   □", [around(...a), around(...b)]) }; },
};

export const SHAPE_UNITS: Unit = { ...SHARES, ...SHAPES, ...AREA };
