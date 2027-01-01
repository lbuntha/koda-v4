import { choose, inPlace, text, words, type Art, type Cell, type Line, type Reply, type Tools } from "../../../kit/board";

export const line = (key: string, vars?: Line["vars"]): Line => (vars ? { key, vars } : { key });
export const report = (rows: Cell[][], more: { title?: Line; head?: Cell[] } = {}): Art => ({ is: "report", ...more, rows });
export const until = <T>(make: () => T, good: (value: T) => boolean): T => { let value = make(); for (let i = 0; i < 600 && !good(value); i += 1) value = make(); return value; };
export const riel = (n: number) => `${n.toLocaleString("en-US")} ៛`;
export const span = (n: number) => Array.from({ length: n }, (_, i) => i);

/** Cards to sort: some of each kind, so that no box is empty. `groups` holds the keys for each box in turn. */
export function sortInto({ some, by, pick }: Pick<Tools, "some" | "by" | "pick">, bins: string[], groups: string[][]): Reply {
  const all = by(3, 4, 5), first = pick(Math.max(1, all - groups[1].length), Math.min(all - 1, groups[0].length));
  const counts = groups.length > 2 ? groups.map(() => pick(1, 2)) : [first, all - first];
  return { type: "sort", bins: bins.map((b) => line(b)), cards: groups.flatMap((keys, bin) => some(keys, counts[bin]).map((k) => ({ art: words(k), bin }))) };
}
export const keys = (group: string, n: number) => span(n).map((i) => `${group}${i + 1}`);

/** One of `n` small cases: what is asked, its answer, and two more that are wrong here. */
export const oneOf = ({ pick, some }: Pick<Tools, "pick" | "some">, group: string, n: number): { art: Art; reply: Reply } => {
  const at = pick(1, n), others = some(span(n).map((i) => i + 1).filter((i) => i !== at), 2);
  return { art: words(`${group}.${at}.q`), reply: choose(words(`${group}.${at}.a`), ...others.map((i) => words(`${group}.${i}.a`))) };
};
/** A, B or C: the rows of a table, where the place matters. */
export const row = (count: number, right: number): Reply => inPlace(span(count).map((i) => text("ABC"[i])), right);

interface Row { about?: string; right?: Line; others: Line[] }
/** Sentences to put together. A row without a right one is the child's own. */
export const compose = ({ some }: Pick<Tools, "some">, rows: Row[], checks?: string[]): Reply => ({
  type: "parts",
  rows: rows.map(({ about, right, others }) => {
    const options = some(right ? [right, ...others] : others, 9);
    return { ...(about ? { about: line(about) } : {}), options, ...(right ? { right: options.indexOf(right) } : {}) };
  }),
  ...(checks ? { checks: checks.map((c) => line(c)) } : {}),
});
