import { choose, order, picture, words, write, type Art, type Tools, type Unit } from "../../../kit/board";
import type { MapLabel, Spot } from "../../../kit/board/maps";
import { bestLength, shortest, wayFor, type Plan } from "../../../kit/board/maps/streets";
import { compose, line, report, riel, row, sortInto, span, until } from "./parts";

const STOPS = ["stall", "hospital", "farm", "garden", "bus", "angkor"];
type Few = Pick<Tools, "some" | "pick" | "one">;
const apart = (cols: number, a: number, b: number) => Math.abs((a % cols) - (b % cols)) + Math.abs(Math.floor(a / cols) - Math.floor(b / cols));
/** Home, school and a few more places, each at a crossing of its own. */
function town({ some }: Few, cols: number, rows: number, far: number, more = 1) {
  const spots = until(() => some(span(cols * rows), 2 + more), ([a, b, via]) => apart(cols, a, b) >= far && (via === undefined || (apart(cols, a, via) > 1 && apart(cols, b, via) > 1)));
  const names = ["house", "school", ...some(STOPS, more)];
  return { start: spots[0], end: spots[1], via: spots[2], stop: names[2], plan: { cols, rows, places: spots.map((at, i) => ({ at, name: names[i] })) } as Plan };
}
const streetsOf = (from: number, way: number[]): [number, number][] => way.map((to, i) => [i ? way[i - 1] : from, to]);
/** Streets closed so that the straight way no longer works, and a longer one still does. */
function closed(tools: Few, cols: number, rows: number, shut: number) {
  return until(() => {
    const { start, end, plan } = town(tools, cols, rows, 2, 1), first = shortest(plan, start, end)!;
    const streets = tools.some([...streetsOf(start, first), ...streetsOf(start, wayFor({ plan, start, end }) ?? first)], shut), now = { ...plan, closed: streets };
    return { plan: now, start, end, most: bestLength({ plan: now, start, end }), first: first.length };
  }, (t) => Number.isFinite(t.most) && t.most > t.first && t.most <= 8);
}
const MAPS: Unit = {
  "c01-01": (tools) => {
    const { pick, one, by } = tools, cols = by(4, 4, 5), metres = one(by([100, 10], [50, 100, 20], [50, 25, 200])), plan = { cols, rows: 3, metres };
    const walk = until(() => { const start = pick(0, cols * 3 - 1), end = pick(0, cols * 3 - 1); return { start, end, way: shortest({ ...plan, places: [] }, start, end) ?? [] }; }, (w) => w.way.length >= by(2, 3, 4)), n = walk.way.length;
    return { art: { is: "streets", maps: [{ plan: { ...plan, places: [{ at: walk.start, name: "house" }, { at: walk.end, name: "school" }] }, path: [walk.start, ...walk.way] }] }, reply: write(["□", "□"], [n, n * metres], { labels: [line("blocks"), line("inMetres")], slip: [String(n), String((n + 1) * metres)] }) };
  },
  "c01-02": (tools) => {
    const { by, one } = tools, metres = one([50, 100]), made = until(() => { const t = town(tools, by(4, 4, 5), 4, 2); return { ...t, exact: apart(t.plan.cols, t.start, t.end) + by(0, 2, 2) }; }, (t) => t.exact >= 3 && t.exact <= 7 && Boolean(wayFor(t)) && Boolean(wayFor({ plan: t.plan, start: t.start, end: t.end, exact: t.exact })));
    return { art: words("goal.length", { n: made.exact * metres }), reply: { type: "route", plan: { ...made.plan, metres }, start: made.start, end: made.end, exact: made.exact } };
  },
  "c01-03": (tools) => { const { by } = tools, { plan, start, end, most } = closed(tools, 4, by(3, 4, 4), by(2, 3, 4)); return { reply: { type: "route", plan, start, end, most } }; },
  "c01-04": (tools) => {
    const { one, some, step } = tools, kind = step === 1 ? "short" : one(["short", "open", "pass"]);
    const made = until(() => {
      const t = town(tools, 4, 3, 2, 1), home = { ...t.plan, places: [{ at: t.start, name: "house" }, { at: t.end, name: "school" }, { at: t.via, name: "stall" }] }, short = shortest(home, t.start, t.end)!;
      const plan = kind === "open" ? { ...home, closed: [one(streetsOf(t.start, short))] } : home;
      return { plan, start: t.start, short, long: wayFor({ plan, start: t.start, end: t.end, exact: short.length + 2, ...(kind === "pass" ? { via: t.via } : {}) }), via: t.via };
    }, (m) => m.short.length <= 4 && Boolean(m.long) && (kind !== "pass" || !m.short.includes(m.via)) && (kind === "pass" || !m.long!.includes(m.via)));
    const [x, y] = some(["@map.a", "@map.b"], 2), best = kind === "short" ? made.short : made.long!, other = kind === "short" ? made.long! : made.short, ways = x === "@map.a" ? [best, other] : [other, best];
    const why = (way: string, at: string) => words(`way.${way}`, { x: at });
    return {
      ask: line("ask.c01-04"), art: { is: "streets", maps: ways.map((way, i) => ({ title: line(`map.${"ab"[i]}`), plan: made.plan, path: [made.start, ...way] })) },
      reply: kind === "short" ? choose(why("short", x), why("short", y), why("open", y)) : kind === "open" ? choose(why("open", x), why("short", y), why("short", x)) : choose(why("pass", x), why("pass", y), why("open", y)),
    };
  },
  "c01-05": (tools) => {
    const { by, one } = tools, metres = one(by([100], [50, 100], [50, 25])), made = until(() => { const t = town(tools, 4, 4, 2); return { ...t, best: bestLength(t) }; }, (t) => t.best >= 4 && t.best <= 7), exact = made.best;
    return { art: words("goal.stop", { n: exact * metres, x: `@at.${made.stop}` }), reply: { type: "route", plan: { ...made.plan, metres }, start: made.start, end: made.end, via: made.via, exact } };
  },
  "c01-challenge": (tools) => { const { plan, start, end, most } = closed(tools, 5, 4, 4); return { reply: { type: "route", plan, start, end, most } }; },
};

const SPOTS: Record<string, Spot> = { in: [105.9, 14.05], middle: [106.0, 12.85], lake: [104.02, 12.85], sap: [104.7, 12.1], meet: [104.92, 11.56], out: [105.35, 10.75], sea: [102.5, 10.7] };
const near = ([a, b]: Spot, [c, d]: Spot) => Math.hypot((a - c) / 6.1, ((b - d) / 4.8) * 0.8) < 0.16;
const WET = [9, 10], DRY = [2, 3, 4], LAYERS = ["river", "lake", "road", "rice", "bridge", "flood"];
const month = (key: string, n: number) => line(key, { m: `@month.${n}` });
const RIVERS: Unit = {
  "c02-01": ({ one, some, by }) => {
    const find = one(Object.keys(SPOTS)), others = until(() => some(Object.keys(SPOTS).filter((s) => s !== find), by(2, 3, 3)), (list) => [find, ...list].every((a, i, all) => all.slice(i + 1).every((b) => !near(SPOTS[a], SPOTS[b]))));
    const pins = some([find, ...others], 4);
    return { reply: { type: "pin", map: "cambodia", pins: pins.map((p) => SPOTS[p]), right: pins.indexOf(find), find: line(`find.${find}`) } };
  },
  "c02-02": ({ some, pick, by }) => {
    const spots = some(span(9), 4), names = some([...STOPS, "school", "house"], 4), places = spots.map((at, i) => ({ at, name: names[i] })), river = { after: pick(0, 1), bridges: [pick(0, 2)] };
    const shown = places.slice(1, by(4, 3, 3));
    return { art: { is: "streets", maps: [{ title: line("roads"), plan: { cols: 3, rows: 3, places } }, { title: line("waters"), plan: { cols: 3, rows: 3, river, places: [{ at: spots[0], letter: "?" }, ...shown] } }] }, reply: choose(picture(names[0]), picture(names[1]), picture(names[3])) };
  },
  "c02-03": ({ some, one, step }) => {
    const only = step % 2 === 0, places = span(3).map((at) => ({ at, letter: "ABC"[at] })), mix = some([0, 1, 2], 3), answer = mix[0], under = only ? [answer] : mix.slice(1), base = { cols: 3, rows: 2, places };
    const maps = [{ title: month("low", one(DRY)), plan: { ...base, river: { after: 0, bridges: [0, 1, 2] } } }, { title: month("high", one(WET)), plan: { ...base, river: { after: 0, bridges: [0, 1, 2], under } } }];
    return { ...(only ? { ask: line("ask.c02-03-wet") } : {}), art: { is: "streets", maps: some(maps, 2) }, reply: row(3, answer) };
  },
  "c02-04": ({ some, pick, one, step }) => {
    const high = pick(2, 5), walk = pick(2, 4) * 5, good = { up: high + pick(1, 2), walk: walk - pick(0, 1) * 5 }, low = { up: high - 1, walk: walk - 5 }, far = { up: high + 3, walk: walk + pick(2, 4) * 5 };
    const title = line("site.needs", { h: high, n: walk }), head = [line("site.place"), line("site.ground"), line("site.walk")], cells = (s: typeof good, name: string) => [name, `${s.up} m`, line("minutes", { n: s.walk })];
    if (step === 4) { const wet = one([true, false]); return { ask: line("ask.c02-04-why"), art: report([cells(wet ? low : far, "A")], { title, head }), reply: choose(words(wet ? "site.wet" : "site.far"), words(wet ? "site.far" : "site.wet"), words("site.none")) }; }
    const list = some([good, low, far], 3);
    return { art: report(list.map((s, i) => cells(s, "ABC"[i])), { title, head }), reply: row(3, list.indexOf(good)) };
  },
  "c02-05": (tools) => {
    const layers = tools.some(LAYERS, tools.by(2, 3, 3));
    return { reply: compose(tools, layers.map((l) => ({ about: `layer.${l}`, right: line(`sign.${l}`), others: tools.some(LAYERS.filter((o) => o !== l), 2).map((o) => line(`sign.${o}`)) }))) };
  },
  "c02-challenge": (tools) => {
    const { one, pick } = tools, wet = tools.step !== 1 && one([true, true, false]), low = pick(0, 1) * 3, made = until(() => {
      const t = town(tools, 4, 4, 3, 1), river = { after: 1, bridges: [low, low ? 1 : 2], ...(wet ? { under: [low] } : {}) }, plan: Plan = { ...t.plan, river, places: [{ at: t.start, name: "farm" }, { at: t.end, name: "school" }] };
      return { plan, start: t.start, end: t.end, most: bestLength({ plan, start: t.start, end: t.end }), dry: bestLength({ plan: { ...plan, river: { ...river, under: [] } }, start: t.start, end: t.end }) };
    }, (t) => Math.floor(t.start / 4) < 2 !== Math.floor(t.end / 4) < 2 && t.most <= 8 && (!wet || t.most > t.dry));
    return { art: words(wet ? "delivery.wet" : "delivery.dry", { m: `@month.${one(wet ? WET : DRY)}` }), reply: { type: "route", plan: made.plan, start: made.start, end: made.end, most: made.most } };
  },
};

const NESTS: [string, string][] = [["cambodia", "asia"], ["japan", "asia"], ["india", "asia"], ["kenya", "africa"], ["egypt", "africa"], ["france", "europe"], ["italy", "europe"], ["brazil", "southamerica"], ["peru", "southamerica"], ["canada", "northamerica"], ["mexico", "northamerica"]];
const PARTS = ["asia", "africa", "europe", "southamerica", "northamerica", "antarctica"];
const DIRS = ["ne", "nw", "se", "sw"] as const;
const TOWNS: Spot[] = [[104.92, 11.56], [103.2, 13.1], [103.86, 13.36], [104.18, 10.61], [106.03, 12.49], [105.97, 13.52], [105.46, 11.99], [103.92, 12.54], [104.89, 12.71], [106.99, 13.74], [102.98, 11.62], [103.52, 10.62]];
/** Two towns that lie very nearly along a halfway direction from each other, and are not too close. */
export const DIAGONALS = TOWNS.flatMap((from) => TOWNS.flatMap((to) => {
  const dx = (to[0] - from[0]) * 0.977, dy = to[1] - from[1], off = Math.abs(Math.atan2(Math.abs(dy), Math.abs(dx)) * (180 / Math.PI) - 45);
  return Math.hypot(dx, dy) > 1.3 && off < 13 ? [{ from, to, dir: `${dy > 0 ? "n" : "s"}${dx > 0 ? "e" : "w"}` as (typeof DIRS)[number] }] : [];
}));
/** Trips by land through whole countries, with the towns on the way. */
const YANGON: Spot[] = [[96.2, 16.9], [98.4, 16.7], [100.5, 13.9]], WEST: Spot[] = [[100.5, 13.9], [102.5, 13.65], [103.3, 13.0], [104.9, 11.56]], EAST: Spot[] = [[104.9, 11.56], [106.1, 11.1], [106.7, 10.8]], NORTH: Spot[] = [[105.8, 15.2], [105.95, 13.9], [106.0, 12.5], [104.9, 11.56]], UP: Spot[] = [[100.5, 13.9], [102.7, 17.3], [102.6, 18.1]], OVER: Spot[] = [[102.6, 18.1], [103.9, 18.4], [105.6, 18.7], [105.8, 21.0]];
export const TRIPS: { lands: string[]; path: Spot[] }[] = [
  { lands: ["thailand", "cambodia", "vietnam"], path: [...WEST, ...EAST.slice(1)] }, { lands: ["laos", "cambodia", "vietnam"], path: [...NORTH, ...EAST.slice(1)] },
  { lands: ["myanmar", "thailand", "cambodia"], path: [...YANGON, ...WEST.slice(1)] }, { lands: ["myanmar", "thailand", "cambodia", "vietnam"], path: [...YANGON, ...WEST.slice(1), ...EAST.slice(1)] },
  { lands: ["myanmar", "thailand", "laos"], path: [...YANGON, ...UP.slice(1)] }, { lands: ["thailand", "laos", "vietnam"], path: [...UP, ...OVER.slice(1)] },
  { lands: ["myanmar", "thailand", "laos", "vietnam"], path: [...YANGON, ...UP.slice(1), ...OVER.slice(1)] },
].flatMap((t) => [t, { lands: [...t.lands].reverse(), path: [...t.path].reverse() }]);
const NEAR: MapLabel[] = [[101.2, 15.7, "thailand"], [102.5, 19.9, "laos"], [104.7, 12.9, "cambodia"], [108.3, 13.4, "vietnam"], [97.3, 19.6, "myanmar"]].map(([x, y, k]) => ({ at: [x, y] as Spot, line: line(`land.${k}`) }));
const HALVES: Record<string, [Spot, 0 | 1]> = { cambodia: [[105, 12.5], 0], japan: [[138, 37], 0], france: [[2, 47], 0], egypt: [[30, 27], 0], canada: [[-105, 57], 0], mexico: [[-102, 24], 0], australia: [[134, -25], 1], newzealand: [[172, -42], 1], southafrica: [[24, -31], 1], argentina: [[-65, -35], 1], madagascar: [[47, -19], 1], peru: [[-75, -10], 1] };
const QUARTERS: Record<(typeof DIRS)[number], Spot[]> = { ne: [[105, 12.5], [80, 23], [30, 27], [90, 55]], nw: [[-105, 57], [-102, 24], [-4, 40]], se: [[134, -25], [24, -31], [47, -19]], sw: [[-65, -35], [-75, -10], [-45, -15]] };
const SEA: Spot[] = [[103.5, 10.6], [104.6, 6], [105, 2], [103.5, 1.2], [99, 4], [95, 6], [80, 5]];
const SHIPS: { to: string; path: Spot[] }[] = [
  { to: "europe", path: [...SEA, [60, 10], [51, 12.8], [43.2, 12.3], [38, 21], [33, 28.5], [32.4, 31.6], [18, 35.5], [-5.8, 36], [-10, 43], [-5, 49], [1, 50]] }, { to: "africa", path: [...SEA, [60, 0], [40.5, -4]] }, { to: "africa", path: [...SEA, [60, -15], [32, -30]] },
  { to: "southamerica", path: [...SEA, [60, -20], [30, -37], [10, -37], [-20, -32], [-45, -25]] }, { to: "southamerica", path: [...SEA, [60, -20], [30, -37], [0, -38], [-56, -36]] },
];
const WAYS: [cheap: string, quick: string][] = [["ship", "plane"], ["train", "plane"], ["boat", "truck"], ["ship", "train"]], CARGO = ["mangoes", "flowers", "rice", "books", "medicine"];
const WORLD: Unit = {
  "c03-01": (tools) => {
    const { step, one, some } = tools;
    if (step % 2 === 0) {
      const [c, p] = one(NESTS), vars = { c: `@land.${c}`, p: `@part.${p}` }, [c2, p2] = one(NESTS.filter(([, x]) => x !== p));
      return { ask: line("ask.c03-01-true"), reply: choose(words("nest.right", vars), ...some([words("nest.flip", vars), words("nest.part", { c: vars.c }), words("nest.right", { c: `@land.${c2}`, p: `@part.${PARTS.find((x) => x !== p2)}` })], 2)) };
    }
    return { reply: sortInto(tools, ["country", "continent"], [NESTS.map(([c]) => `land.${c}`), PARTS.map((p) => `part.${p}`)]) };
  },
  "c03-02": ({ step, one, some }) => {
    if (step % 2 === 0) {
      const { from, to, dir } = one(DIAGONALS);
      return { ask: line("ask.c03-02-map"), art: { is: "atlas", map: "cambodia", path: [from, to] }, reply: choose(words(`dir.${dir}`), ...some(DIRS.filter((d) => d !== dir), 2).map((d) => words(`dir.${d}`))) };
    }
    const d = one(DIRS), corner = { nw: 0, ne: 2, sw: 6, se: 8 }, spots = [0, 1, 2, 3, 5, 6, 7, 8], names = some([...STOPS, "house", "tree-big"], 8), nameAt = (at: number) => names[spots.indexOf(at)];
    const opposite = 8 - corner[d], beside = d[0] === "n" ? 1 : 7;
    return { art: { is: "streets", maps: [{ title: line("dirOf", { d: `@dir.${d}` }), plan: { cols: 3, rows: 3, places: [{ at: 4, name: "school" }, ...spots.map((at) => ({ at, name: nameAt(at) }))] } }] }, reply: choose(picture(nameAt(corner[d])), picture(nameAt(opposite)), picture(nameAt(beside))) };
  },
  "c03-03": ({ step, one }) => {
    const { lands, path } = one(TRIPS), art: Art = { is: "atlas", map: "region", labels: NEAR, path };
    return step % 2 ? { art, reply: order(lands.map((l) => words(`land.${l}`))) } : { ask: line("ask.c03-03-count"), art, reply: write("□", lands.length - 1, { labels: [line("borders")], slip: [String(lands.length)] }) };
  },
  "c03-04": ({ one, some, pick }) => {
    const [cheap, quick] = one(WAYS), fast = pick(1, 3), slow = fast + pick(4, 9), both = one([true, false]), limit = both ? slow + pick(0, 2) : pick(fast, slow - 2), low = pick(4, 12) * 10000, high = low + pick(5, 12) * 10000;
    const say = (key: string, way: string) => words(`send.${key}`, { x: `@by.${way}` }), rows = [[line(`by.${cheap}`), String(slow), riel(low)], [line(`by.${quick}`), String(fast), riel(high)]];
    return { art: report(some(rows, 2), { title: line("send.title", { c: `@cargo.${one(CARGO)}`, n: limit }), head: [line("send.way"), line("send.days"), line("send.cost")] }), reply: both ? choose(say("less", cheap), say("only", quick), say("less", quick)) : choose(say("only", quick), say("less", cheap), say("only", cheap)) };
  },
  "c03-05": (tools) => {
    const { step, one, some, by } = tools;
    if (step % 2 === 0) {
      const d = one(DIRS), pins = some(DIRS, 4).map((k) => ({ k, at: one(QUARTERS[k]) }));
      return { ask: line("ask.c03-05-pin"), reply: { type: "pin", map: "world", halves: true, pins: pins.map((p) => p.at), right: pins.findIndex((p) => p.k === d), find: line(`quarter.${d}`) } };
    }
    const all = by(3, 4, 4), names = until(() => some(Object.keys(HALVES), all), (list) => new Set(list.map((n) => HALVES[n][1])).size > 1);
    return { art: { is: "atlas", map: "world", halves: true, labels: [{ at: [-148, 0], line: line("equator") }, ...names.map((n) => ({ at: HALVES[n][0], line: line(`land.${n}`) }))] }, reply: { type: "sort", bins: [line("north"), line("south")], cards: names.map((n) => ({ art: words(`land.${n}`), bin: HALVES[n][1] })) } };
  },
  "c03-challenge": ({ one, some }) => {
    const { to, path } = one(SHIPS), p = { p: `@part.${to}` }, other = one(["africa", "europe", "southamerica"].filter((x) => x !== to));
    return { art: { is: "atlas", map: "world", path, labels: [{ at: [95, 45], line: line("part.asia") }, { at: [20, 8], line: line("part.africa") }, { at: [15, 55], line: line("part.europe") }, { at: [-60, -8], line: line("part.southamerica") }] }, reply: choose(words("trip.right", p), ...some([words("trip.back", p), words("trip.land", p), words("trip.right", { p: `@part.${other}` })], 2)) };
  },
};
/** C01 to C03: reading maps, rivers through the year, and the wider world. */
export const PLACES: Unit = { ...MAPS, ...RIVERS, ...WORLD };
