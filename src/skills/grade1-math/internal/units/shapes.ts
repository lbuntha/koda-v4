import { BEATS, openAt, PATTERN_SETS, playBeat, type PatternPlace } from "../../../kit/early";
import { choose, order, picture, text, type, words, type Art, type Cut, type Paint, type Reply, type ShapeName, type Token, type Tools, type Unit, wide } from "../question";

const PAINTS: Paint[] = ["red", "blue", "green", "purple"];
const shape = (name: ShapeName, paint: Paint = "blue", turn = 0): Art => ({ is: "shapes", shapes: [{ shape: name, paint, ...(turn ? { turn } : {}) }] });
const SIDES: Partial<Record<ShapeName, number>> = { triangle: 3, square: 4, rectangle: 4, pentagon: 5, hexagon: 6 };

/** A shape, and the pieces that make it, then pieces that cannot. */
const JOINS: [ShapeName, ShapeName[], ShapeName[], ShapeName[]][] = [
  ["square", ["slope", "slope"], ["half", "half"], ["circle", "slope"]],
  ["rectangle", ["square", "square"], ["square", "slope"], ["half", "half"]],
  ["circle", ["half", "half"], ["square", "square"], ["slope", "slope"]],
  ["house", ["triangle", "square"], ["square", "square"], ["half", "square"]],
  ["cone", ["half", "triangle"], ["triangle", "triangle"], ["half", "half"]],
];
const SOLIDS = ["cube", "sphere", "cone", "cylinder"] as const;
const LOOKS: Record<(typeof SOLIDS)[number], string[]> = { cube: ["dice"], sphere: ["ball", "orange"], cone: ["party-hat", "ice-cream"], cylinder: ["drum", "log"] };
const COLOURS = ["blue", "green", "orange", "purple", "red"];

/** Flat shapes and solid ones. */
export const GEOMETRY: Unit = {
  "sort-shapes": ({ some, one, pick, by }) => {
    const turned = (name: ShapeName) => shape(name, one(PAINTS), by(0, one([0, 20]), pick(1, 7) * 45 - 10));
    const threes = Array.from({ length: by(2, 2, 3) }, () => ({ art: turned(one(["triangle", "slope"])), bin: 0 }));
    const fours = some(["square", "rectangle", "square"] as ShapeName[], by(2, 3, 2)).map((name) => ({ art: turned(name), bin: 1 }));
    return { reply: { type: "sort", bins: [{ line: { key: "sides", vars: { n: 3 } } }, { line: { key: "sides", vars: { n: 4 } } }], cards: [...threes, ...fours] } };
  },
  "count-sides": ({ one, by, pick }) => {
    const name = one(by<ShapeName[]>(["triangle", "square", "rectangle"], ["pentagon", "square", "triangle", "hexagon"], ["hexagon", "pentagon", "rectangle"]));
    return { ask: { key: by("ask.count-sides", "ask.count-sides", "ask.count-corners") }, art: shape(name, one(PAINTS), by(0, 0, pick(1, 5) * 15)), reply: type(SIDES[name]!) };
  },
  "turned-shapes": ({ one, some, pick, by }) => {
    const name = one(["triangle", "square", "circle"] as const), count = pick(2, 3);
    const others = (["triangle", "rectangle", "circle", "pentagon", "hexagon"] as ShapeName[]).filter((s) => s !== name);
    const turn = () => (name === "circle" ? 0 : by(pick(0, 1) * 20, pick(1, 5) * 30, pick(1, 7) * 25));
    const cards = some([...Array.from({ length: count }, () => ({ fits: true, art: shape(name, one(PAINTS), turn()) })), ...some(others, 6 - count).map((s) => ({ fits: false, art: shape(s, one(PAINTS), by(0, 15, pick(1, 7) * 25)) }))], 6);
    return { ask: { key: `find.${name}` }, reply: { type: "all", cards: cards.map((c) => c.art), right: cards.flatMap((c, i) => (c.fits ? [i] : [])) } };
  },
  "join-shapes": ({ one, by }) => {
    const [whole, good, ...bad] = one(by(JOINS.slice(0, 3), JOINS.slice(1, 5), JOINS)), [a, b] = [one(PAINTS.slice(0, 2)), one(PAINTS.slice(2))];
    const pieces = (names: ShapeName[]): Art => ({ is: "shapes", shapes: names.map((s, i) => ({ shape: s, paint: i ? b : a })) });
    return { art: shape(whole, "purple"), reply: choose(pieces(good), ...bad.map(pieces)) };
  },
  "name-solids": ({ one, some, by }) => {
    const [right, ...others] = some(SOLIDS, 3), paint = one(COLOURS);
    const draw = (s: (typeof SOLIDS)[number]) => picture(by(`${s}-${paint}`, `${s}-${one(COLOURS)}`, one(LOOKS[s])));
    return { ask: { key: `solid.${right}` }, reply: choose(draw(right), ...others.map(draw)) };
  },
  "flat-faces": ({ one, by }) => {
    const solid = one(["cube", "cylinder", "cone"]), paint = one(COLOURS), round = solid !== "cube";
    const [a, b] = by(["square", "triangle"], ["square", "hexagon"], ["square", "triangle"]) as ShapeName[];
    return { art: picture(`${solid}-${paint}`), reply: choose(shape(round ? "circle" : "square"), shape(round ? a : "circle"), shape(b)) };
  },
  "build-tower": ({ one, some, by }) => {
    const flat = by(["cube", "cylinder"], ["cube", "cylinder"], ["cube", "cylinder", "cube"]), top = one(["cone", "sphere"]);
    const colours = some(COLOURS, flat.length + 1);
    const solids = [...some(flat, flat.length), top].map((s, i) => `${s}-${colours[i]}`);
    return { art: { is: "tower", solids }, reply: order(solids.map(picture)) };
  },
  "shape-clues": ({ one, some, by }) => {
    const names = by(["triangle", "square", "circle"], ["triangle", "square", "circle", "rectangle"], ["pentagon", "hexagon", "rectangle", "square"]) as ShapeName[];
    const right = one(names);
    return { ask: { key: `clue.${right}` }, reply: choose(shape(right), ...some(names.filter((n) => n !== right), 2).map((n) => shape(n))) };
  },
};

type Whole = Extract<Art, { is: "parts" }>["shape"];
const HALVES: Record<Whole, Cut[]> = { circle: ["half-v", "half-h", "half-d"], square: ["half-v", "half-h", "half-d"], rectangle: ["half-v", "half-h", "half-d"] };
const FOURTHS: Record<Whole, Cut[]> = { circle: ["cross", "x"], square: ["cross", "strips", "x"], rectangle: ["cross", "strips", "x"] };
const WHOLES: Whole[] = ["circle", "square", "rectangle"];
const parts = (whole: Whole, cut: Cut, paint: Paint, shaded?: number): Art => ({ is: "parts", shape: whole, cut, paint, ...(shaded ? { shaded } : {}) });

/** Halves and fourths. */
export const SHARES: Unit = {
  "equal-shares": ({ one, by }) => {
    const whole = one(WHOLES), paint = one(PAINTS);
    return { reply: choose(parts(whole, by(one(HALVES[whole]), one(FOURTHS[whole]), one([...HALVES[whole], ...FOURTHS[whole]])), paint), parts(whole, "bad-half", paint), parts(whole, by("bad-cross", "bad-cross", "bad-strips"), paint)) };
  },
  "make-halves": ({ one, by }) => {
    const whole = one(WHOLES), paint = one(PAINTS);
    return { reply: choose(parts(whole, one(HALVES[whole]), paint), parts(whole, "bad-half", paint), parts(whole, by("bad-strips", one(FOURTHS[whole]), one(FOURTHS[whole])), paint)) };
  },
  "make-fourths": ({ one, by }) => {
    const whole = one(WHOLES), paint = one(PAINTS);
    return { reply: choose(parts(whole, one(FOURTHS[whole]), paint), parts(whole, by(one(HALVES[whole]), "bad-cross", "bad-strips"), paint), parts(whole, by("bad-half", one(HALVES[whole]), "bad-cross"), paint)) };
  },
  "another-way": ({ one, some, by }) => {
    const whole = one(by<Whole[]>(["square"], ["square", "rectangle"], ["square", "rectangle"])), paint = one(PAINTS), [a, b] = some(FOURTHS[whole], 2);
    return { art: parts(whole, a, paint), reply: choose(parts(whole, b, paint), parts(whole, "bad-strips", paint), parts(whole, one(HALVES[whole]), paint)) };
  },
  "name-share": ({ one, by }) => {
    const whole = one(WHOLES), paint = one(PAINTS), key = by(one(["half", "fourth"]), one(["half", "fourth", "whole"]), one(["half", "fourth", "three"]));
    const cut = key === "half" ? one(HALVES[whole]) : key === "whole" ? "none" : one(FOURTHS[whole]);
    const all = by(["half", "fourth", "whole"], ["half", "fourth", "whole"], ["half", "fourth", "three"]);
    return { art: parts(whole, cut, paint, key === "three" ? 3 : 1), reply: choose(words(`share.${key}`), ...all.filter((k) => k !== key).map((k) => words(`share.${k}`))) };
  },
  "bigger-share": ({ one, by }) => {
    const whole = one(["square", "rectangle"] as Whole[]), paint = one(PAINTS), least = by(false, false, true);
    const half = parts(whole, "half-v", paint, 1), fourth = parts(whole, one(by<Cut[]>(["strips"], ["strips", "cross"], ["strips", "cross"])), paint, 1), third = parts(whole, "thirds", paint, 1);
    return { ask: { key: least ? "ask.smaller-share" : "ask.bigger-share" }, reply: least ? choose(fourth, third, half) : choose(half, third, fourth) };
  },
};

const token = (s: ShapeName, paint: Paint): Token => ({ shape: s, paint });
const TOKENS = (["circle", "triangle", "square"] as ShapeName[]).flatMap((s) => PAINTS.map((p) => token(s, p)));
const pattern = (places: PatternPlace[], beat?: number): Art => ({ is: "pattern", places, ...(beat && { beat }) });
const three = ({ one, some }: Pick<Tools, "one" | "some">): string[] => some(one(PATTERN_SETS), 3);
/** Every combination the child is asked to find, so each has its own sentence. */
export const FINDS: [Paint, ShapeName][] = [["red", "triangle"], ["blue", "circle"], ["green", "square"], ["red", "circle"], ["blue", "square"], ["green", "triangle"]];

/** "Fix it" for patterns: Koda's row, with one picture that breaks it. */
export const PATTERN_FIXES: Unit = {
  "fix-pattern": ({ one, some, by, pick }) => {
    const unit = one<string>(by<readonly string[]>(...BEATS)), kinds = new Set(unit).size, from = three({ one, some }).slice(0, kinds);
    const want = [...unit.repeat(unit.length > 3 ? 2 : 3)].map((letter) => "ABC".indexOf(letter));
    // The first part is always right, so there is something to check the others against.
    const at = pick(unit.length, want.length - 1), other = one(from.map((_, i) => i).filter((i) => i !== want[at]));
    return { reply: { type: "fix", row: want.map((v, i) => from[i === at ? other : v]), beat: unit.length, from, want } };
  },
};

/** Patterns, and sorting by two rules. */
export const PATTERNS: Unit = {
  "repeating-part": ({ one, some, by }) => {
    const unit = one<string>(by<readonly string[]>(...BEATS)), from = three({ one, some });
    const wrong = { AB: ["AAB", "ABB"], AAB: ["AB", "ABB"], ABB: ["AB", "AAB"], ABC: ["AB", "ACB"], AABB: ["AB", "AAB"] }[unit]!;
    const times = unit.length > 3 ? 2 : 3;
    return { art: pattern(playBeat(unit.repeat(times), from), unit.length), reply: wide(choose(pattern(playBeat(unit, from)), ...wrong.map((w) => pattern(playBeat(w, from))))) };
  },
  // The child makes the next part. The row may stop in the middle of one, so it cannot be copied from the start.
  "what-comes-next": ({ one, some, by, pick }) => {
    const unit = one<string>(by<readonly string[]>(...BEATS)), kinds = new Set(unit).size, from = three({ one, some }).slice(0, kinds);
    const shown = unit.length * 2 + by(0, pick(0, 2), pick(1, 2)), long = unit.repeat(4);
    return { reply: { type: "pattern", row: playBeat(long.slice(0, shown), from), beat: unit.length, from, want: [...long.slice(shown, shown + unit.length)].map((letter) => "ABC".indexOf(letter)) } };
  },
  // Two together are missing, and every answer is made of pictures from the pattern.
  "mend-pattern": ({ one, some, by, pick }) => {
    const unit = one<string>(by<readonly string[]>(...BEATS)), letters = [...new Set(unit)], from = three({ one, some }), long = unit.repeat(unit.length > 3 ? 2 : 3), at = pick(1, long.length - 3);
    const lost = long.slice(at, at + 2), pairs = letters.flatMap((a) => letters.map((b) => a + b)).filter((pair) => pair !== lost);
    return { art: pattern(openAt(playBeat(long, from), at, 2), unit.length), reply: choose(pattern(playBeat(lost, from)), ...some(pairs, 2).map((pair) => pattern(playBeat(pair, from)))) };
  },
  "growing-numbers": ({ one, pick, by }) => {
    const d = by(one([1, 2]), one([2, 5, 10]), one([3, -1, -2, -10])), from = d < 0 ? (d === -10 ? pick(5, 9) * 10 : pick(8, 18)) : d === 10 || d === 5 ? pick(0, 4) * d : pick(1, 6);
    return { art: text(`${d > 0 ? "+" : "−"} ${Math.abs(d)}`), reply: type(from + d * 3, `${from}, ${from + d}, ${from + d * 2}, □`) };
  },
  "two-rules": ({ some, one, pick }) => {
    const [paint, name] = one(FINDS), count = pick(2, 3), fit = token(name, paint);
    // Half of the others are the right shape or the right colour, never both.
    const near = TOKENS.filter((t) => (t.shape === name) !== (t.paint === paint));
    const cards = some([...Array.from({ length: count }, () => fit), ...some(near, 6 - count)], 6);
    return { ask: { key: `find.${paint}-${name}` }, reply: { type: "all", cards: cards.map((t) => ({ is: "shapes", shapes: [t] }) as Art), right: cards.flatMap((t, i) => (t === fit ? [i] : [])) } satisfies Reply };
  },
  "both-rules": ({ some, one, by }) => {
    const paint = one(PAINTS.slice(0, 3)), name = one(["circle", "triangle", "square"] as ShapeName[]);
    const art = (t: Token): Art => ({ is: "shapes", shapes: [t] });
    const sameShape = one(TOKENS.filter((t) => t.shape === name && t.paint !== paint)), samePaint = one(TOKENS.filter((t) => t.paint === paint && t.shape !== name)), neither = some(TOKENS.filter((t) => t.paint !== paint && t.shape !== name), 1)[0];
    return { art: { is: "venn", paint, shape: name }, reply: choose(art(token(name, paint)), art(sameShape), art(by(neither, samePaint, samePaint))) };
  },
};
