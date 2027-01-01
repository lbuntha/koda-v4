import { choose, inPlace, words, type Art, type Unit } from "../../../kit/board";
import type { MapLabel, Spot } from "../../../kit/board/maps";
import { compose, keys, line, oneOf, report, riel, sortInto, until } from "./parts";

/** Temples of Cambodia: province, the century it was mostly built in, and where it stands. Sources: docs/grade3/community-keys.md. */
export const TEMPLES: Record<string, { p: string; c: string; at: Spot }> = {
  angkor: { p: "sr", c: "c1100", at: [103.87, 13.41] }, srei: { p: "sr", c: "c900", at: [103.96, 13.6] }, ko: { p: "sr", c: "c800", at: [103.97, 13.34] }, sambor: { p: "kt", c: "c600", at: [105.04, 12.87] },
  kohker: { p: "pv", c: "c900", at: [104.54, 13.78] }, vihear: { p: "pv", c: "c1000", at: [104.68, 14.39] }, chisor: { p: "tk", c: "c1000", at: [104.82, 11.18] },
};
/** Where each province's name goes on the map, clear of its temples. */
const NAMES: MapLabel[] = [[103.0, 13.75, "sr"], [105.7, 12.5, "kt"], [105.75, 14.1, "pv"], [104.1, 11.15, "tk"]].map(([x, y, p]) => ({ at: [x, y] as Spot, line: line(`p.${p}`) }));
const HEARD = ["sok", "dara", "maly", "vannak"], THINGS = ["krama", "basket", "pot", "drum"], CUSTOMS = ["cakes", "kite", "lamp", "song", "boat"];
const HERITAGE: Unit = {
  "c09-01": ({ pick, step, some }) => {
    const m = `mem.${pick(1, 4)}`, kind = step === 1 ? "s" : some(["s", "f", "l"], 1)[0], others = ["s", "f", "l"].filter((k) => k !== kind);
    return { ...(kind === "s" ? {} : { ask: line(kind === "f" ? "ask.c09-01-first" : "ask.c09-01-second") }), art: { is: "clues", lines: [line(`${m}.a`), line(`${m}.b`)] }, reply: choose(words(`${m}.${kind}`), ...others.map((k) => words(`${m}.${k}`))) };
  },
  "c09-02": ({ one, pick, some }) => {
    const asked = pick(6, 14), kind = one(["some", "some", "all", "none"]), yes = kind === "all" ? asked : kind === "none" ? 0 : pick(2, asked - 2);
    return { art: report([[line("found.yes"), String(yes)], [line("found.no"), String(asked - yes)]], { title: line("found.title", { n: asked, x: `@custom.${one(CUSTOMS)}` }) }), reply: choose(words(`found.${kind}`), words("found.every"), words(`found.${some(["some", "all", "none"].filter((k) => k !== kind), 1)[0]}`)) };
  },
  "c09-03": ({ one, some, step }) => {
    const ids = Object.keys(TEMPLES), at = one(ids), { p, c } = TEMPLES[at], rest = ids.filter((t) => t !== at), cells = (t: string) => [line(`t.${t}`), line(`p.${TEMPLES[t].p}`), line(TEMPLES[t].c)], head = [line("temple"), line("province"), line("built")];
    if (step % 2 === 0) {
      // Only the date is known: look it up, read the province, and find that on the map.
      const far = until(() => some(rest, 2), (two) => [at, ...two].every((a, i, all) => all.slice(i + 1).every((b) => TEMPLES[a].p !== TEMPLES[b].p && TEMPLES[a].c !== TEMPLES[b].c))), three = some([at, ...far], 3);
      return { ask: line("ask.c09-03-map"), art: report(some(three, 3).map(cells), { head }), reply: { type: "pin", map: "cambodia", labels: NAMES, pins: three.map((t) => TEMPLES[t].at), right: three.indexOf(at), find: line("note.date", { c: `@${c}` }) } };
    }
    const samePlace = rest.filter((t) => TEMPLES[t].p === p), sameDate = rest.filter((t) => TEMPLES[t].c === c), near = [...some(samePlace, 1), ...some(sameDate, 1)], two = [...near, ...some(rest.filter((t) => !near.includes(t)), 2)].slice(0, 2);
    return { art: report(some([at, ...two], 3).map(cells), { title: line("note.both", { p: `@p.${p}`, c: `@${c}` }), head }), reply: choose(words(`t.${at}`), ...two.map((t) => words(`t.${t}`))) };
  },
  "c09-04": (tools) => oneOf(tools, "keep", 7),
  "c09-05": (tools) => {
    const { one, pick } = tools, t = one(THINGS), w = { w: `@who.${one(HEARD)}` }, n = pick(1, 2), u = (i: number) => ({ u: `@use.${t}${i}` });
    return { art: words("label.note", { t: `@thing.${t}`, ...w, ...u(n) }), reply: compose(tools, [{ about: "label.who", right: line("label.right", w), others: [line("label.every")] }, { about: "label.what", right: line("label.use", u(n)), others: [line("label.useAll", u(n)), line("label.use", u(3 - n))] }, { about: "label.end", others: [1, 2, 3].map((i) => line(`label.end${i}`)) }], ["label.c1", "label.c2", "label.c3"]) };
  },
  "c09-challenge": ({ one, some }) => {
    const t = one(THINGS), [a, b] = some(HEARD, 2), [x, y] = some([1, 2], 2).map((i) => `@use.${t}${i}`), who = { a: `@who.${a}`, b: `@who.${b}` };
    return { art: report([[line(`who.${a}`), line("said.use", { u: x })], [line(`who.${b}`), line("said.use", { u: y })]], { title: line(`thing.${t}`) }), reply: choose(words("fair.both", { ...who, x, y }), words("fair.both", { ...who, x: y, y: x }), words("fair.every", { x, y })) };
  },
};

const PARTS = ["when", "where", "many"] as const;
const DETECTIVES: Unit = {
  "c10-01": ({ pick, by }) => {
    const step = by(10, 10, 5), from = by(1940, 1950, 1980), to = by(2020, 2020, 2025), named = by([1940, 1960, 1980, 2000, 2020], [1950, 1990, 2020], [1980, 2000, 2020]), want = until(() => from + pick(1, (to - from) / step - 1) * step, (y) => !named.includes(y));
    return { art: words(`event.${pick(1, 5)}`, { n: String(want) }), reply: { type: "mark", from, to, by: step, named, want, look: "line", years: true } };
  },
  "c10-02": (tools) => ({ reply: sortInto(tools, ["sawIt", "heardIt"], [keys("saw.", 6), keys("heard.", 6)]) }),
  "c10-03": ({ one, some, pick, step }) => {
    const off = one(PARTS), many = pick(8, 20), two = (k: (typeof PARTS)[number]): [Art | string, string] | string[] => (k === "many" ? [String(many), String(many + pick(2, 5))] : some([1, 2, 3], 2).map((i) => `${k}.${i}`)), who = some(HEARD, 2);
    const rows = PARTS.map((k) => { const [a, b] = two(k) as string[], show = (v: string) => (k === "many" ? v : line(v)); return [line(`part.${k}`), show(a), show(k === off ? b : a)]; });
    return { ...(step % 2 ? {} : { ask: line("ask.c10-03-settle") }), art: report(rows, { head: ["", ...who.map((w) => line(`who.${w}`))] }), reply: step % 2 ? inPlace(PARTS.map((k) => words(`part.${k}`)), PARTS.indexOf(off)) : choose(words(`settle.${off}`), ...PARTS.filter((k) => k !== off).map((k) => words(`settle.${k}`))) };
  },
  "c10-04": (tools) => ({ reply: sortInto({ ...tools, by: (a, b) => tools.by(a, b, b) }, ["caused", "after"], [keys("cause.", 6), keys("later.", 6)]) }),
  "c10-05": ({ pick }) => { const m = `miss.${pick(1, 7)}`; return { art: words(`${m}.q`), reply: choose(words(`${m}.a`), words(`${m}.b`), words(`${m}.c`)) }; },
  "c10-challenge": ({ one, pick }) => {
    const it = one(["market", "school", "bridge"]), sign = pick(1960, 1985), photo = sign - pick(6, 20), n = (y: number) => ({ n: String(y) });
    return { art: report([[line("old.sign"), line(`old.began.${it}`, n(sign))], [line("old.photo"), line(`old.seen.${it}`, n(photo))]]), reply: choose(words("revise.by", n(photo)), words("revise.not", n(sign)), words("revise.start", n(sign))) };
  },
};

/** Real people, and the years they lived. Sources: docs/grade3/community-keys.md. */
export const HEROES: Record<string, [born: number, died: number]> = { braille: [1809, 1852], nightingale: [1820, 1910], jenner: [1749, 1823], anning: [1799, 1847], nath: [1883, 1969], molyvann: [1926, 2017], maathai: [1940, 2011] };
const KIDS = ["dara", "sophea", "rith", "maly", "chan", "bopha"], TASKS = ["plan", "money", "build", "food"], PROJECTS = ["well", "library", "bridge", "garden"];
const AID: Record<string, { people: number; days: number; cost: number }[]> = { "1": [{ people: 40, days: 1, cost: 60000 }, { people: 120, days: 30, cost: 900000 }], "2": [{ people: 30, days: 2, cost: 80000 }, { people: 90, days: 40, cost: 700000 }], "3": [{ people: 20, days: 3, cost: 100000 }, { people: 200, days: 90, cost: 980000 }] };
const k = (name: string) => `@kid.${name}`;
const HELPERS: Unit = {
  "c11-01": ({ some, pick }) => {
    const { year, three } = until(() => ({ year: pick(178, 201) * 10, three: some(Object.keys(HEROES), 3) }), ({ year: y, three: t }) => t.filter((h) => HEROES[h][0] < y && y < HEROES[h][1]).length === 1 && t.every((h) => !HEROES[h].includes(y)));
    return { art: report(three.map((h) => [line(`hero.${h}`), ...HEROES[h].map(String)]), { title: line("alive", { n: String(year) }), head: [line("name"), line("born"), line("died")] }), reply: inPlace(three.map((h) => words(`hero.${h}`)), three.findIndex((h) => HEROES[h][0] < year && year < HEROES[h][1])) };
  },
  "c11-02": (tools) => oneOf(tools, "did", 7),
  "c11-03": ({ some, one, step }) => {
    const alone = step > 1 && one([true, false, false]), [a, b, c] = some(KIDS, 3), jobs = some(TASKS, 3), who = alone ? [a, a, a] : one([[a, b, c], [a, b, a], [a, b, b]]), two = words("team.two", { a: k(a), b: k(b) });
    return { art: report(jobs.map((j, i) => [line(`kid.${who[i]}`), line(`task.${j}`)]), { title: line(`project.${one(PROJECTS)}`), head: [line("name"), line("done")] }), reply: alone ? choose(words("team.all", { a: k(a) }), two, words("team.none", { a: k(a) })) : choose(two, words("team.all", { a: k(a) }), words("team.none", { a: k(b) })) };
  },
  "c11-04": ({ one, some, pick }) => {
    const id = one(Object.keys(AID)), asked = one(["more", "sooner", "cheaper"] as const), by = pick(0, 3), two = some([0, 1], 2), at = two.map((i) => ({ name: `aid.${id}${"ab"[i]}`, ...AID[id][i], people: AID[id][i].people + by * 5 })), best = asked === "more" ? (at[0].people > at[1].people ? 0 : 1) : asked === "sooner" ? (at[0].days < at[1].days ? 0 : 1) : at[0].cost < at[1].cost ? 0 : 1;
    return { art: report([[line("help.people"), ...at.map((w) => String(w.people))], [line("help.days"), ...at.map((w) => String(w.days))], [line("help.cost"), ...at.map((w) => riel(w.cost))]], { title: line(`help.${asked}`), head: ["", ...at.map((w) => line(w.name))] }), reply: inPlace(at.map((w) => words(w.name)), best) };
  },
  "c11-05": ({ some, one }) => {
    const [a, b, c, d] = some(KIDS, 4), jobs = some(TASKS, 3), p = one(PROJECTS);
    return { art: report(some([a, b, c], 3).map((n, i) => [line(`kid.${n}`), line(`task.${jobs[i]}`)]), { title: line("sign.one", { p: `@project.${p}`, a: k(a) }), head: [line("name"), line("done")] }), reply: choose(words("sign.pair", { a: k(b), b: k(c) }), words("sign.pair", { a: k(b), b: k(d) }), words("sign.pair", { a: k(a), b: k(d) })) };
  },
  "c11-challenge": (tools) => {
    const { some, one } = tools, [a, b, c, d] = some(KIDS, 4), jobs = some(TASKS, 3);
    return { art: report(some([a, b, c], 3).map((n, i) => [line(`kid.${n}`), line(`task.${jobs[i]}`)]), { title: line("sign.one", { p: `@project.${one(PROJECTS)}`, a: k(a) }), head: [line("name"), line("done")] }), reply: compose(tools, [{ about: "sign.who", right: line("sign.three", { a: k(a), b: k(b), c: k(c) }), others: [line("sign.only", { a: k(b) }), line("sign.three", { a: k(a), b: k(b), c: k(d) })] }, { about: "sign.know", right: line("sign.record"), others: [line("sign.hear"), line("sign.nice")] }]) };
  },
};
/** C09 to C11: heritage, history detectives, and people who helped. */
export const PAST: Unit = { ...HERITAGE, ...DETECTIVES, ...HELPERS };
