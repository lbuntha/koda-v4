import { grouped, text, write, type Art, type Line, type Reply, type Tools } from "../../../kit/board";

/** 3,042: every big number is written this way, and typed into the boxes this way. */
export const c = grouped;
export const fill = (line: string | string[], want: number | number[], more: Parameters<typeof write>[2] = {}): Reply => write(line, want, { comma: true, ...more });
export const big = (n: number): Art => text(c(n));
export const cards = (...list: Extract<Art, { is: "cards" }>["cards"]): Art => ({ is: "cards", cards: list, signs: list.slice(1).map(() => ">") });
export const numberOf = (digits: readonly number[]) => digits.reduce((n, d) => n * 10 + d, 0);
/** Try again until it fits. Every maker below finds one quickly; the limit only keeps a mistake from hanging the page. */
export function until<T>(make: () => T, fits: (made: T) => boolean): T {
  let made = make();
  for (let i = 0; i < 400 && !fits(made); i += 1) made = make();
  return made;
}
export type Few = Pick<Tools, "by" | "pick">;
/** What is counted in a picture. */
export const THINGS = ["seedling", "egg", "mango", "orange", "banana", "book", "ball", "lotus"] as const;
/** A sentence from the locales. */
export const line = (key: string, vars?: Line["vars"]): Line => ({ key, ...(vars ? { vars } : {}) });
