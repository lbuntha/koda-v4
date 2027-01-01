import { choose, inPlace, order, text, words, type Art, type Cell, type Scene, type Unit } from "../../../kit/board";
import { both, line, named, report, seen, sort, trial, until, type Side } from "./parts";

const letters = (n: number) => Array.from({ length: n }, (_, i) => text("ABC"[i]));
const GROUNDS: Side[] = [["smooth", 46], ["mat", 32], ["grass", 20], ["sand", 9]].map(([ground, level]) => ({ label: `roll.${ground}`, scene: { is: "roll", ground } as Scene, level: Number(level) }));
const MOVE: Unit = {
  "s02-01": ({ step, pick, some }) => {
    // From the second question on, the cart in front is not the one that went farthest.
    const ends = () => { const [a, b, c] = some([4, 5, 6, 7, 8, 9], 3).sort((x, y) => x - y); return some([a, b, c], 3).map((far) => { const from = step === 1 ? 0 : pick(0, 4); return { from, to: from + far }; }); };
    const far = (r: { from: number; to: number }) => r.to - r.from, top = (list: number[]) => list.filter((n) => n === Math.max(...list)).length === 1;
    const rows = until(ends, (list) => { const f = list.map(far), t = list.map((r) => r.to); return t.every((n) => n <= 12) && top(t) && (step === 1 || f.indexOf(Math.max(...f)) !== t.indexOf(Math.max(...t))); }), farthest = rows.map(far);
    return { art: { is: "race", rows, max: 12 }, reply: inPlace(letters(3), farthest.indexOf(Math.max(...farthest))) };
  },
  "s02-02": (tools) => {
    const { pick, step } = tools, side = (left: number, right: number): Side => ({ label: left === right ? "push.equal" : left > right ? "push.left" : "push.right", scene: { is: "push", left, right }, level: Math.abs(left - right) * 8 });
    const n = pick(1, 4), m = until(() => pick(1, 4), (x) => x !== n), k = pick(1, 4);
    return { reply: trial(tools, step === 4 ? [side(n, n), side(m, m)] : [side(k, k), side(n, m)], "unit.moved") };
  },
  "s02-03": (tools) => { const [a, b] = tools.some(GROUNDS, 2), by = tools.pick(-2, 2); return { reply: trial(tools, [{ ...a, level: a.level + by }, { ...b, level: b.level + by }], "unit.rolled") }; },
  "s02-04": ({ one, pick }) => {
    const shows = one([0, 1, 2]), base = pick(20, 40), gap = pick(5, 12), low = [0, 1, 2].map(() => base + pick(0, 3)), high = low.map((n) => n + gap - pick(0, 1));
    // No clear winner: each of them is ahead at least once.
    const turned = pick(0, 2), a = shows === 0 ? high : shows === 1 ? low : low.map((n, i) => (i === turned ? n + 4 : n)), b = shows === 0 ? low : shows === 1 ? high : low.map((n, i) => (i === turned ? n : n + 4));
    return { art: report([[line("cartA"), ...a.map((n) => `${n} cm`)], [line("cartB"), ...b.map((n) => `${n} cm`)]], { head: [line("test"), "1", "2", "3"] }), reply: inPlace([words("shows.a"), words("shows.b"), words("shows.none")], shows) };
  },
  "s02-05": ({ pick, one, by }) => {
    const unit = one(by([10], [5, 10], [2, 5, 20])), moves = until(() => [pick(1, 2), pick(0, 2), pick(0, 2), pick(0, 2)], (m) => { const all = m.reduce((a, b) => a + b, 0); return all > 2 && all < 6; });
    const want = moves.map((_, i) => moves.slice(0, i + 1).reduce((a, b) => a + b, 0) * unit);
    return { art: report([[line("distance"), ...want.map(String)]], { head: [line("seconds"), "1", "2", "3", "4"] }), reply: { type: "plot", want, by: unit, rows: 5, up: line("distance"), along: line("seconds") } };
  },
  "s02-challenge": ({ some, pick }) => {
    const low = pick(8, 14), rows = some([[low, low + 1, low], [low + 4, low - 1, low + 6], [low + 8, low + 9, low + 7]], 3);
    return { art: report(rows.map((r, i) => ["ABC"[i], ...r.map((n) => `${n} cm`)]), { title: line("stopSoon"), head: [line("surface"), "1", "2", "3"] }), reply: inPlace(letters(3), rows.findIndex((r) => r[0] === low)) };
  },
};

const STICKS = ["iron-nail", "iron-ring", "iron-ball", "pin"], DOES_NOT = ["plank", "cup-glass", "cloth", "paper", "leaf", "penny", "ball-wood", "sock"];
const ENDS = [["N", "S"], ["S", "N"], ["N", "N"], ["S", "S"]] as const, SHEETS = ["paper", "cloth", "card", "plastic", "glass"];
const catches = (rows: number[][], title: ReturnType<typeof line>, head: Cell[]): Art => report(rows.map((r, i) => ["ABC"[i], ...r.map((n) => `${n} g`)]), { title, head });
const MAGNETS: Unit = {
  "s03-01": (tools) => {
    const { step, some, one } = tools, kinds = step === 2 ? one([0, 2]) : step === 4 ? one([0, 1, 2]) : 1, picked = [...some(STICKS, kinds), ...some(DOES_NOT, 2 - kinds)];
    return { reply: trial(tools, picked.map((name): Side => ({ label: `thing.${name}`, scene: { is: "lift", name }, level: STICKS.includes(name) ? 9 : 0 })) as [Side, Side], "unit.lifted", { same: "same.both", most: 10 }) };
  },
  "s03-02": ({ some }) => ({ reply: seen({ some }, some(ENDS, 2).map(([left, right]) => ({ label: `poles.${left}${right}`, scene: { is: "poles", left, right }, yes: left !== right })), ["pulled", "pushed"]) }),
  "s03-03": (tools) => {
    const near = tools.pick(1, 4), far = near + tools.pick(6, 12), side = (n: number, level: number, gap: number): Side => ({ label: `gap:${n}`, scene: { is: "clips", gap }, level });
    return { reply: trial(tools, [side(near, 10, 8), side(far, tools.pick(2, 5), 30)], "unit.clips", { most: 12 }) };
  },
  "s03-04": ({ pick, some }) => {
    const need = pick(20, 60), good = need + pick(1, 6), rows = some([[good], [good + pick(8, 30)], [need - pick(1, 8)]], 3);
    return { art: catches(rows, line("mustHold", { n: need }), [line("magnet"), line("holds")]), reply: inPlace(letters(3), rows.findIndex(([n]) => n === good)) };
  },
  "s03-05": (tools) => {
    const level = tools.pick(7, 9), sheet = (key: string, n: number): Side => ({ label: `sheet.${key}`, scene: { is: "clips", gap: 20, sheet: true }, level: n }), [a, b] = tools.some(SHEETS, 2);
    return { reply: trial(tools, tools.step % 2 ? [sheet(a, level), sheet("iron", 2)] : [sheet(a, level), sheet(b, level)], "unit.clips", { most: 12 }) };
  },
  "s03-challenge": ({ pick, some }) => {
    const need = pick(20, 50), rows = some([[need + 2, need, need + 3], [need + 9, need - 3, need + 12], [need - 1, need + 1, need - 2]], 3);
    return { art: catches(rows, line("mustHold", { n: need }), [line("magnet"), "1", "2", "3"]), reply: inPlace(letters(3), rows.findIndex((r) => r.every((n) => n >= need))) };
  },
};

/** What each material did in three tests. */
const MATERIALS = { cloth: ["soaks", "blocks", "bends"], towel: ["soaks", "blocks", "bends"], plastic: ["keeps", "through", "bends"], rubber: ["keeps", "blocks", "bends"], glass: ["keeps", "through", "stiff"], metal: ["keeps", "blocks", "stiff"], wood: ["soaks", "blocks", "stiff"] } as const;
type Material = keyof typeof MATERIALS;
const JOBS = { raincoat: ["keeps", "bends"], dry: ["soaks", "bends"], window: ["through", "stiff"], roof: ["keeps", "blocks", "stiff"] } as const;
const fits = (m: Material, job: keyof typeof JOBS) => JOBS[job].every((need) => (MATERIALS[m] as readonly string[]).includes(need));
const MIXES = { pebbleSand: "sieve", beanRice: "sieve", nailRice: "magnet", pinSand: "magnet", sandWater: "filter", mudWater: "filter", saltWater: "dry", sugarWater: "dry" } as const;
const WAYS = ["sieve", "magnet", "filter", "dry"] as const, GRAINS = [["salt", true], ["sugar", true], ["sand", false], ["pebbles", false]] as const;
const BACK = [["ice-half", "back.ice"], ["cup-glass", "back.salt"], ["cloth", "back.cloth"], ["bowl", "back.beans"], ["clay", "back.clay"]].map(([p, k]) => named(p, k));
const GONE = [["fire", "gone.wood"], ["pan", "gone.egg"], ["bread", "gone.bread"], ["iron-nail", "gone.rust"], ["candle", "gone.candle"]].map(([p, k]) => named(p, k));
const MIX: Unit = {
  "s04-01": ({ one, some }) => {
    const all = Object.keys(MATERIALS) as Material[], job = one(Object.keys(JOBS) as (keyof typeof JOBS)[]), right = one(all.filter((m) => fits(m, job))), rows = some([right, ...some(all.filter((m) => !fits(m, job)), 2)], 3);
    return { art: report(rows.map((m) => [line(`material.${m}`), ...MATERIALS[m].map((p) => line(`did.${p}`))]), { title: line(`job.${job}`), head: ["", line("did.water"), line("did.light"), line("did.bend")] }), reply: inPlace(rows.map((m) => words(`material.${m}`)), rows.indexOf(right)) };
  },
  "s04-02": ({ some }) => ({ reply: seen({ some }, some(GRAINS, 2).map(([grain, melts]) => ({ label: `grain.${grain}`, scene: { is: "glass", grain, melts }, yes: melts })), ["dissolved", "stayed"]) }),
  "s04-03": ({ one, some }) => { const mix = one(Object.keys(MIXES) as (keyof typeof MIXES)[]), way = MIXES[mix], none = way === "filter" ? ["sieve", "magnet"] : some(WAYS.filter((w) => w !== way), 2); return { art: words(`mix.${mix}`), reply: choose(words(`way.${way}`), ...none.map((w) => words(`way.${w}`))) }; },
  "s04-04": (tools) => ({ reply: sort(["canBack", "cannotBack"], both(tools, BACK, GONE)) }),
  "s04-05": (tools) => {
    const base = tools.pick(0, 3), pairs: [Side, Side][] = [[{ label: "dish.wide", scene: { is: "dish", wide: true }, level: 24 }, { label: "dish.narrow", scene: { is: "dish" }, level: 8 }], [{ label: "dish.sun", scene: { is: "dish", wide: true, sky: "sun" }, level: 26 }, { label: "dish.shade", scene: { is: "dish", wide: true, sky: "shade" }, level: 12 }], [{ label: "dish.open", scene: { is: "dish", wide: true }, level: 22 }, { label: "dish.lid", scene: { is: "dish", wide: true, lid: true }, level: 3 }]];
    return { reply: trial(tools, tools.one(pairs).map((s) => ({ ...s, level: s.level + base })) as [Side, Side], "unit.lost") };
  },
  "s04-challenge": ({ one }) => { const kind = one(["pebbles", "nails"]); return { art: words(`recover.${kind}`), reply: order([1, 2, 3].map((i) => words(`recover.${kind}${i}`))) }; },
};

const SOURCES = [["sun", "light.sun"], ["lamp-on", "light.lamp"], ["torch", "light.torch"], ["candle", "light.candle"]], SEEN = [["leaf", "see.leaf"], ["book", "see.book"], ["ball", "see.ball"], ["cup", "see.cup"], ["flower", "see.flower"]];
const PLACES = { wall: "bell", market: "light", field: "light", fog: "bell", music: "light", hill: "bell" } as const;
const PLACE = Object.keys(PLACES) as (keyof typeof PLACES)[];
const COVERS: Side[] = [["none", 10], ["paper", 7], ["cloth", 4], ["pillow", 1]].map(([key, level], cover) => ({ label: `cover.${key}`, scene: { is: "noise", cover }, level: Number(level) }));
const STRINGS: [Side, Side][] = [
  [{ label: "string.short", scene: { is: "string" }, level: 90 }, { label: "string.long", scene: { is: "string", long: true }, level: 40 }],
  [{ label: "string.tight", scene: { is: "string", long: true }, level: 80 }, { label: "string.loose", scene: { is: "string", long: true, loose: true }, level: 30 }],
  [{ label: "string.thin", scene: { is: "string", long: true }, level: 75 }, { label: "string.thick", scene: { is: "string", long: true, thick: true }, level: 35 }],
];
const WAVES: Unit = {
  "s05-01": ({ one, step }) => {
    const from = one(SOURCES), to = one(SEEN), path = [from, to, ...(step > 2 ? [["mirror", "see.mirror"]] : []), ["eyes", "see.eye"]];
    return { ...(step > 2 ? { ask: { key: "ask.s05-01-mirror" } } : {}), reply: order(path.map(([p, k]) => named(p, k))) };
  },
  "s05-02": (tools) => { const [a, b] = tools.some([["near", 0.12, 40], ["middle", 0.5, 22], ["wall", 0.9, 12]] as const, 2), by = tools.pick(0, 3), side = ([key, at, level]: readonly [string, number, number]): Side => ({ label: `ball.${key}`, scene: { is: "shadow", at }, level: level + by }); return { reply: trial(tools, [side(a), side(b)], "unit.shadow") }; },
  "s05-03": (tools) => { const by = tools.pick(-4, 6); return { reply: trial(tools, tools.one(STRINGS).map((s) => ({ ...s, level: s.level + by })) as [Side, Side], "unit.shakes") }; },
  "s05-04": (tools) => { const place = tools.one(PLACE), side = (by: "light" | "bell"): Side => ({ label: `signal.${by}`, scene: { is: "signal", by }, level: PLACES[place] === by ? 9 : tools.pick(1, 2) }); return { art: words(`place.${place}`), reply: trial(tools, [side("light"), side("bell")], "unit.got", { most: 10 }) }; },
  "s05-05": (tools) => ({ reply: trial(tools, tools.some(COVERS, 2) as [Side, Side], "unit.loud", { lower: true, most: 10 }) }),
  "s05-challenge": ({ some }) => ({ reply: { type: "parts", rows: [...some(PLACE.filter((p) => PLACES[p] === "light"), 1), ...some(PLACE.filter((p) => PLACES[p] === "bell"), 1)].sort().map((p) => ({ about: line(`place.${p}`), options: [line("signal.light"), line("signal.bell")], right: PLACES[p] === "light" ? 0 : 1 })) } }),
};
/** S02 to S05: moving, magnets, mixing, light and sound. */
export const PHYSICS: Unit = { ...MOVE, ...MAGNETS, ...MIX, ...WAVES };
