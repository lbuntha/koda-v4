/*
 * Pictures made of simple shapes, for any skill. The same few lines of data are
 * a puzzle to build, a picture to paint and a page to print, so a new picture is
 * one entry here: no image to download. Numbers are on a page of 300 by 240.
 */

export const PAINT = {
  red: "#ef4453", blue: "#2f8fe8", yellow: "#ffd23f", green: "#2fbf71", orange: "#ff8f3d", purple: "#8b5cf6", pink: "#f783b7", white: "#ffffff", black: "#3a3f4d",
  "light-blue": "#a9d8ff", "dark-blue": "#174a94", "light-green": "#b4efc4", "dark-green": "#12683c", "light-purple": "#d9c8ff", "dark-purple": "#4c2a9a",
} as const;
export type Paint = keyof typeof PAINT;
/** Yellow is here as paint only: without it there is no green and no orange. */
export const POTS = ["red", "blue", "yellow", "green", "orange", "purple", "pink"] as const satisfies readonly Paint[];

export type ShapeName = "circle" | "square" | "triangle" | "rectangle" | "oval" | "half" | "star" | "heart";
export interface Part {
  id: string;
  shape: ShapeName;
  /** Middle, and size before turning. */
  x: number; y: number; w: number; h: number;
  turn?: number;
  paint: Paint;
  /** Parts painted as one: the petals of a flower. */
  group?: string;
  /** The part on the other side of the fold. */
  twin?: string;
  /** Always there: eyes, a mouth. */
  fixed?: boolean;
}

const part = (id: string, shape: ShapeName, [x, y, w, h]: readonly [number, number, number, number], paint: Paint, more: Partial<Part> = {}): Part => ({ id, shape, x, y, w, h, paint, ...more });
const eye = (id: string, x: number, y: number) => part(id, "circle", [x, y, 16, 16], "black", { fixed: true });

export const DRAWINGS = {
  house: [
    part("wall", "square", [140, 160, 130, 130], "orange"), part("roof", "triangle", [140, 60, 180, 76], "red"), part("door", "rectangle", [140, 191, 38, 68], "blue"),
    part("window", "circle", [140, 128, 34, 34], "yellow"), part("sun", "circle", [262, 42, 52, 52], "yellow"),
  ],
  fish: [
    part("tail", "triangle", [238, 120, 96, 84], "purple", { turn: -90 }), part("body", "oval", [130, 120, 180, 116], "orange"),
    part("fin", "triangle", [150, 124, 46, 40], "blue", { turn: -90 }), part("bubble", "circle", [24, 60, 28, 28], "blue"), eye("eye", 78, 104),
  ],
  car: [
    part("top", "half", [146, 88, 140, 76], "blue"), part("body", "rectangle", [150, 150, 250, 62], "red"), part("back", "circle", [88, 186, 60, 60], "purple", { group: "wheels" }),
    part("front", "circle", [214, 186, 60, 60], "purple", { group: "wheels" }), part("lamp", "circle", [258, 144, 24, 24], "yellow"),
  ],
  cat: [
    part("ear", "triangle", [92, 56, 66, 66], "purple", { group: "ears" }), part("ear-two", "triangle", [208, 56, 66, 66], "purple", { group: "ears" }), part("head", "circle", [150, 136, 174, 174], "orange"),
    part("nose", "triangle", [150, 152, 32, 26], "red", { turn: 180 }), part("bow", "heart", [150, 214, 48, 42], "blue"), eye("eye", 116, 118), eye("eye-two", 184, 118),
  ],
  flower: [
    part("stem", "rectangle", [150, 180, 16, 104], "green"), part("leaf", "oval", [186, 192, 62, 30], "green", { turn: -24 }),
    ...[[150, 36], [198, 80], [150, 124], [102, 80]].map(([x, y], i) => part(`petal-${i + 1}`, "circle", [x, y, 60, 60], "pink", { group: "petals" })), part("middle", "circle", [150, 80, 54, 54], "yellow"),
  ],
  boat: [
    part("sail", "triangle", [128, 78, 110, 120], "red"), part("flag", "square", [222, 60, 36, 36], "yellow"), part("hull", "half", [150, 178, 220, 66], "blue", { turn: 180 }), part("window", "circle", [150, 172, 30, 30], "white"),
  ],
  butterfly: [
    part("wing", "oval", [86, 80, 120, 92], "purple", { turn: 24, twin: "wing-two" }), part("wing-two", "oval", [214, 80, 120, 92], "purple", { turn: -24 }),
    part("low", "circle", [96, 168, 84, 84], "blue", { twin: "low-two" }), part("low-two", "circle", [204, 168, 84, 84], "blue"),
    part("spot", "circle", [80, 78, 34, 34], "yellow", { twin: "spot-two" }), part("spot-two", "circle", [220, 78, 34, 34], "yellow"), part("body", "oval", [150, 124, 26, 150], "black", { fixed: true }),
  ],
  kite: [
    part("top", "triangle", [106, 72, 84, 88], "red", { twin: "top-two" }), part("top-two", "triangle", [194, 72, 84, 88], "red"),
    part("low", "triangle", [106, 160, 84, 84], "blue", { turn: 180, twin: "low-two" }), part("low-two", "triangle", [194, 160, 84, 84], "blue", { turn: 180 }),
    part("bow", "heart", [40, 200, 40, 36], "green", { twin: "bow-two" }), part("bow-two", "heart", [260, 200, 40, 36], "green"), part("stick", "rectangle", [150, 118, 8, 176], "black", { fixed: true }),
  ],
  beetle: [
    part("shell", "half", [94, 134, 150, 92], "red", { turn: -90, twin: "shell-two" }), part("shell-two", "half", [206, 134, 150, 92], "red", { turn: 90 }),
    part("spot", "circle", [104, 110, 34, 34], "black", { twin: "spot-two" }), part("spot-two", "circle", [196, 110, 34, 34], "black"),
    part("dot", "circle", [112, 166, 28, 28], "white", { twin: "dot-two" }), part("dot-two", "circle", [188, 166, 28, 28], "white"), part("head", "circle", [150, 38, 58, 58], "black", { fixed: true }),
  ],
} as const satisfies Record<string, readonly Part[]>;
export type DrawingName = keyof typeof DRAWINGS;
export const BUILDS = ["house", "fish", "car", "cat", "flower", "boat"] as const satisfies readonly DrawingName[];
export const FOLDED = ["butterfly", "kite", "beetle"] as const satisfies readonly DrawingName[];
export const partsOf = (name: DrawingName): readonly Part[] => DRAWINGS[name];
/** What a tap paints: a part, or all of its group. */
export const inkOf = (p: Part): string => p.group ?? p.id;

export type Point = readonly [number, number];
/** A line cut into steps of the same length, so a finger moves along it evenly. */
export function evenly(line: readonly Point[], step = 5): Point[] {
  const out: Point[] = [line[0]];
  let left = step;
  for (let i = 1; i < line.length; i += 1) {
    let [x, y] = line[i - 1];
    const [tx, ty] = line[i];
    let away = Math.hypot(tx - x, ty - y);
    while (away >= left) {
      x += ((tx - x) * left) / away; y += ((ty - y) * left) / away;
      out.push([x, y]);
      away = Math.hypot(tx - x, ty - y);
      left = step;
    }
    left -= away;
  }
  return out;
}
const along = (steps: number, at: (t: number) => Point) => Array.from({ length: steps + 1 }, (_, i) => at(i / steps));
const from = 42, to = 258;
/** Lines to trace, a little different each time. `r` is 0 to 1. */
export const LINES = {
  straight: (r: () => number) => { const [a, b] = [60 + r() * 120, 60 + r() * 120]; return [[from, a], [to, b]] as Point[]; },
  wavy: (r: () => number) => { const waves = r() < 0.5 ? 1.5 : 2, up = r() < 0.5 ? 1 : -1, tall = 38 + r() * 22; return along(80, (t) => [from + (to - from) * t, 120 + up * tall * Math.sin(t * waves * 2 * Math.PI)]); },
  zigzag: (r: () => number) => { const n = 3 + Math.floor(r() * 3), up = r() < 0.5; return Array.from({ length: n + 1 }, (_, i): Point => [from + ((to - from) * i) / n, (i % 2 === 0) === up ? 70 : 170]); },
  round: (r: () => number) => {
    const kind = r();
    if (kind < 0.34) return along(60, (t) => [150 - 100 * Math.cos(t * Math.PI), 176 - 116 * Math.sin(t * Math.PI)]);
    if (kind < 0.67) return along(140, (t) => { const a = t * 3.4 * Math.PI - Math.PI, far = 96 - 78 * t; return [150 + far * Math.cos(a), 120 + far * Math.sin(a)]; });
    return along(140, (t) => { const a = t * 4 * Math.PI; return [from + 14 + (to - from - 28) * t - 34 * Math.sin(a), 156 - 40 * (1 - Math.cos(a))]; });
  },
} as const;
export type LineName = keyof typeof LINES;
export const LINE_NAMES = Object.keys(LINES) as LineName[];
