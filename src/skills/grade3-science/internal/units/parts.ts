import type { Art, Cell, Line, Reply, Scene, Tools } from "../../../kit/board";

export const line = (key: string, vars?: Line["vars"]): Line => (vars ? { key, vars } : { key });
/** A picture with its name under it. */
export const named = (name: string, key: string): Art => ({ is: "cards", cards: [{ name, line: line(key) }] });
export const report = (rows: Cell[][], more: { title?: Line; head?: Cell[] } = {}): Art => ({ is: "report", ...more, rows });
export const sort = (bins: [string, string], cards: [art: Art, bin: 0 | 1][]): Reply => ({ type: "sort", bins: bins.map((b) => line(b)), cards: cards.map(([art, bin]) => ({ art, bin })) });
/** Some for each box, so that neither is empty. */
export const both = ({ some, by, pick }: Pick<Tools, "some" | "by" | "pick">, first: readonly Art[], second: readonly Art[]): [Art, 0 | 1][] => {
  const all = by(3, 4, 5), left = pick(1, all - 1), a = some(first, Math.min(left, first.length));
  return [...a.map((art): [Art, 0 | 1] => [art, 0]), ...some(second, all - a.length).map((art): [Art, 0 | 1] => [art, 1])];
};
export const until = <T>(make: () => T, good: (value: T) => boolean): T => { let value = make(); for (let i = 0; i < 400 && !good(value); i += 1) value = make(); return value; };

/** A label with a number in it is written "gap:8". */
const labelOf = (label: string): Line => { const [key, n] = label.split(":"); return n ? line(key, { n }) : line(key); };
/** One side of a test: what it is called, what it looks like, and about what result it gives. */
export interface Side { label: string; scene: Scene; level: number }
/** Three results that are close, as real ones are. Nothing and full stay as they are. */
const three = ({ pick }: Pick<Tools, "pick">, level: number, most: number) => [0, 1, 2].map(() => (level === 0 ? 0 : Math.min(most, Math.max(0, level + pick(-1, 1)))));
/** Two sides, in any order. `lower` is for a question where less is better; the same level on both is no clear winner. */
export function trial(tools: Tools, pair: [Side, Side], unit: string, more: { lower?: boolean; same?: string; most?: number } = {}): Reply {
  const [a, b] = tools.some(pair, 2), { lower, same = "same.none", most = 999 } = more, level = three(tools, a.level, most);
  // Two that are as good as each other share the same readings, in another order.
  const results = a.level === b.level ? [level, [level[1], level[2], level[0]]] : [level, three(tools, b.level, most)];
  const want = a.level === b.level ? 2 : (a.level > b.level) !== Boolean(lower) ? 0 : 1;
  return { type: "trial", sides: [a, b].map(({ label, scene }, i) => ({ label: labelOf(label), scene, results: results[i] })), unit: line(unit), same: line(same), want };
}
/** A test whose result is something seen, not a number. */
export function seen({ some }: Pick<Tools, "some">, pair: { label: string; scene: Scene; yes: boolean }[], [yes, no]: [string, string]): Reply {
  const sides = some(pair, 2);
  return { type: "trial", sides: sides.map((s) => ({ label: line(s.label), scene: s.scene, results: Array<string>(3).fill(s.yes ? yes : no) })), same: line("same.both"), want: sides[0].yes === sides[1].yes ? 2 : sides[0].yes ? 0 : 1 };
}
