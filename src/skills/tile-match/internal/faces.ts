/**
 * What a tile shows. A face draws one value; a group shows one value in
 * several faces, and the child has to see that they are worth the same.
 *
 * `text` is the face as words for a screen reader and for the equation shown
 * when a group clears. It is also how two faces are told apart: no two tiles in
 * a group, and no two groups on a board, share one.
 */
export type Face =
  | { kind: "picture"; art: string; text: string }
  | { kind: "numeral"; text: string }
  | { kind: "expr"; text: string }
  | { kind: "word"; n: number; text: string }
  | { kind: "dots"; n: number; text: string }
  | { kind: "tenframe"; n: number; text: string }
  | { kind: "objects"; n: number; art: string; text: string }
  | { kind: "blocks"; hundreds: number; tens: number; ones: number; text: string }
  | { kind: "money"; notes: number[]; symbol: string; text: string }
  | { kind: "clock"; h: number; m: number; text: string }
  | { kind: "array"; rows: number; cols: number; text: string }
  | { kind: "pie"; num: number; den: number; text: string }
  | { kind: "bar"; num: number; den: number; text: string }
  | { kind: "grid"; n: number; text: string }
  | { kind: "numberline"; at: number; min: number; max: number; step: number; label?: string; text: string }
  | { kind: "area"; w: number; h: number; text: string }
  | { kind: "cubes"; l: number; w: number; h: number; text: string }
  | { kind: "ratio"; a: number; b: number; text: string }
  | { kind: "shape"; sides: number; turn: number; text: string }
  | { kind: "tally"; n: number; text: string };

export type FaceKind = Face["kind"];

export const FACE_KINDS: readonly FaceKind[] = [
  "picture", "numeral", "expr", "word", "dots", "tenframe", "objects", "blocks", "money", "clock",
  "array", "pie", "bar", "grid", "numberline", "area", "cubes", "ratio", "shape", "tally",
];

/** A proper minus sign, and the times and divide signs a child sees in a book. */
export const MINUS = "−";
export const TIMES = "×";
export const DIVIDE = "÷";

/** `-3` as `−3`, and thousands with a comma. */
export function num(n: number, decimals?: number): string {
  const fixed = decimals === undefined ? String(n) : n.toFixed(decimals);
  const [whole, frac] = fixed.replace("-", "").split(".");
  const grouped = whole.length > 4 ? whole.replace(/\B(?=(\d{3})+(?!\d))/g, ",") : whole;
  return `${n < 0 ? MINUS : ""}${grouped}${frac ? `.${frac}` : ""}`;
}

/** A tidy decimal: 0.30000000004 → "0.3". */
export const dec = (n: number): string => num(Math.round(n * 1000) / 1000);

/** Unicode vulgar fractions for the common ones, a slash for the rest. */
const VULGAR: Record<string, string> = {
  "1/2": "½", "1/3": "⅓", "2/3": "⅔", "1/4": "¼", "3/4": "¾", "1/5": "⅕", "2/5": "⅖", "3/5": "⅗", "4/5": "⅘",
  "1/6": "⅙", "5/6": "⅚", "1/8": "⅛", "3/8": "⅜", "5/8": "⅝", "7/8": "⅞",
};
export const frac = (n: number, d: number): string => `${n}/${d}`;
export const vulgar = (n: number, d: number): string => VULGAR[`${n}/${d}`] ?? `${n}/${d}`;
