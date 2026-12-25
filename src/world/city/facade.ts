import type { Parts } from "./buildParts";

/**
 * Pieces any grand building in the City can use: a columned porch, windows full
 * of books, a stack of giant books, a garden bench. Each puts its bricks into the
 * building's own `Parts`, so a new piece costs a phone nothing extra to draw.
 * Local +z is the front.
 */
const TRIM = "#ffffff", STONE = "#e7dfd2", WOOD = "#a9713f", CREAM = "#ffe9d9";
export const BOOKS = ["#ef6f6c", "#5b8def", "#3fae7f", "#a878e8", "#f59bb4", "#2fa7b8"] as const;

/** Columns side by side under a beam and a pointed gable. `z`: the middle of the columns. */
export function portico(p: Parts, o: { at: readonly number[]; z: number; height: number; thick?: number; width: number; depth: number; peak: number; face: string; edge: string }) {
  const { at, z, height, thick = 0.46, width, depth, peak, face, edge } = o;
  for (const x of at) {
    p.box(TRIM, x, 0.16, z, thick * 1.5, 0.32, thick * 1.5);
    p.tube(TRIM, x, 0.38, z, thick * 1.25, 0.14, thick * 1.25);
    p.tube(TRIM, x, height / 2, z, thick, height, thick);
    p.tube(TRIM, x, height - 0.34, z, thick * 1.2, 0.12, thick * 1.2);
    p.box(TRIM, x, height - 0.16, z, thick * 1.5, 0.24, thick * 1.5);
  }
  const back = z + thick - depth / 2;
  p.box(TRIM, 0, height + 0.16, back, width, 0.4, depth);
  p.gable(edge, 0, height + 0.36 + peak / 2, back, width + 0.5, peak, depth);
  p.gable(face, 0, height + 0.4 + peak * 0.41, back + 0.04, (width + 0.5) * 0.82, peak * 0.76, depth);
}

/** A window with shelves of books behind the glass. `y`: its foot. `arch`: a round top above it. */
export function bookWindow(p: Parts, o: { x: number; y: number; z: number; w: number; h: number; shelves: number; arch?: boolean; seed?: number }) {
  const { x, y, z, w, h, shelves, arch = false, seed = 0 } = o;
  p.box(TRIM, x, y + h / 2, z, w + 0.24, h + 0.2, 0.1);
  p.light(CREAM, x, y + h / 2, z + 0.04, w, h, 0.06);
  p.box(STONE, x, y - 0.12, z + 0.1, w + 0.44, 0.14, 0.34);
  if (arch) {
    p.arch(TRIM, x, y + h, z, w + 0.24, w / 2 + 0.12, 0.1);
    p.arch("#bfe6ff", x, y + h, z + 0.05, w, w / 2, 0.06);
    for (const turn of [-0.62, 0, 0.62]) p.box(TRIM, x + Math.sin(turn) * w * 0.24, y + h + Math.cos(turn) * w * 0.24, z + 0.09, 0.05, w * 0.48, 0.04, { rz: -turn });
    p.box(TRIM, x, y + h, z + 0.09, w, 0.08, 0.06);
  }
  const tall = h / shelves, n = Math.floor((w - 0.1) / 0.21);
  for (let s = 0; s < shelves; s++) {
    p.box(WOOD, x, y + s * tall + 0.05, z + 0.09, w, 0.07, 0.06);
    for (let b = 0; b < n; b++) {
      /* A gap here and there: somebody is reading that one. */
      if ((b * 5 + s * 3 + seed) % 11 === 0) continue;
      const high = tall * (0.52 + ((b * 7 + s * 3 + seed) % 4) * 0.08);
      p.box(BOOKS[(b + s * 2 + seed) % BOOKS.length], x + (b - (n - 1) / 2) * 0.21, y + s * tall + 0.08 + high / 2, z + 0.09, 0.165, high, 0.06);
    }
  }
}

/** Giant books in a pile, the top one open: it tells a child what is inside before they can read the sign. */
export function bookStack(p: Parts, x: number, z: number, o: { turn?: number; seed?: number } = {}) {
  const { turn = 0, seed = 0 } = o;
  const thick = 0.3;
  for (let i = 0; i < 3; i++) {
    const w = 1.5 - i * 0.14, d = 1.1 - i * 0.08, y = 0.06 + i * (thick + 0.02) + thick / 2, ry = turn + (i % 2 ? 0.22 : -0.12);
    const color = BOOKS[(i * 2 + seed) % BOOKS.length];
    p.box("#fffaf2", x, y, z, w - 0.1, thick - 0.1, d - 0.08, { ry });
    for (const s of [-1, 1]) p.box(color, x, y + s * (thick / 2 - 0.03), z, w, 0.06, d, { ry });
    p.box(color, x - Math.cos(ry) * (w / 2 - 0.03), y, z + Math.sin(ry) * (w / 2 - 0.03), 0.07, thick, d, { ry });
  }
  openBook(p, x, 1.2, z, 0.42);
}

/** An open book, leaning back so its pages show. `size` 1 is as wide as a door is high twice over. */
export function openBook(p: Parts, x: number, y: number, z: number, size: number) {
  for (const s of [-1, 1]) {
    p.box("#5b21b6", x + s * 1.12 * size, y, z, 2.3 * size, 0.14 * size, 1.7 * size, { rz: s * 0.3, rx: 0.5 });
    p.box("#ffffff", x + s * 1.08 * size, y + 0.12 * size, z + 0.03 * size, 2.1 * size, 0.16 * size, 1.5 * size, { rz: s * 0.3, rx: 0.5 });
    for (const line of [-0.4, 0, 0.4]) p.box("#c4b5fd", x + s * 1.1 * size, y + (0.22 - line * 0.48) * size, z + (0.05 + line * 0.86) * size, 1.4 * size, 0.04 * size, 0.1 * size, { rz: s * 0.3, rx: 0.5 });
  }
}

/** A wooden bench facing the street. */
export function gardenBench(p: Parts, x: number, z: number, w = 1.7) {
  for (const dz of [-0.16, 0.04, 0.24]) p.box(WOOD, x, 0.48, z + dz, w, 0.07, 0.16);
  for (const y of [0.74, 0.96]) p.box(WOOD, x, y, z - 0.3, w, 0.15, 0.06, { rx: -0.12 });
  for (const s of [-1, 1]) {
    p.box("#4b5472", x + s * (w / 2 - 0.15), 0.23, z + 0.04, 0.08, 0.46, 0.5);
    p.box("#4b5472", x + s * (w / 2 - 0.15), 0.72, z - 0.33, 0.08, 0.6, 0.06, { rx: -0.12 });
  }
}

/** A trimmed hedge with flowers along its top, from x0 to x1. */
export function flowerHedge(p: Parts, x0: number, x1: number, z: number, leaf: string, flowers: readonly string[]) {
  const n = Math.max(1, Math.round((x1 - x0) / 0.55));
  p.box(STONE, (x0 + x1) / 2, 0.09, z, x1 - x0 + 0.3, 0.18, 0.8);
  for (let i = 0; i < n; i++) {
    const x = x0 + ((i + 0.5) / n) * (x1 - x0);
    p.ball(leaf, x, 0.36, z, 0.74, 0.6, 0.66);
    p.ball(flowers[i % flowers.length], x + 0.08, 0.64, z + 0.14, 0.2, 0.18, 0.2);
    p.ball(flowers[(i + 1) % flowers.length], x - 0.16, 0.5, z + 0.29, 0.17, 0.16, 0.17);
  }
}

/** A long flag down a wall, with a little book on it. `y`: its top. */
export function banner(p: Parts, x: number, y: number, z: number, color: string, o: { w?: number; h?: number } = {}) {
  const { w = 0.56, h = 2 } = o;
  p.tube(STONE, x, y + 0.05, z + 0.12, 0.07, w + 0.24, 0.07, { rz: Math.PI / 2 });
  p.box(color, x, y - h / 2, z + 0.12, w, h, 0.05);
  p.box(TRIM, x, y - h + 0.16, z + 0.15, w, 0.08, 0.02);
  for (const s of [-1, 1]) p.box(TRIM, x + s * 0.09, y - h * 0.42, z + 0.16, 0.17, 0.24, 0.02, { rz: s * 0.18 });
}
