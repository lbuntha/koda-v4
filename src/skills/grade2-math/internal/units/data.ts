import { inPlace, write, type Art, type Look, type Tools, type Unit } from "../../../kit/board/question";
import { TRUE_FALSE } from "./facts";

/** What a class might vote for, three at a time. */
const VOTES = [["mango", "banana", "orange"], ["cat", "dog", "rabbit"], ["ball", "kite", "book"], ["fish", "egg", "bread"], ["bus", "car", "boat"]];
type Chart = Extract<Art, { is: "chart" }>;
/** Three different counts, in whole symbols. */
function three({ one, pick }: Pick<Tools, "one" | "pick">, least: number, most: number, each = 1) {
  const names = one(VOTES);
  let counts = names.map(() => pick(least, most) * each);
  while (new Set(counts).size < 3) counts = names.map(() => pick(least, most) * each);
  return { names, counts };
}
const chart = (names: string[], counts: number[], each: number, look: Look): Chart => ({ is: "chart", names, counts, each, look });

/** M20 · Data and decisions */
export const DATA: Unit = {
  "m20-01": (tools) => { const { names, counts } = three(tools, tools.by(2, 3, 4), tools.by(5, 7, 9)), things = names.flatMap((n, i) => Array<string>(counts[i]).fill(n)); return { art: { is: "scatter", things: tools.some(things, things.length), seed: tools.pick(1, 9999) }, reply: { type: "chart", names, want: counts, each: 1, look: "tally" } }; },
  "m20-02": (tools) => { const each = tools.by(1, 10, tools.one([10, 100])), { names, counts } = three(tools, 1, tools.by(6, 5, 6), each); return { art: { is: "table", names, counts }, reply: { type: "chart", names, want: counts, each, look: "pictures" } }; },
  "m20-03": (tools) => { const each = tools.last ? 2 : tools.by(tools.one([1, 2]), tools.one([2, 10]), tools.one([10, 100])), { names, counts } = three(tools, 2, 6, each); return { art: chart([names[0]], [counts[0]], each, "pictures"), reply: write("□", counts[0], { slip: [String(each === 1 ? counts[0] + 1 : counts[0] / each)] }) }; },
  "m20-04": (tools) => { const { names, counts } = three(tools, 1, tools.by(5, 8, 10)); return { art: { is: "table", names, counts }, reply: { type: "chart", names, want: counts, each: 1, look: "bars" } }; },
  "m20-05": (tools) => { const { by, one, last } = tools, look: Look = last ? "bars" : one(["pictures", "bars"]), each = look === "bars" ? 1 : by(1, 2, 10), { names, counts } = three(tools, 1, by(5, 6, 6), each); return { art: chart(names.slice(0, 2), counts.slice(0, 2), each, look), reply: write("□", Math.abs(counts[0] - counts[1])) }; },
  "m20-06": (tools) => {
    const { one, by } = tools, each = by(1, 2, 10), { names, counts } = three(tools, 1, 6, each), [i, j] = tools.some([0, 1, 2], 2), kind = one(["more", "fewer", "most"] as const);
    const fact = kind === "more" ? counts[i] > counts[j] : kind === "fewer" ? counts[i] < counts[j] : counts[i] === Math.max(...counts);
    return { art: { is: "claim", chart: chart(names, counts, each, "pictures"), a: names[i], b: kind === "most" ? "" : names[j], line: { key: `claim.${kind}` } }, reply: inPlace(TRUE_FALSE, fact ? 0 : 1) };
  },
  "m20-challenge": (tools) => { const { names, counts } = three(tools, 2, 5, 2); return { art: { is: "table", names, counts }, reply: { type: "chart", names, want: counts, each: 2, look: "pictures" } }; },
};
