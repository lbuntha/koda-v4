import { choose, picture, words, write, type Art, type Line, type Point, type Tools, type Unit } from "../../../kit/board";
import { until } from "./parts";

type Figure = Extract<Art, { is: "figure" }>;
/** Moved so that nothing is left of or above zero. */
const figure = (points: Point[], more: Partial<Figure> = {}): Art => {
  const [x0, y0] = [0, 1].map((i) => Math.min(0, ...points.map((p) => p[i]))), at = ([x, y]: Point): Point => [Number((x - x0).toFixed(2)), Number((y - y0).toFixed(2))];
  return { is: "figure", points: points.map(at), ...more, ...(more.line ? { line: [at(more.line[0]), at(more.line[1])] } : {}) };
};
/** Turned about the middle of the page, by degrees. */
const turned = (points: Point[], by: number): Point[] => { const [s, k] = [Math.sin((by * Math.PI) / 180), Math.cos((by * Math.PI) / 180)]; return points.map(([x, y]) => [Number((x * k - y * s).toFixed(2)), Number((x * s + y * k).toFixed(2))]); };
/** A triangle from the lengths of its sides: the first along the bottom. */
export const triangleOf = ([a, b, d]: readonly number[]): Point[] => { const x = (a * a + d * d - b * b) / (2 * a), y = Math.sqrt(Math.max(0, d * d - x * x)); return [[0, 0], [a, 0], [Number(x.toFixed(2)), Number((-y).toFixed(2))]]; };
const angle = (degrees: number, spin: number): Art => figure(turned([[4, 0], [0, 0], turned([[4, 0]], -degrees)[0]], spin), { open: true, paint: "purple" });

const SIDES: Record<"same" | "two" | "none", number[][]> = { same: [[3, 3, 3], [4, 4, 4], [5, 5, 5], [6, 6, 6]], two: [[3, 5, 5], [6, 4, 4], [4, 6, 6], [5, 4, 4], [7, 5, 5]], none: [[6, 5, 4], [7, 5, 4], [5, 6, 4], [7, 6, 4], [8, 6, 5]] };
/** Triangles by their widest corner. Each is clearly one or the other. */
const CORNERS: Point[][][] = [[[[0, 0], [0, 4], [5, 4]], [[0, 0], [0, 4], [4, 4]], [[0, 0], [0, 5], [3, 5]]], [[[0, 4], [5, 4], [2.5, 0]], [[0, 4], [5, 4], [2, 0]], [[0, 4], [4, 4], [2.2, 0]]], [[[0, 3], [4, 3], [7, 0]], [[0, 3], [3.4, 3], [6, 0]], [[0, 2.5], [7, 2.5], [3, 1]]]];
const legs = (tools: Tools, a: number, b: number) => { const [x, y] = [tools.one([0, 4]), tools.one([0, 4])]; return { art: words("legs", { a, b }), reply: { type: "dots" as const, begin: [y * 5 + x], board: 5, legs: [a, b] as [number, number] } }; };
/** Six squares that fold into a cube, and some that never do. */
const FOLDS: Point[][] = [[[1, 0], [0, 1], [1, 1], [2, 1], [3, 1], [1, 2]], [[0, 0], [0, 1], [1, 1], [2, 1], [3, 1], [0, 2]], [[2, 0], [0, 1], [1, 1], [2, 1], [3, 1], [2, 2]], [[0, 0], [0, 1], [1, 1], [2, 1], [3, 1], [3, 2]], [[1, 0], [0, 1], [1, 1], [2, 1], [3, 1], [2, 2]]];
const NEVER: Point[][] = [[[0, 0], [1, 0], [2, 0], [0, 1], [1, 1], [2, 1]], [[0, 0], [1, 0], [2, 0], [3, 0], [0, 1], [1, 1]], [[1, 0], [2, 0], [0, 1], [1, 1], [2, 1], [1, 2]], [[0, 0], [1, 0], [0, 1], [1, 1], [2, 1], [3, 1]]];
const SOLIDS: [names: string[], net: Art][] = [
  [["cylinder-red", "cylinder-blue", "cylinder-green", "cylinder-purple", "can"], { is: "net", of: "cylinder" }], [["cone-green", "cone-red", "cone-purple", "cone-blue", "party-hat"], { is: "net", of: "cone" }], [["cube-red", "cube-blue", "cube-green", "cube-purple", "dice"], { is: "net", cells: FOLDS[0] }],
];
const LINES = ["height", "base", "diagonal"];
/** M17 · Build shapes */
const BUILD: Unit = {
  "m17-01": ({ step, by, pick }) => {
    const base = pick(6, 9), high = pick(3, by(5, 6, 6)), top = pick(1, base - 2) + 0.5, shape: Point[] = [[0, high], [base, high], [top, 0]], tall: [Point, Point] = [[top, 0], [top, high]];
    if (step % 2) return { reply: choose(figure(shape, { line: tall }), figure(shape, { line: [[0, high], [top, 0]] }), figure(shape, { line: [[top, 0], [top < base / 2 ? base - 0.8 : 0.8, high]] })) };
    const box: Point[] = [[0, 0], [base, 0], [base, high], [0, high]], is = step === 4 ? pick(0, 2) : pick(0, 1) * 2;
    return { ask: { key: "ask.m17-01-name" }, art: is === 0 ? figure(shape, { line: tall }) : is === 1 ? figure(shape, { line: [[0, high], [base, high]] }) : figure(box, { line: pick(0, 1) ? [box[0], box[2]] : [box[1], box[3]] }), reply: choose(words(`line.${LINES[is]}`), ...LINES.filter((_, i) => i !== is).map((k) => words(`line.${k}`))) };
  },
  "m17-02": ({ by, pick, some }) => {
    const spin = () => by(0, pick(0, 3) * 90 + pick(-1, 1) * 20, pick(0, 35) * 10), sharp = () => pick(4, by(5, 6, 7)) * 10, wide = () => pick(by(13, 12, 11), 15) * 10 + 5, kinds = by([0, 1, 1, 2], [0, 1, 1, 2, 2], [0, 0, 1, 1, 2, 2]);
    const angles = until(() => kinds.map((k) => ({ art: angle(k === 0 ? sharp() : k === 1 ? 90 : wide(), by(pick(0, 3) * 90, spin(), spin())), bin: k })), (l) => new Set(l.map((x) => JSON.stringify(x))).size === l.length);
    return { reply: { type: "sort", bins: [{ key: "corner.small" }, { key: "corner.square" }, { key: "corner.wide" }], cards: some(angles, angles.length) } };
  },
  "m17-03": (tools) => { const { by, pick } = tools, a = pick(1, by(3, 4, 4)), b = pick(by(1, 2, 3), by(3, 4, 4)); return legs(tools, a, b); },
  "m17-04": ({ step, by, one, pick }) => {
    if (step % 2) { const kinds = by(["same", "two", "none"], ["same", "two", "two", "none"], ["same", "two", "two", "none", "none"]) as (keyof typeof SIDES)[], cards = until(() => kinds.map((k) => one(SIDES[k]).join()), (l) => new Set(l).size === l.length); return { reply: { type: "sort", bins: (["same", "two", "none"] as const).map((k): Line => ({ key: `sides.${k}` })), cards: cards.map((s, i) => { const sides = s.split(",").map(Number); return { art: figure(triangleOf(sides), { labels: sides.map(String) }), bin: ["same", "two", "none"].indexOf(kinds[i]) }; }) } }; }
    const bins = by([0, 1, 2], [0, 0, 1, 2], [0, 1, 1, 2, 2]), cards = until(() => bins.map((k) => ({ art: figure(turned(one(CORNERS[k]), by(0, pick(0, 3) * 90, pick(0, 11) * 30)), { paint: "green" }), bin: k })), (l) => new Set(l.map((x) => JSON.stringify(x))).size === l.length);
    return { ask: { key: "ask.m17-04-corners" }, reply: { type: "sort", bins: [{ key: "corner.hasSquare" }, { key: "corner.allSmall" }, { key: "corner.hasWide" }], cards } };
  },
  "m17-05": ({ step, one, some }) => {
    if (step % 2) { const [names, net] = one(SOLIDS), others: Art[] = [...SOLIDS.map((s) => s[1]), { is: "net", of: "pyramid" } as Art].filter((n) => n !== net); return { art: picture(one(names)), reply: choose(net, ...some(others, 2)) }; }
    const [a, b] = some(NEVER, 2); return { ask: { key: "ask.m17-05-cube" }, reply: choose({ is: "net", cells: one(FOLDS) }, { is: "net", cells: a }, { is: "net", cells: b }) };
  },
  "m17-challenge": (tools) => legs(tools, 3, 4),
};

const box = (w: number, h: number, labels: string[]): Art => figure([[0, 0], [w, 0], [w, h], [0, h]], { labels });
/** The same floor, in two shapes. */
const FLOORS: [[number, number], [number, number]][] = [[[6, 2], [4, 3]], [[8, 1], [4, 2]], [[6, 1], [3, 2]], [[9, 2], [6, 3]], [[8, 2], [4, 4]], [[10, 1], [5, 2]], [[8, 3], [6, 4]], [[9, 1], [3, 3]], [[10, 2], [5, 4]]];
const JOBS: [string, number][] = [["fence", 0], ["run", 0], ["ribbon", 0], ["lights", 0], ["tiles", 1], ["paint", 1], ["grass", 1], ["rug", 1]];
const sizes = ({ by, pick }: Pick<Tools, "by" | "pick">): [w: number, h: number] => until(() => [pick(by(3, 4, 6), by(6, 8, 9)), pick(2, by(4, 5, 6))], ([w, h]) => w > h);
/** M18 · Around and inside */
const AROUND: Unit = {
  "m18-01": ({ step, by, pick }) => {
    const s = until(() => [pick(by(3, 4, 6), by(7, 9, 12)), pick(by(3, 4, 6), by(7, 9, 12)), pick(by(3, 4, 6), by(7, 9, 12))], ([a, b, d]) => a < b + d - 1 && b < a + d - 1 && d < a + b - 1), all = s[0] + s[1] + s[2];
    if (step === 4) return { ask: { key: "ask.m18-01-side" }, art: figure(triangleOf(s), { labels: [`${s[0]} m`, `${s[1]} m`, "?"] }), reply: write(`${s[0]} + ${s[1]} + □ = ${all}`, s[2]) };
    return { art: figure(triangleOf(s), { labels: s.map((n) => `${n} m`) }), reply: write("□ m", all, { slip: [String(s[0] + s[1])] }) };
  },
  "m18-02": (tools) => {
    const { step, pick, by } = tools;
    if (step % 2 === 0) { const s = pick(2, by(6, 9, 12)); return { ask: { key: "ask.m18-02-square" }, art: box(s, s, [`${s} m`, "", "", ""]), reply: write(`4 × ${s} = □ m`, 4 * s, { slip: [String(2 * s)] }) }; }
    const [w, h] = sizes(tools); return { art: box(w, h, [`${w} m`, `${h} m`, "", ""]), reply: write([`${w} + ${h} = □`, `2 × □ = □ m`], [w + h, w + h, 2 * (w + h)], { slip: [w + h, w + h, w + h].map(String) }) };
  },
  "m18-03": (tools) => {
    const { step } = tools, [w, h] = sizes(tools), art = box(w, h, [`${w} m`, `${h} m`, "", ""]);
    return step % 2 ? { art, reply: { type: "array", goal: "make", begin: [1, 1], want: [h, w], total: w * h } } : { ask: { key: "ask.m18-03-area" }, art, reply: write(`${h} × ${w} = □`, w * h, { slip: [String(2 * (w + h) === w * h ? w * h + w : 2 * (w + h))] }) };
  },
  "m18-04": (tools) => {
    const { step, some, one } = tools, count = tools.by(2, 2, 3);
    if (step % 2) return { reply: { type: "sort", bins: [{ key: "around" }, { key: "inside" }], cards: [0, 1].flatMap((bin) => some(JOBS.filter((j) => j[1] === bin), count).map(([k]) => ({ art: words(`job.${k}`), bin }))) } };
    const [w, h] = until(() => sizes(tools), ([x, y]) => 2 * (x + y) !== x * y), edge = one([true, false]), [right, wrong] = edge ? [2 * (w + h), w * h] : [w * h, 2 * (w + h)];
    return { ask: { key: edge ? "ask.m18-04-around" : "ask.m18-04-inside" }, art: { is: "grids", sizes: [[w, h]], edge }, reply: write("□", right, { slip: [String(wrong)] }) };
  },
  "m18-05": ({ step, one, by }) => {
    const [a, b] = one(by(FLOORS.slice(0, 5), FLOORS, FLOORS.slice(3)));
    if (step % 2) return { reply: { type: "array", goal: "same", begin: [a[1], a[0]], want: [b[1], b[0]] } };
    return { ask: { key: "ask.m18-05-fences" }, art: { is: "grids", sizes: [a, b], edge: true }, reply: write(["□", "□"], [2 * (a[0] + a[1]), 2 * (b[0] + b[1])], { labels: [{ key: "fence", vars: { n: 1 } }, { key: "fence", vars: { n: 2 } }] }) };
  },
  "m18-challenge": ({ one }) => { const [w, h] = one([[6, 4], [7, 4], [8, 5], [6, 5]]); return { art: box(w, h, [`${w} m`, `${h} m`, "", ""]), reply: write(["□", "□"], [w * h, 2 * (w + h)], { labels: [{ key: "floorTiles" }, { key: "trim" }] }) }; },
};
export const SHAPES: Unit = { ...BUILD, ...AROUND };
