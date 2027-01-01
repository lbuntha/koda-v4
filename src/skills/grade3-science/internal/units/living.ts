import { choose, inPlace, order, picture, words, write, type Art, type Unit } from "../../../kit/board";
import { both, line, named, report, sort, trial, until, type Side } from "./parts";

/** Each stage is a picture with its name. */
const CYCLES: Record<string, string[]> = { butterfly: ["leaf-egg", "caterpillar", "chrysalis", "butterfly"], frog: ["frog-eggs", "tadpole", "froglet", "frog"], hen: ["egg", "chick", "hen"], duck: ["egg", "duckling", "duck"], mango: ["mango-seed", "seedling", "tree-small", "tree-mango"], bean: ["seed", "plant-young", "plant-flower", "plant-fruit"] };
const KINDS = Object.keys(CYCLES), FAMILIES: Record<string, string[]> = { butterfly: ["leaf-egg", "caterpillar", "chrysalis"], frog: ["frog-eggs", "tadpole", "froglet"], hen: ["chick", "hen"], duck: ["duckling", "duck"], cat: ["kitten", "cat"], dog: ["puppy", "dog"], sheep: ["lamb", "sheep"], pig: ["piglet", "pig"] };
const stage = (name: string): Art => named(name, `stage.${name}`);
/** What is true of how each one grows. What is hard to say of an animal is left out of both lists. */
const GROWS: Record<string, { yes: string[]; no: string[] }> = {
  butterfly: { yes: ["egg", "differ"], no: ["milk", "water", "alike"] }, frog: { yes: ["egg", "differ", "water"], no: ["milk", "alike"] }, hen: { yes: ["egg"], no: ["milk", "water"] }, duck: { yes: ["egg"], no: ["milk"] }, turtle: { yes: ["egg", "alike"], no: ["milk", "differ"] },
  cat: { yes: ["milk", "alike"], no: ["egg", "water", "differ"] }, dog: { yes: ["milk", "alike"], no: ["egg", "water", "differ"] }, cow: { yes: ["milk", "alike"], no: ["egg", "water", "differ"] }, rabbit: { yes: ["milk"], no: ["egg", "water"] },
};
const FACTS = ["egg", "milk", "water", "alike", "differ"], FLOWERING = [["flower", "grow.opens"], ["bee", "grow.pollen"], ["seed", "grow.seeds"], ["apple", "grow.fruit"], ["soil", "grow.falls"], ["seedling", "grow.sprouts"]].map(([p, k]) => named(p, k));
const MYSTERY = ["hopper", "turtle", "palm"];
const LIFE: Unit = {
  "s06-01": ({ some, by }) => { const [a, b] = some(Object.keys(FAMILIES), 2), n = by(1, 2, 3), cards = (k: string, bin: 0 | 1) => some(FAMILIES[k], Math.min(FAMILIES[k].length, n + (n === 1 && !bin ? 1 : 0))).map((s): [Art, 0 | 1] => [stage(s), bin]); return { reply: sort([`family.${a}`, `family.${b}`], [...cards(a, 0), ...cards(b, 1)]) }; },
  "s06-02": ({ some, by }) => ({ reply: order(some([0, 1, 2, 3, 4, 5], by(3, 3, 4)).sort((a, b) => a - b).map((i) => FLOWERING[i])) }),
  "s06-03": ({ some, one }) => {
    const shared = ([a, b]: string[]) => FACTS.filter((f) => GROWS[a].yes.includes(f) && GROWS[b].yes.includes(f)), not = ([a, b]: string[]) => FACTS.filter((f) => GROWS[a].no.includes(f) || GROWS[b].no.includes(f));
    const pair = until(() => some(Object.keys(GROWS), 2), (p) => shared(p).length > 0 && not(p).length > 1);
    return { art: { is: "cards", cards: pair.map((name) => ({ name, line: line(`family.${name}`) })) }, reply: choose(words(`both.${one(shared(pair))}`), ...some(not(pair), 2).map((f) => words(`both.${f}`))) };
  },
  "s06-04": ({ one, pick, some }) => {
    const kind = one(KINDS), all = CYCLES[kind], at = pick(0, all.length - 1), others = [...new Set(KINDS.filter((k) => k !== kind).flatMap((k) => CYCLES[k]))].filter((s) => !all.includes(s));
    return { art: { is: "chains", rows: [all.map((name, i) => (i === at ? {} : { name, line: line(`stage.${name}`) }))] }, reply: choose(stage(all[at]), ...some(others, 2).map(stage)) };
  },
  "s06-05": ({ one, pick }) => {
    const kind = one(["butterfly", "frog", "mango", "bean"]), all = CYCLES[kind].slice(0, 3), days = all.map(() => pick(1, 3) * 5), starts = days.map((_, i) => days.slice(0, i).reduce((a, b) => a + b, 0)), at = pick(0, 2);
    return { art: { is: "ranges", rows: all.map((s, i) => ({ label: line(`stage.${s}`), from: starts[i], to: starts[i] + days[i] })), max: 45, by: 5, unit: line("day") }, reply: write(`${starts[at] + days[at]} − ${starts[at]} = □`, days[at], { labels: [line(`stage.${all[at]}`)], slip: [String(starts[at] + days[at])] }) };
  },
  "s06-challenge": ({ one, some, by }) => { const kind = one(MYSTERY); return { art: words(`mystery.${kind}`), reply: order(some([1, 2, 3, 4], by(3, 4, 4)).sort().map((i) => words(`mystery.${kind}${i}`))) }; },
};

const LEAVES = ["round", "long", "pointed"], COLOURS = ["white", "pink", "red", "purple"];
const BORN = [1, 2, 3, 4, 5, 6].map((i) => words(`born.${i}`)), GREW = [1, 2, 3, 4, 5, 6].map((i) => words(`grew.${i}`));
const TRAITS = ["duck", "cactus", "penguin", "owl", "turtle", "fish", "camel", "caterpillar"];
/** A claim, what shows that it is wrong, and two that fit it. */
const CLAIMS: [claim: string, no: string[], yes: string[]][] = [["birds", ["penguin"], ["owl", "bird"]], ["legs", ["frog", "turtle"], ["dog", "cat", "rabbit"]], ["eggs", ["snake-big", "turtle", "frog"], ["hen", "duck"]], ["fruit", ["banana"], ["orange", "apple"]], ["babies", ["tadpole", "caterpillar"], ["kitten", "lamb", "puppy"]], ["leaves", ["cactus"], ["banana-plant", "palm"]], ["fly", ["bee", "butterfly"], ["owl", "bird"]]];
const ALIKE: Unit = {
  "s07-01": ({ some, by }) => { const unit = by(5, 5, 2), counts = until(() => some([1, 2, 3, 4, 5, 6], 3).map((n) => n * unit), (c) => Math.max(...c) - Math.min(...c) >= unit * 2), hi = Math.max(...counts), lo = Math.min(...counts); return { art: { is: "heights", counts, max: unit * 6, by: unit }, reply: write("□ − □ = □", [hi, lo, hi - lo], { slip: [hi, lo, hi].map(String) }) }; },
  "s07-02": ({ some }) => {
    const [leaf, leaf2] = some(LEAVES, 2), [flower, flower2] = some(COLOURS, 2), young = (l: string, f: string) => words("young", { leaf: `@leafShape.${l}`, flower: `@flowerColour.${f}` });
    return { art: report([[line("parent"), line(`leafShape.${leaf}`), line(`flowerColour.${flower}`)]], { head: ["", line("leaves"), line("flowers")] }), reply: choose(young(leaf, flower), young(leaf, flower2), young(leaf2, flower)) };
  },
  "s07-03": (tools) => ({ reply: sort(["bornWith", "grewThat"], both(tools, BORN, GREW)) }),
  "s07-04": ({ one, some }) => { const at = one(TRAITS); return { art: { is: "cards", cards: [{ name: at, line: line(`trait.${at}`) }] }, reply: choose(words(`helps.${at}`), ...some(TRAITS.filter((x) => x !== at), 2).map((x) => words(`helps.${x}`))) }; },
  "s07-05": ({ one, some }) => { const [claim, no, yes] = one(CLAIMS); return { art: words(`claim.${claim}`), reply: choose(picture(one(no)), ...some(yes, 2).map(picture)) }; },
  "s07-challenge": ({ one, pick }) => {
    const shows = one([0, 1, 2]), tall = pick(18, 26), short = tall - pick(6, 11), both2 = shows === 2;
    // When two things changed, nobody can tell which one did it.
    return { art: report([[line("lightRow"), line("hours", { n: 6 }), line("hours", { n: 2 })], [line("water"), line("cups", { n: shows === 1 ? 2 : both2 ? 3 : 1 }), line("cups", { n: shows === 1 ? 2 : 1 })], [line("height"), `${tall} cm`, `${shows === 1 ? tall : short} cm`]], { head: ["", "A", "B"] }), reply: inPlace([words("grown.helped"), words("grown.none"), words("grown.unsure")], shows) };
  },
};

const CHAINS = [["grass", "rabbit", "fox"], ["leaf", "caterpillar", "bird"], ["wheat", "mouse", "owl"], ["corn", "hen", "fox"], ["leaf", "bug", "frog", "snake-big"], ["wheat", "mouse", "snake-big"], ["grass", "goat", "lion"], ["leaf", "snail", "duck"]];
const food = (name: string): Art => named(name, `food.${name}`);
/** The one that belongs in both chains, the two chains, and two that do not. */
const JOINS: [both: string, chains: (string | null)[][], not: string[]][] = [
  ["grass", [[null, "rabbit", "fox"], [null, "goat", "lion"]], ["bird", "owl"]], ["mouse", [["wheat", null, "owl"], ["seed", null, "snake-big"]], ["goat", "lion"]], ["frog", [["bug", null, "snake-big"], ["bee", null, "fox"]], ["goat", "rabbit"]], ["hen", [["corn", null, "fox"], ["worm", null, "snake-big"]], ["lion", "rabbit"]],
  ["leaf", [[null, "caterpillar", "bird"], [null, "snail", "duck"]], ["fox", "owl"]], ["rabbit", [["carrot-big", null, "fox"], ["grass", null, "snake-big"]], ["bird", "lion"]], ["fox", [["corn", "hen", null], ["grass", "rabbit", null]], ["goat", "snail"]],
];
const PONDS: [Side, Side][] = ([["plants", "bare"], ["deep", "dry"], ["clean", "dirty"], ["few", "fished"]] as const).map(([good, state]) => [{ label: `pond.${good}`, scene: { is: "pond", from: 8, state: "well" }, level: 10 }, { label: `pond.${state}`, scene: { is: "pond", from: 8, state }, level: 3 }]);
const PLANS = ["weeds", "rubbish", "rest", "rocks"], ANIMALS = [["fish", "food.fish"], ["frog", "food.frog"], ["duck", "food.duck"], ["turtle", "food.turtle"], ["crab", "food.crab"]];
const WEBS: Unit = {
  "s08-01": ({ one, by }) => { const all = one(CHAINS.filter((c) => c.length <= by(3, 4, 4))), links = all.slice(1).map((eater, i) => line("eats", { eater: `@food.${eater}`, eaten: `@food.${all[i]}` })); return { art: { is: "clues", lines: links.reverse() }, reply: order(all.map(food)) }; },
  "s08-02": ({ one, some }) => { const [right, chains, not] = one(JOINS); return { art: { is: "chains", rows: some(chains, 2).map((c) => c.map((name) => (name ? { name } : {}))) }, reply: choose(food(right), ...not.map(food)) }; },
  "s08-03": (tools) => { const [a, b] = tools.one(PONDS), by = tools.pick(-1, 1); return { reply: trial(tools, [{ ...a, level: a.level + by }, { ...b, level: b.level + by }], "unit.fish", { most: 12 }) }; },
  "s08-04": ({ some, pick }) => {
    // The plan that helped most is not the one that ends with most fish.
    const gain = pick(12, 20), from = pick(8, 14), rows = some([[from, from + gain], [from + gain, from + gain + pick(2, 6)], [from + pick(3, 8), from + pick(9, 11)]], 3), names = some(PLANS, 3);
    return { art: report(rows.map(([a, b], i) => [line(`save.${names[i]}`), String(a), String(b)]), { head: [line("planWord"), line("before"), line("after")] }), reply: inPlace(names.map((n) => words(`save.${n}`)), rows.findIndex(([a, b]) => b - a === gain)) };
  },
  "s08-05": ({ one, pick, some }) => {
    const [name, key] = one(ANIMALS), fell = one([true, false]), a = pick(12, 20), b = a + (fell ? -1 : 1) * pick(4, 8), down = ["died", "left", "eaten"], up = ["born", "came", "safe"];
    return { art: { is: "cards", cards: [{ name, label: String(a), line: line("before") }, { name, label: String(b), line: line("after") }], signs: [">"] }, reply: sort(["couldBe", "couldNot"], [...some(fell ? down : up, 2).map((k): [Art, 0] => [words(`why.${k}`, { animal: `@${key}` }), 0]), ...some(fell ? up : down, 2).map((k): [Art, 1] => [words(`why.${k}`, { animal: `@${key}` }), 1])]) };
  },
  "s08-challenge": ({ pick }) => { const a = pick(20, 30), lost = pick(8, 14), more = pick(5, 12); return { art: { is: "clues", lines: [line("foodStart", { n: a }), line("foodLost", { n: lost }), line("foodMore", { n: more })] }, reply: write([`${a} − ${lost} = □`, `□ + ${more} = □`], [a - lost, a - lost, a - lost + more], { labels: [line("dryWeek"), line("newPlants")] }) }; },
};
/** S06 to S08: how living things grow, how they differ, and what they eat. */
export const LIVING: Unit = { ...LIFE, ...ALIKE, ...WEBS };
