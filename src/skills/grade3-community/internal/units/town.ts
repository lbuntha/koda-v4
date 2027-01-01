import { choose, inPlace, words, write, type Cell, type Unit } from "../../../kit/board";
import { compose, keys, line, report, riel, sortInto, span, until } from "./parts";

const THERE = ["school", "hospital", "stall", "farm", "garden", "bus", "house"];
const SERVICES = ["class", "clinic", "bus", "water"];
const nameOf = (n: number) => line("year", { n: String(n) });
const GROWTH: Unit = {
  "c04-01": ({ some, pick, one, step }) => {
    const first = pick(198, 200) * 10, then = first + pick(2, 3) * 10, [x, ...rest] = some(THERE, 4), spots = some(span(9), 4), fresh = step === 1 || one([true, false]);
    const all = [x, ...rest].map((name, i) => ({ at: spots[i], name })), less = all.slice(1), plans = fresh ? [less, all] : [all, less], place = (n: string) => ({ x: `@place.${n}` });
    return { art: { is: "streets", maps: plans.map((places, i) => ({ title: nameOf(i ? then : first), plan: { cols: 3, rows: 3, places } })) }, reply: choose(words(fresh ? "town.new" : "town.gone", place(x)), words(fresh ? "town.gone" : "town.new", place(x)), words(fresh ? "town.new" : "town.gone", place(rest[0]))) };
  },
  "c04-02": ({ pick, some, by }) => {
    const start = pick(12, by(30, 45, 60)) * 10, from = pick(200, 200) * 10, gaps = span(3).map(() => pick(2, 12) * 10), totals = [start, start + gaps[0], start + gaps[0] + gaps[1], start + gaps[0] + gaps[1] + gaps[2]];
    const rows = totals.map((n, i) => [String(from + i * 5), String(n)]), shown = until(() => some(rows, 4), (r) => r[0] !== rows[0] || r[3] !== rows[3]), less = totals[3] - start;
    return { art: report(shown, { head: [line("yearWord"), line("people")] }), reply: write("□ − □ = □", [totals[3], start, less], { slip: [String(totals[3]), String(totals[1]), String(totals[3] - totals[1])] }) };
  },
  "c04-03": ({ some, pick }) => {
    const list = some(SERVICES, 3), from = pick(200, 201) * 10, big = pick(15, 22) * 10, grow = pick(20, 30) * 10, small = pick(5, 12) * 10;
    // The biggest number did not grow the most.
    const rows = some([[list[0], small, small + grow], [list[1], big + grow + 100, big + grow + 100 + pick(2, 8) * 10], [list[2], big, big + pick(1, 9) * 10]] as [string, number, number][], 3);
    return { art: report(rows.map(([k, a, b]) => [line(`demand.${k}`), String(a), String(b)]), { head: ["", String(from), String(from + 10)] }), reply: choose(words(`build.${list[0]}`), words(`build.${list[1]}`), words(`build.${list[2]}`)) };
  },
  "c04-04": (tools) => { const at = tools.pick(1, 4); return { art: words(`record.${at}.q`), reply: sortInto(tools, ["known", "guessed"], [keys(`record.${at}.k`, 3), keys(`record.${at}.g`, 3)]) }; },
  "c04-05": (tools) => {
    const at = tools.pick(1, 7), others = tools.some([1, 2, 3, 4, 5, 6, 7].filter((i) => i !== at), 2);
    return { art: words(`survey.${at}.q`), reply: compose(tools, [{ about: "survey.ask", right: line(`survey.${at}.a`), others: others.map((i) => line(`survey.${i}.a`)) }, { about: "survey.when", others: [1, 2, 3].map((i) => line(`survey.w${i}`)) }], ["survey.c1", "survey.c2", "survey.c3"]) };
  },
  "c04-challenge": ({ some, pick }) => {
    const [x, y, z] = some(["school", "hospital", "garden", "stall"], 3), best = pick(14, 20), rows = some([[x, best + pick(2, 6)], [z, best], [y, best - pick(3, 8)]] as [string, number][], 3);
    // What people want most is there already: the map matters as much as the votes.
    return { art: report(rows.map(([k, n]) => [line(`has.${k}`), String(n)]), { title: line("plan.title", { x: `@has.${x}`, y: `@has.${y}` }), head: [line("plan.want"), line("plan.votes")] }), reply: choose(words(`has.${z}`), words(`has.${x}`), words(`has.${y}`)) };
  },
};

const PEOPLE = ["teacher", "nurse", "driver", "police", "firefighter", "farmer", "baker", "doctor"], DESKS = ["water", "road", "papers", "waste"], STEPS = ["team", "office", "council"];
/** Who could not be told apart from whom for a job. */
const CLOSE: Record<string, string> = { nurse: "doctor", doctor: "nurse" };
const directory = (list: string[]) => report(list.map((d) => [line(`desk.${d}`), line(`does.${d}`)]), { title: line("desk.title") });
const SERVING: Unit = {
  "c05-01": (tools) => {
    const { one, some, step } = tools;
    if (step % 2 === 0) return { ask: line("ask.c05-01-rule"), reply: sortInto(tools, ["isRule", "isJob"], [keys("rule.", 5), PEOPLE.map((p) => `job.${p}`)]) };
    const who = one(PEOPLE), card = (p: string) => ({ is: "cards" as const, cards: [{ name: p, line: line(`who.${p}`) }] });
    return { art: words(`job.${who}`), reply: choose(card(who), ...some(PEOPLE.filter((p) => p !== who && CLOSE[who] !== p), 2).map(card)) };
  },
  "c05-02": (tools) => { const [a, b, ...rest] = tools.some(DESKS, 4); return { art: directory(tools.some([a, b, ...rest], 4)), reply: sortInto(tools, [`desk.${a}`, `desk.${b}`], [keys(`req.${a}`, 3), keys(`req.${b}`, 3)]) }; },
  "c05-03": (tools) => ({ reply: sortInto(tools, ["forSome", "forAll"], [keys("some.", 6), keys("all.", 6)]) }),
  "c05-04": (tools) => {
    const at = tools.pick(1, 7), other = tools.one([1, 2, 3, 4, 5, 6, 7].filter((i) => i !== at));
    return { art: words(`fix.${at}.q`), reply: compose(tools, [{ about: "write.need", right: line(`fix.${at}.need`), others: [line(`fix.${other}.need`)] }, { about: "write.fact", right: line(`fix.${at}.fact`), others: [line(`fix.${at}.view`)] }, { about: "write.end", right: line("write.end1"), others: [line("write.end2"), line("write.end3")] }], ["write.c1", "write.c2", "write.c3"]) };
  },
  "c05-05": ({ one, pick, some }) => {
    const waits = some([3, 5, 7, 10, 14], 3), at = pick(0, 1), kind = one(["no", "late", "early"]), day = kind === "late" ? waits[at] + pick(1, 4) : Math.max(1, waits[at] - pick(1, 2)), who = (i: number) => ({ x: `@say.${STEPS[i]}` });
    const wait = words("again.wait"), next = (i: number) => words("again.next", who(i)), other = next(at ? 0 : 2);
    return { art: report(STEPS.map((s, i) => [String(i + 1), line(`step.${s}`), line("days", { n: waits[i] })]), { title: kind === "no" ? line("again.no", who(at)) : line("again.quiet", { ...who(at), n: day }), head: ["", line("step.who"), line("step.wait")] }), reply: kind === "early" ? choose(wait, next(at + 1), other) : choose(next(at + 1), wait, other) };
  },
  "c05-challenge": (tools) => {
    const { at, desk } = tools.one([{ at: 1, desk: "road" }, { at: 2, desk: "water" }, { at: 3, desk: "road" }, { at: 4, desk: "waste" }, { at: 5, desk: "road" }]), other = tools.one([1, 2, 3, 4, 5].filter((i) => i !== at));
    return { art: words(`fix.${at}.q`), reply: compose(tools, [{ about: "teamWord", right: line(`desk.${desk}`), others: tools.some(DESKS.filter((d) => d !== desk), 2).map((d) => line(`desk.${d}`)) }, { about: "write.fact", right: line(`fix.${at}.fact`), others: [line(`fix.${at}.view`), line(`fix.${other}.fact`)] }]) };
  },
};

const IDEAS = ["swing", "garden", "slide", "books", "table"], PLAYS = ["football", "skipping", "kites", "drums"];
const TOGETHER: Unit = {
  "c06-01": (tools) => { const at = tools.pick(1, 4); return { art: words(`change.${at}.q`), reply: sortInto(tools, ["touched", "untouched"], [keys(`change.${at}.y`, 3), keys(`change.${at}.n`, 3)]) }; },
  "c06-02": ({ some, pick }) => {
    const limit = pick(4, 9) * 5000, ideas = some(IDEAS, 3), good = { cost: limit - pick(0, 2) * 1000, all: true }, dear = { cost: limit + pick(1, 4) * 2000, all: true }, closed = { cost: limit - pick(3, 6) * 1000, all: false }, list = some([good, dear, closed], 3);
    return { art: report(list.map((o, i) => [line(`idea.${ideas[i]}`), riel(o.cost), line(o.all ? "yes" : "no")]), { title: line("rules.limit", { n: limit.toLocaleString("en-US") }), head: [line("rules.idea"), line("rules.cost"), line("rules.join")] }), reply: inPlace(ideas.map((d) => words(`idea.${d}`)), list.indexOf(good)) };
  },
  "c06-03": ({ some, pick, by, step }) => {
    const head: Cell[] = [line("rules.idea"), line("ballot.all"), line("ballot.two")], title = line("ballot.rule");
    if (step % 2) {
      const two = some(IDEAS, 2), all = two.map(() => pick(9, by(15, 19, 28))), bad = two.map(() => pick(1, by(3, 5, 8)));
      return { art: report(two.map((d, i) => [line(`idea.${d}`), String(all[i]), String(bad[i])]), { title, head }), reply: write(["□", "□"], all.map((n, i) => n - bad[i]), { labels: two.map((d) => line(`idea.${d}`)), slip: [String(all[0] - bad[0]), String(all[1])] }) };
    }
    const win = pick(11, 16), three = some(IDEAS, 3), rows = some([{ all: win + 1, bad: 1 }, { all: win + 3, bad: pick(5, 7) }, { all: win - pick(1, 3), bad: pick(1, 2) }], 3);
    return { ask: line("ask.c06-03-win"), art: report(rows.map((r, i) => [line(`idea.${three[i]}`), String(r.all), String(r.bad)]), { title, head }), reply: inPlace(three.map((d) => words(`idea.${d}`)), rows.findIndex((r) => r.all === win + 1)) };
  },
  "c06-04": ({ one, some, pick, step }) => {
    const rule = one(["again", "draw", "turns"]), even = step === 1 || one([true, true, false]), [a, b, c] = some(IDEAS, 3), top = pick(9, 15), votes = [[a, top], [b, even ? top : top - 1], [c, top - pick(3, 6)]] as [string, number][];
    const vars = (x: string, y: string) => { const [p, q] = some([x, y], 2); return { a: `@idea.${p}`, b: `@idea.${q}` }; }, win = (x: string) => words("then.win", { a: `@idea.${x}` }), follow = (x: string, y: string) => words(`then.${rule}`, vars(x, y));
    return { art: report(some(votes, 3).map(([d, n]) => [line(`idea.${d}`), String(n)]), { title: line(`tie.${rule}`), head: [line("rules.idea"), line("votes")] }), reply: even ? choose(follow(a, b), follow(b, c), win(a)) : choose(win(a), win(b), follow(a, b)) };
  },
  "c06-05": (tools) => {
    const at = tools.pick(1, 7), other = tools.one([1, 2, 3, 4, 5, 6, 7].filter((i) => i !== at));
    return { art: words(`room.${at}.q`), reply: compose(tools, [{ about: "room.who", right: line(`room.${at}.out`), others: [line(`room.${other}.out`)] }, { about: "room.change", right: line(`room.${at}.fix`), others: [line(`room.${other}.fix`)] }, { about: "room.clear", others: [1, 2, 3].map((i) => line(`room.end${i}`)) }], ["room.c1", "room.c2", "room.c3"]) };
  },
  "c06-challenge": (tools) => {
    const { some, pick } = tools, [a, b] = some(PLAYS, 2), few = pick(8, 12), many = few + pick(3, 8), names = (x: string, y: string) => ({ a: `@play.${x}`, b: `@play.${y}` });
    return { art: report(some([[line(`play.${a}`), String(many)], [line(`play.${b}`), String(few)]], 2), { title: line("week.title"), head: [line("week.group"), line("week.count")] }), reply: compose(tools, [{ about: "week.plan", right: line("week.fair", names(a, b)), others: [line("week.fair", names(b, a)), line("week.every", { a: `@play.${a}` })] }, { about: "week.heard", right: line("week.yes", { n: few }), others: [line("week.no"), line("week.none")] }]) };
  },
};

const PLACES = ["market", "school", "river", "clinic"];
const ASKING: Unit = {
  "c12-01": (tools) => {
    const at = tools.pick(1, 7), other = tools.one([1, 2, 3, 4, 5, 6, 7].filter((i) => i !== at));
    return { art: words(`quest.${at}.q`), reply: compose(tools, [{ about: "ask.what", right: line(`quest.${at}.a`), others: [line(`quest.${other}.a`)] }, { about: "ask.where", right: line(`quest.${at}.p`), others: [line("quest.any1"), line("quest.any2")] }, { about: "ask.when", right: line("quest.t1"), others: [line("quest.t2"), line("quest.t3")] }], ["quest.c1", "quest.c2", "quest.c3"]) };
  },
  "c12-02": (tools) => { const at = tools.pick(1, 4); return { art: words(`src.${at}.q`), reply: sortInto({ ...tools, by: (_, b) => b }, ["helps", "noHelp"], [keys(`src.${at}.y`, 3), keys(`src.${at}.n`, 3)]) }; },
  "c12-03": (tools) => {
    const { some, pick, by } = tools, stops = some(PLACES, 3), best = pick(30, 60), counts = [best, best - pick(3, by(12, 8, 6)), best - pick(13, 20)], at = (i: number) => ({ x: `@stop.${stops[i]}` }), rows = some([0, 1, 2], 3);
    return { art: report(rows.map((i) => [line(`stop.${stops[i]}`), String(counts[i])]), { head: [line("stopWord"), line("gotOn")] }), reply: compose(tools, [{ about: "claimWord", right: line("claim.busy", at(0)), others: [line("claim.busy", at(1)), line("claim.busy", at(2))] }, { about: "because", right: line("claim.count", { n: best, ...at(0) }), others: [line("claim.count", { n: best, ...at(1) }), line("claim.like")] }]) };
  },
  "c12-04": (tools) => {
    const { some, one, pick } = tools, pools = { day: ["when.1", "when.2", "when.3"], hour: ["hour.8", "hour.10", "hour.2"], place: ["where.1", "where.2", "where.3"] }, fields = ["day", "hour", "place"] as const, turned = one(fields), old = { day: one(pools.day), hour: one(pools.hour), place: one(pools.place) }, now = { ...old, [turned]: one(pools[turned].filter((v) => v !== old[turned])) };
    const from = pick(2, 4), notes = some([{ m: from, v: old }, { m: from + 1, v: now }], 2);
    return { art: report(fields.map((f) => [line(`news.${f}`), ...notes.map((n) => line(n.v[f]))]), { title: line("news.title"), head: ["", ...notes.map((n) => line("news.note", { m: `@month.${n.m}` }))] }), reply: compose(tools, [{ about: "news.changed", right: line(`news.c${turned}`), others: fields.filter((f) => f !== turned).map((f) => line(`news.c${f}`)) }, { about: "news.now", right: line("news.is", { v: `@${now[turned]}` }), others: [line("news.is", { v: `@${old[turned]}` })] }, { about: "news.newer", right: line("news.from", { m: `@month.${from + 1}` }), others: [line("news.from", { m: `@month.${from}` })] }], ["news.c1", "news.c2", "news.c3"]) };
  },
  "c12-05": (tools) => {
    const at = tools.pick(1, 7), g = `gap.${at}`;
    return { art: words(`${g}.q`), reply: compose(tools, [{ about: "gap.what", right: line(`${g}.a`), others: [line(`${g}.b`)] }, { about: "gap.why", right: line("gap.why1"), others: [line("gap.why2")] }, { about: "gap.how", others: [1, 2, 3].map((i) => line(`gap.how${i}`)) }], ["gap.c1", "gap.c2", "gap.c3"]) };
  },
  "c12-challenge": ({ some, pick }) => {
    const every = pick(3, 6) * 5, people = pick(20, 35), stops = some(PLACES, 3), good = { n: people, bus: every - pick(0, 1) * 5 }, rare = { n: people + pick(5, 15), bus: every + pick(2, 5) * 5 }, quiet = { n: people - pick(4, 10), bus: every - 5 }, list = some([good, rare, quiet], 3);
    return { art: report(list.map((s, i) => [line(`stop.${stops[i]}`), String(s.n), line("minutes", { n: s.bus })]), { title: line("van.need", { n: every }), head: [line("stopWord"), line("van.people"), line("van.bus")] }), reply: inPlace(stops.map((s) => words(`stop.${s}`)), list.indexOf(good)) };
  },
};
/** C04 to C06 and C12: a growing town, who can help, deciding together, and finding out. */
export const TOWN: Unit = { ...GROWTH, ...SERVING, ...TOGETHER, ...ASKING };
