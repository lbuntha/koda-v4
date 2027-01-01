import { choose, inPlace, order, picture, text, words, write, type Art, type Unit } from "../../../kit/board";
import { both, line, named, report, sort, trial, type Side } from "./parts";

const ROCKS: Record<string, [look: string, colour: string]> = { "rock-grey-stripes": ["stripes", "grey"], "rock-red-stripes": ["stripes", "red"], "rock-grey-spots": ["spots", "grey"], "rock-pink-spots": ["spots", "pink"], "rock-smooth-black": ["smooth", "black"], "rock-smooth-white": ["smooth", "white"], "rock-clear-crystal": ["crystal", "clear"], "rock-purple-crystal": ["crystal", "purple"] };
const FOSSIL = [1, 2, 3, 4, 5].map((i) => words(`fossil.${i}`)), NEW = [1, 2, 3, 4, 5].map((i) => words(`today.${i}`)), WAS = ["sea", "forest", "pond", "desert"];
const ROCK: Unit = {
  "s09-01": ({ one, some, step }) => {
    const name = one(Object.keys(ROCKS)), [look, colour] = ROCKS[name], twin = Object.keys(ROCKS).find((r) => r !== name && ROCKS[r][0] === look)!, other = one(Object.keys(ROCKS).filter((r) => ROCKS[r][0] !== look));
    return { art: words(step > 2 ? "rock.not" : "rock.is", { look: `@rockLook.${look}`, colour: `@rockColour.${step > 2 ? ROCKS[twin][1] : colour}` }), reply: choose(picture(name), ...some([twin, other], 2).map(picture)) };
  },
  "s09-02": (tools) => ({ reply: sort(["isFossil", "notFossil"], both(tools, FOSSIL, NEW)) }),
  "s09-03": ({ some, by }) => { const letters = some(["A", "B", "C", "D", "E"], by(3, 4, 5)); return { art: { is: "beds", letters }, reply: order([...letters].reverse().map((l) => text(l))) }; },
  "s09-04": ({ one, some, pick }) => { const was = one(WAS); return { art: report([[line("foundHere"), line(`found.${was}${pick(1, 3)}`)], [line("rockHere"), line(`made.${was}`)]]), reply: choose(named(was, `was.${was}`), ...some(WAS.filter((w) => w !== was), 2).map((w) => named(w, `was.${w}`))) }; },
  "s09-05": ({ pick, some }) => { const i = pick(1, 6); return { art: words(`wonder.${i}`), reply: choose(words(`need.${i}`), ...some([1, 2, 3, 4, 5], 2).map((n) => words(`useless.${n}`))) }; },
  "s09-challenge": (tools) => ({ reply: sort(["goodClue", "weakClue"], both({ ...tools, by: (_, b) => b }, [1, 2, 3].map((i) => words(`strong.${i}`)), [1, 2, 3].map((i) => words(`weak.${i}`)))) }),
};

const CYCLE = [["pond", "cycle.pond"], ["sun", "cycle.rises"], ["cloud", "cycle.cloud"], ["rain", "cycle.rain"], ["river", "cycle.river"]];
const slopes = (soil: boolean): [Side, Side][] => [
  [{ label: "slope.steep", scene: { is: "slope", steep: true, soil }, level: 40 }, { label: "slope.gentle", scene: { is: "slope", soil }, level: 18 }],
  [{ label: "slope.heavy", scene: { is: "slope", steep: true, heavy: true, soil }, level: 46 }, { label: "slope.light", scene: { is: "slope", steep: true, soil }, level: 20 }],
];
const COVERS = [["grass", "grass"], ["straw", "wheat"], ["stones", "rock"], ["leaves", "leaf"]], ALONG = ["hill", "forest", "school", "farm", "stall", "city"], SPILLS = ["rubbish", "mud", "oil", "dye"];
const WATER: Unit = {
  "s10-01": ({ pick, by }) => { const from = pick(0, 4), all = Array.from({ length: pick(3, by(4, 4, 5)) }, (_, i) => CYCLE[(from + i) % 5]); return { art: words("startAt", { x: `@${all[0][1]}` }), reply: order(all.map(([p, k]) => named(p, k))) }; },
  "s10-02": (tools) => { const by = tools.pick(-3, 5), grass: [Side, Side] = [{ label: "slope.bare", scene: { is: "slope", steep: true }, level: 42 }, { label: "slope.grass", scene: { is: "slope", steep: true, cover: "grass" }, level: 20 }]; return { reply: trial(tools, tools.one([...slopes(false), grass]).map((s) => ({ ...s, level: s.level + by })) as [Side, Side], "unit.ran") }; },
  "s10-03": (tools) => { const by = tools.pick(-3, 5); return { reply: trial(tools, tools.one(slopes(true)).map((s) => ({ ...s, level: s.level + by })) as [Side, Side], "unit.soil") }; },
  "s10-04": (tools) => { const [key, cover] = tools.one(COVERS), by = tools.pick(0, 5); return { reply: trial(tools, [{ label: "slope.bare", scene: { is: "slope", steep: true, soil: true }, level: 36 + by }, { label: `slope.${key}`, scene: { is: "slope", steep: true, soil: true, cover }, level: 8 + by }], "unit.soil", { lower: true }) }; },
  "s10-05": ({ some, pick, one }) => {
    const row = [...some(ALONG, 3), "sea"], at = pick(1, 2);
    return { art: { is: "chains", title: line(`spill.${one(SPILLS)}`, { place: `@spot.${row[at]}` }), rows: [row.map((name) => ({ name, line: line(`spot.${name}`) }))] }, reply: sort(["couldReach", "cannotReach"], row.flatMap((name, i): [Art, 0 | 1][] => (i === at ? [] : [[named(name, `spot.${name}`), i > at ? 0 : 1]]))) };
  },
  "s10-challenge": ({ some, pick }) => {
    const low = pick(5, 9), rows = some([[low, low + 1, low], [low - 2, low + 9, low + 6], [low + 12, low + 10, low + 13]], 3), names = some(COVERS, 3);
    return { art: report(rows.map((r, i) => [line(`slope.${names[i][0]}`), ...r.map((n) => `${n} g`)]), { title: line("soilLost"), head: [line("coverWord"), "1", "2", "3"] }), reply: inPlace(names.map(([k]) => words(`slope.${k}`)), rows.findIndex((r) => r[0] === low)) };
  },
};

const WEATHER = [1, 2, 3, 4, 5, 6].map((i) => words(`weather.${i}`)), CLIMATE = [1, 2, 3, 4, 5, 6].map((i) => words(`climate.${i}`));
const month = (n: number) => ((n - 1 + 24) % 12) + 1, season = (from: number, long: number) => words("months", { from: month(from), to: month(from + long - 1) });
const WALLS: [Side, Side][] = [[{ label: "wall.high", scene: { is: "wall", high: 2 }, level: 3 }, { label: "wall.low", scene: { is: "wall", high: 1 }, level: 30 }], [{ label: "wall.bags", scene: { is: "wall", high: 2 }, level: 4 }, { label: "wall.none", scene: { is: "wall", high: 0 }, level: 45 }]];
const SKY: Unit = {
  "s11-01": ({ step, pick, by }) => {
    const unit = by(5, 5, 2), at = pick(4, 50 / unit - 1) * unit, art: Art = { is: "gauge", look: "rain", at, max: 50, by: unit, named: [0, 10, 20, 30, 40, 50] };
    if (step < 4) return { art, reply: write("□ mm", at, { slip: [String(at + unit)] }) };
    const before = pick(2, at - 3);
    return { art, reply: write(["□ mm", `□ − ${before} = □`], [at, at, at - before], { labels: [line("todayRain"), line("moreThan", { n: before })] }) };
  },
  "s11-02": ({ pick, by }) => {
    const from = pick(1, 12), long = by(6, 5, 4), wet = Array.from({ length: long }, (_, i) => month(from + i)), counts = Array.from({ length: 12 }, (_, i) => (wet.includes(i + 1) ? pick(15, 29) * 10 : pick(0, 5) * 10));
    return { art: { is: "columns", counts, max: 300, by: 100, unit: line("rainMm"), foot: line("month") }, reply: choose(season(from, long), season(from + long, long), season(from + 3, long)) };
  },
  "s11-03": (tools) => ({ reply: sort(["isWeather", "isClimate"], both(tools, WEATHER, CLIMATE)) }),
  "s11-04": (tools) => { const by = tools.pick(0, 6); return { reply: trial(tools, tools.one(WALLS).map((s) => ({ ...s, level: s.level + by })) as [Side, Side], "unit.inside", { lower: true }) }; },
  "s11-05": ({ pick, one }) => { const yes = one([true, false]), a = pick(1, 4) * 5, b = a + pick(2, 4) * 5, c = yes ? b - 5 : b + pick(1, 2) * 5, d = c + pick(2, 3) * 5, flip = one([true, false]), rows = [[a, b], [c, d]].map(([from, to], i) => ({ label: line(`town.${(i === 0) !== flip ? "a" : "b"}`), from, to })); return { art: { is: "ranges", rows, max: 65, by: 10, unit: line("rainMm") }, reply: inPlace([words("yes"), words("no")], yes ? 0 : 1) }; },
  "s11-challenge": ({ some, pick }) => {
    const dry = pick(2, 5) * 10, rows = some([[dry, dry + pick(5, 8) * 10], [dry + 60, pick(0, 1) * 10], [dry + 120, dry + 90]], 3), from = pick(1, 9);
    return { art: report(rows.map(([usual, last], i) => [line("monthN", { n: from + i }), `${usual} mm`, `${last} mm`]), { head: ["", line("usual"), line("lastYear")] }), reply: inPlace([0, 1, 2].map((i) => words("monthN", { n: from + i })), rows.findIndex(([n]) => n === dry)) };
  },
};
/** S09 to S11: rocks and fossils, water on the land, weather and climate. */
export const EARTH: Unit = { ...ROCK, ...WATER, ...SKY };
