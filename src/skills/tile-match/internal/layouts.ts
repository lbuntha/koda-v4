import { pick, shuffle, type Rand } from "./rng";

/**
 * Where tiles sit. Coordinates are in half-tiles, so a tile on an upper layer
 * shifted by one unit rests across four tiles below it, as in a real stack.
 */
export interface Slot {
  col: number;
  row: number;
  layer: number;
}

export type LayoutName = "rows" | "pyramid" | "bridge" | "diamond" | "checker";
export const LAYOUTS: readonly LayoutName[] = ["rows", "pyramid", "bridge", "diamond", "checker"];

/** Six tiles fit a 360px phone. */
export const MAX_COLS = 6;
const MAX_ROWS = 7;

/** Does `top` (a higher layer) cover any part of `under`? */
export const covers = (top: Slot, under: Slot): boolean =>
  top.layer > under.layer && Math.abs(top.col - under.col) < 2 && Math.abs(top.row - under.row) < 2;

function layer(name: LayoutName, cols: number, rows: number, k: number): Slot[] {
  const out: Slot[] = [];
  // Pyramid and diamond layers shrink and shift by half a tile; the rest stack straight.
  const shifted = name === "pyramid" || name === "diamond" || (name === "checker" && k % 2 === 1);
  const c = shifted ? cols - k : cols;
  const r = shifted ? rows - k : rows;
  const off = shifted ? k : 0;
  // Straight stacks still step half a tile sideways on odd layers, so a covered tile always shows its edge.
  const side = !shifted && k % 2 === 1 ? 1 : 0;
  for (let i = 0; i < c - side; i += 1) {
    for (let j = 0; j < r; j += 1) {
      const col = 2 * i + off + side;
      const row = 2 * j + off;
      if (k > 0) {
        if (name === "bridge" && i > 0 && i < c - 1) continue;
        if (name === "rows" && j % 2 === 1) continue;
        if (name === "checker" && !shifted && (i + j) % 2 === 1) continue;
      }
      if (name === "diamond") {
        const ci = (c - 1) / 2;
        const cj = (r - 1) / 2;
        if (Math.abs(i - ci) / Math.max(1, ci + 0.5) + Math.abs(j - cj) / Math.max(1, cj + 0.5) > 1.05) continue;
      }
      out.push({ col, row, layer: k });
    }
  }
  return out;
}

/** Every slot a shape offers, bottom layer first. */
export function shapeSlots(name: LayoutName, cols: number, rows: number, layers: number): Slot[] {
  const out: Slot[] = [];
  for (let k = 0; k < layers; k += 1) {
    const l = layer(name, cols, rows, k);
    if (l.length === 0) break;
    out.push(...l);
  }
  return out;
}

/**
 * Exactly `count` slots in a pleasing stack, `layers` deep where it can be.
 *
 * A shape is chosen that offers at least `count` slots; the surplus is taken
 * off the top layers first, so nothing floats over an empty space.
 */
export function makeLayout(rand: Rand, count: number, layers: number, names: readonly LayoutName[] = LAYOUTS): Slot[] {
  const tries = shuffle(rand, names);
  for (const name of tries) {
    const fits: { cols: number; rows: number; slots: Slot[] }[] = [];
    for (let cols = 3; cols <= MAX_COLS; cols += 1) {
      for (let rows = 2; rows <= MAX_ROWS; rows += 1) {
        const slots = shapeSlots(name, cols, rows, layers);
        const top = Math.max(...slots.map((s) => s.layer));
        // Room for every tile, without leaving most of a shape empty.
        if (slots.length >= count && slots.length <= count * 1.6 + 4 && top >= Math.min(layers - 1, 1)) fits.push({ cols, rows, slots });
      }
    }
    if (fits.length === 0) continue;
    // Prefer the squarest few, so a board looks like a stack and not a ribbon.
    fits.sort((a, b) => Math.abs(a.cols - a.rows) - Math.abs(b.cols - b.rows) || a.slots.length - b.slots.length);
    const choice = pick(rand, fits.slice(0, 3));
    return trim(rand, choice.slots, count);
  }
  // Always possible: plain rows, wide enough.
  const cols = MAX_COLS;
  const rows = Math.ceil(count / cols);
  return trim(rand, shapeSlots("rows", cols, rows, 1), count);
}

/**
 * Take slots away until `count` remain, keeping the stack a stack.
 *
 * Upper layers keep at least a few tiles each, so a board asked for two layers
 * really has tiles covering tiles. Past that, a lower tile goes only if nothing
 * rests on it, so no tile is left floating over a hole.
 */
function trim(rand: Rand, slots: Slot[], count: number): Slot[] {
  const kept = [...slots];
  const keepUpper = Math.max(2, Math.floor(count * 0.18));
  while (kept.length > count) {
    const top = Math.max(...kept.map((s) => s.layer));
    const onTop = kept.filter((s) => s.layer === top);
    let candidates = top > 0 && onTop.length > keepUpper ? onTop : [];
    if (!candidates.length) {
      const bare = kept.filter((s) => s.layer < top && !kept.some((o) => covers(o, s)));
      candidates = bare.length ? edgeOf(bare) : top === 0 ? edgeOf(onTop) : onTop;
    }
    const victim = pick(rand, candidates);
    kept.splice(kept.indexOf(victim), 1);
  }
  return kept;
}

/** The slots furthest from the middle, so a board loses its corners first. */
function edgeOf(slots: Slot[]): Slot[] {
  const cx = slots.reduce((a, s) => a + s.col, 0) / slots.length;
  const cy = slots.reduce((a, s) => a + s.row, 0) / slots.length;
  const far = (s: Slot) => Math.abs(s.col - cx) + Math.abs(s.row - cy);
  const max = Math.max(...slots.map(far));
  return slots.filter((s) => far(s) >= max - 1);
}
