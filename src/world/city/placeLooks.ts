import type { Group } from "three";
import type { CityBuilding } from "./cityLayout";
import type { CityKit } from "./cityKit";
import { buildParts, type Parts } from "./buildParts";
import { MALL_GLASS, mallEntrance, mallLobby, shopLook } from "../shop/mallFront";
import { banner, bookStack, bookWindow, flowerHedge, gardenBench, openBook, portico } from "./facade";

/**
 * How each place looks from the street: a real building a child can name from
 * across the road, never a house. One function a style; local +z is the front,
 * the door (drawn by cityBuildings) is in the middle of it.
 */
type Place = Pick<CityBuilding, "size" | "wall" | "roof">;
type Look = (p: Parts, place: Place, more: { kit: CityKit; g: Group; door: { w: number; h: number }; /** Something in front that Koda walks round. */ block?(x: number, z: number, r: number): void }) => void;

const PANE = "#bfe6ff", TRIM = "#ffffff", STONE = "#e7dfd2", DARK = "#4c3a78", LEAF = "#4f9d5d", WOOD = "#a9713f";

/** Rows of windows on the front and both sides. `skip`: half the width kept free in the middle of the front, on the ground floor. */
function windows(p: Parts, { w, d }: { w: number; d: number }, o: { y: number; h: number; wide: number; gap: number; skip?: number; at?: { x: number; z: number } }) {
  const { x: ox, z: oz } = o.at ?? { x: 0, z: 0 };
  const row = (length: number, put: (along: number) => void) => {
    const n = Math.max(1, Math.floor((length - 0.5) / (o.wide + o.gap)));
    for (let i = 0; i < n; i++) put((i - (n - 1) / 2) * (o.wide + o.gap));
  };
  row(w, (x) => {
    if (o.skip && Math.abs(x) < o.skip + o.wide / 2) return;
    p.box(TRIM, ox + x, o.y, oz + d / 2 + 0.01, o.wide + 0.16, o.h + 0.16, 0.08);
    p.light(PANE, ox + x, o.y, oz + d / 2 + 0.05, o.wide, o.h, 0.06);
    p.box(TRIM, ox + x, o.y, oz + d / 2 + 0.09, 0.06, o.h, 0.04);
  });
  row(d, (z) => {
    for (const s of [-1, 1]) {
      p.box(TRIM, ox + (s * w) / 2, o.y, oz + z, 0.08, o.h + 0.16, o.wide + 0.16);
      p.light(PANE, ox + s * (w / 2 + 0.04), o.y, oz + z, 0.06, o.h, o.wide);
    }
  });
}
/** Broad steps up to the door. Low, so Koda walks over them. */
const steps = (p: Parts, d: number, w: number, color = STONE) => {
  p.box(color, 0, 0.03, d / 2 + 0.75, w, 0.06, 1.5);
  p.box(color, 0, 0.07, d / 2 + 0.4, w - 0.5, 0.06, 0.8);
};
const bush = (p: Parts, x: number, z: number, s = 0.7) => p.ball(LEAF, x, s * 0.36, z, s, s * 0.8, s);

/**
 * A grand old library: a stone front, a tall porch with columns, arched windows
 * full of books, flags, an open book on the roof; outside, giant books to stand
 * beside, benches to read on and beds of flowers.
 */
const library: Look = (p, { size: { w, h, d }, wall, roof }, { block }) => {
  const floor = h / 3, front = d / 2;
  p.box(wall, 0, h / 2, 0, w, h, d);
  p.box(STONE, 0, 0.24, 0, w + 0.36, 0.48, d + 0.36);
  p.box(TRIM, 0, floor + 0.05, 0, w + 0.2, 0.2, d + 0.2);
  /* Corner stones, long and short in turn. */
  for (let i = 0; i < 12; i++) for (const s of [-1, 1]) for (const z of [-1, 1]) p.box(TRIM, s * (w / 2 - 0.14), 0.75 + i * 0.6, z * (front - 0.14), i % 2 ? 0.44 : 0.68, 0.5, i % 2 ? 0.68 : 0.44);
  /* The roof's edge with its little blocks, a slope of tiles, and a glass roof over the reading hall. */
  p.box(TRIM, 0, h, 0, w + 0.7, 0.34, d + 0.7);
  for (let i = 0; i < 23; i++) p.box(TRIM, (i - 11) * 0.58, h - 0.26, front + 0.16, 0.26, 0.2, 0.3);
  p.hip(roof, 0, h + 1.1, 0, w + 0.4, 1.9, d + 0.4);
  p.box(TRIM, 0, h + 1.15, -0.3, 6, 1.5, 2.9);
  for (let i = 0; i < 5; i++) p.light("#d9f1ff", (i - 2) * 1.14, h + 1.25, 1.17, 0.94, 0.96, 0.06);
  p.hip(roof, 0, h + 2.45, -0.3, 6.6, 1.1, 3.5);
  openBook(p, 0, h + 3.55, 0, 1.05);
  /* Books in every window: wide ones below, tall arched ones above. */
  for (const [i, x] of [-5.1, -2.55, 0, 2.55, 5.1].entries()) {
    if (x) bookWindow(p, { x, y: 0.75, z: front + 0.02, w: 1.55, h: 1.6, shelves: 2, seed: i * 3 });
    bookWindow(p, { x, y: floor + 0.75, z: front + 0.02, w: 1.45, h: 2.9, shelves: 4, arch: true, seed: i * 2 + 1 });
  }
  for (const s of [-1, 1]) for (const z of [-d / 4, d / 4]) for (const [y, tall] of [[1.55, 1.6], [floor + 2.3, 3.1]]) {
    p.box(TRIM, s * (w / 2), y, z, 0.1, tall + 0.2, 1.7);
    p.light("#ffe9d9", s * (w / 2 + 0.03), y, z, 0.08, tall, 1.46);
    p.box(TRIM, s * (w / 2 + 0.08), y, z, 0.04, tall, 0.07);
  }
  for (const [x, color] of [[-3.83, "#e2557f"], [3.83, "#2f8fb8"]] as const) banner(p, x, floor * 2.3, front + 0.02, color, { h: 2.3 });
  /* The porch, two floors high, with an open book in its gable. */
  const out = front + 1.05, high = floor * 1.95;
  portico(p, { at: [-3, -1.75, 1.75, 3], z: out, height: high, width: 7, depth: 1.5, peak: 1.75, face: wall, edge: TRIM });
  openBook(p, 0, high + 0.95, out + 0.52, 0.36);
  steps(p, d, 7.6);
  p.box(roof, 0, 0.105, front + 0.9, 1.7, 0.02, 1.7);
  /* Outside: giant books, benches, flowers and two lamps. */
  for (const s of [-1, 1]) {
    bookStack(p, s * 4.95, front + 2, { turn: -s * 0.3, seed: s + 1 });
    block?.(s * 4.95, front + 2, 0.85);
    flowerHedge(p, s < 0 ? -6.5 : 4, s < 0 ? -4 : 6.5, front + 0.55, LEAF, ["#fb7185", "#ffffff", "#c084fc"]);
    gardenBench(p, s * 8.5, front - 0.9);
    block?.(s * 8.5, front - 0.9, 0.7);
    p.tube("#4b5472", s * 3.75, 1.1, front + 1.75, 0.12, 2.2, 0.12);
    p.tube("#4b5472", s * 3.75, 0.1, front + 1.75, 0.4, 0.2, 0.4);
    p.light("#fff1e8", s * 3.75, 2.35, front + 1.75, 0.42, 0.42, 0.42, "ball");
    block?.(s * 3.75, front + 1.75, 0.25);
  }
};

/**
 * A mega mall: three floors, a glass hall in the middle under a round glass
 * roof, a shop window for every bay of the ground floor, and bare walls above
 * for the posters of what is sold (`mallPosterSpots`). Bags on the roof.
 */
const market: Look = (p, { size: { w, h, d } }, { door, block }) => {
  const floor = h / 3, front = d / 2, hall = 6.4, wing = (w - hall) / 2;
  const goods = ["#f472b6", "#38bdf8", "#a78bfa", "#34d399", "#fb7185", "#818cf8"];
  const { wall, sides, trim: roof } = shopLook(), GLASS = MALL_GLASS;
  p.box(sides, 0, h / 2, 0, w, h, d);
  p.box(roof, 0, floor, 0, w + 0.4, 0.3, d + 0.4);
  p.box(roof, 0, h + 0.08, 0, w + 0.5, 0.46, d + 0.5);
  for (const s of [-1, 1]) {
    const mid = s * (hall / 2 + wing / 2);
    p.box(wall, mid, h / 2, 0, wing, h, d + 0.04);
    p.box(STONE, mid, 0.12, 0, wing + 0.1, 0.24, d + 0.3);
    /* Ground floor: shop windows with goods, each under its own striped awning. */
    for (const [k, dx] of [[0, -wing / 4], [1, wing / 4]] as const) {
      const x = mid + dx, bay = wing / 2 - 0.5, seed = k + (s > 0 ? 2 : 0);
      p.box(TRIM, x, floor * 0.46, front + 0.02, bay + 0.2, floor * 0.7 + 0.2, 0.08);
      p.light(GLASS, x, floor * 0.46, front + 0.05, bay, floor * 0.7, 0.06);
      for (const [n, at] of [-0.32, 0, 0.32].entries()) {
        const high = 0.5 + ((seed + n) % 3) * 0.26;
        p.box(goods[(seed * 2 + n) % 6], x + at * bay, 0.5 + high / 2, front + 0.1, 0.5, high, 0.08);
        p.ball(goods[(seed * 2 + n + 2) % 6], x + at * bay, 0.66 + high, front + 0.1, 0.34, 0.34, 0.08);
      }
      const stripes = 6, tone = goods[(seed + 1) % 6];
      for (let i = 0; i < stripes; i++) p.box(i % 2 ? TRIM : tone, x + ((i + 0.5) / stripes - 0.5) * (bay + 0.3), floor - 0.36, front + 0.5, (bay + 0.3) / stripes, 0.07, 1.05, { rx: 0.32 });
    }
    /* High windows under the roof, and a flower bed at the outer end: scooters park by the door. */
    p.light(GLASS, mid, h - 1.1, front + 0.03, wing - 0.7, 1.3, 0.08);
    for (let i = -2; i <= 2; i++) p.box(TRIM, mid + i * (wing / 5), h - 1.1, front + 0.08, 0.1, 1.3, 0.06);
    flowerHedge(p, mid + (s > 0 ? 0 : 0.3 - wing / 2), mid + (s > 0 ? wing / 2 - 0.3 : 0), front + 0.42, LEAF, ["#fb7185", "#ffffff", "#c084fc"]);
    /* Glass along the ground floor of the sides. */
    for (const z of [-d / 4, d / 4]) p.light(GLASS, s * (w / 2 + 0.03), floor * 0.46, z, 0.08, floor * 0.6, d / 2 - 0.6);
  }
  /* The hall stands out over the door, on four columns: tall glass in a white grid, a round arch on top. */
  const out = front + 1.2, sill = floor + 0.15, top = h + 0.6, glass = top - sill;
  /* The name hangs under this window, right over the door (`mallPosterSpots`). */
  const pane = { y: h * 0.79, h: h * 0.36 };
  p.box(wall, 0, sill + glass / 2, front + 0.55, hall, glass, 1.2);
  p.arch(wall, 0, top, front + 0.2, hall, hall * 0.42, 1.9);
  p.light(GLASS, 0, top + 0.05, out, hall - 0.8, hall * 0.34, 0.1, "arch");
  p.light(GLASS, 0, pane.y, out, hall - 0.8, pane.h, 0.1);
  for (let i = -2; i <= 2; i++) p.box(TRIM, i * ((hall - 0.8) / 4), pane.y, out + 0.05, 0.1, pane.h, 0.08);
  p.box(TRIM, 0, pane.y, out + 0.05, hall - 0.8, 0.1, 0.08);
  /* The mall's mark in the arch: a shopping bag with Koda's smile. */
  const mark = top + 1.02, face = out + 0.2;
  p.box("#7c3aed", 0, mark, out + 0.1, 1.5, 1.35, 0.16);
  for (const s of [-1, 1]) {
    p.box("#5b21b6", s * 0.34, mark + 0.86, out + 0.1, 0.1, 0.4, 0.1);
    p.ball(TRIM, s * 0.3, mark + 0.16, face, 0.22, 0.28, 0.08);
    p.box(TRIM, s * 0.21, mark - 0.24, face, 0.3, 0.1, 0.06, { rz: s * 0.6 });
  }
  p.box("#5b21b6", 0, mark + 1.05, out + 0.1, 0.78, 0.1, 0.1);
  p.box(TRIM, 0, mark - 0.31, face, 0.24, 0.1, 0.06);
  for (const c of mallEntrance(p, { z: front, hall, sill, door, roof })) block?.(c.x, c.z, 0.2);
  mallLobby(p, front, door);
  /* A round glass roof over the hall behind it. */
  p.tube(TRIM, 0, h + 0.5, -0.9, 4.6, 0.6, 4.6);
  p.light("#c4ecf6", 0, h + 0.75, -0.9, 4.3, 3.9, 4.3, "ball");
  for (const [x, color] of [[-8.7, "#f472b6"], [-3.6, "#8b5cf6"], [3.6, "#38bdf8"], [8.7, "#34d399"]] as const) {
    p.tube(TRIM, x, h + 1.4, front - 0.3, 0.09, 2.4, 0.09);
    p.box(color, x + 0.45, h + 2.3, front - 0.3, 0.85, 0.52, 0.05);
  }
  /* Shopping bags, as tall as Koda. */
  for (const [x, color, s] of [[-6.9, "#8b5cf6", 1.15], [-4.9, "#38bdf8", 0.85], [5, "#f472b6", 1.25], [7.1, "#34d399", 0.9]] as const) {
    const y = h + 0.3;
    p.box(color, x, y + 0.85 * s, 0.9, 1.4 * s, 1.7 * s, 0.8 * s);
    p.box(TRIM, x, y + 0.8 * s, 0.91 + 0.4 * s, 0.6 * s, 0.6 * s, 0.04);
    for (const side of [-1, 1]) p.box(DARK, x + side * 0.32 * s, y + 1.95 * s, 0.9, 0.08, 0.6 * s, 0.08);
    p.box(DARK, x, y + 2.25 * s, 0.9, 0.72 * s, 0.08, 0.08);
  }
};

/** Two wings, a hall with a clock tower, a flag. */
const school: Look = (p, { size: { w, h, d }, wall, roof }, { kit, g, door }) => {
  const mid = 4.6, wing = (w - mid) / 2;
  for (const s of [-1, 1]) {
    const x = s * (mid / 2 + wing / 2);
    p.box(wall, x, h / 2, -0.4, wing, h, d - 0.8);
    p.box(STONE, x, 0.15, -0.4, wing + 0.2, 0.3, d - 0.6);
    p.box(TRIM, x, h / 2 + 0.05, -0.4, wing + 0.1, 0.18, d - 0.7);
    p.box(roof, x, h + 0.12, -0.4, wing + 0.4, 0.4, d - 0.3);
    for (const y of [h * 0.27, h * 0.76]) windows(p, { w: wing, d: d - 0.8 }, { y, h: h * 0.27, wide: 0.95, gap: 0.34, at: { x, z: -0.4 } });
    for (let i = 0; i < 3; i++) bush(p, x + (i - 1) * 1.4, d / 2 - 0.1, 0.8);
  }
  p.box("#f7b7a3", 0, (h + 1) / 2, 0, mid, h + 1, d);
  p.box(TRIM, 0, h + 1.05, 0, mid + 0.4, 0.3, d + 0.4);
  p.box(TRIM, 0, h / 2 + 0.2, d / 2 + 0.55, mid - 0.4, 0.3, 1.3);
  for (const x of [-1.75, 1.75]) p.tube(TRIM, x, h / 4 + 0.1, d / 2 + 1, 0.3, h / 2 + 0.1, 0.3);
  for (const x of [-1.35, 0, 1.35]) p.light(PANE, x, h * 0.8, d / 2 + 0.03, 0.95, h * 0.28, 0.06);
  steps(p, d, mid + 0.4);
  /* The clock tower. */
  const top = h + 1.2;
  p.box(wall, 0, top + 1.2, 0, 2.4, 2.4, 2.4);
  p.box(TRIM, 0, top + 2.4, 0, 2.8, 0.22, 2.8);
  p.hip(roof, 0, top + 3.5, 0, 3, 2, 3);
  p.tube(TRIM, 0, top + 1.3, 1.22, 1.7, 0.08, 1.7, { rx: Math.PI / 2 });
  p.tube(roof, 0, top + 1.3, 1.2, 1.95, 0.06, 1.95, { rx: Math.PI / 2 });
  const { BoxGeometry } = kit.three;
  kit.add(g, new BoxGeometry(0.4, 0.08, 0.04), DARK, 0.18, top + 1.3, 1.29, { shadow: false });
  const hand = kit.group(0, top + 1.3, 1.3, g);
  kit.add(hand, new BoxGeometry(0.07, 0.62, 0.04), DARK, 0, 0.28, 0, { shadow: false });
  if (kit.motion) kit.motions.add(hand, { motion: "spin", speed: -0.15, axis: "z" });
  p.tube(DARK, 0, top + 5, 0, 0.07, 1.6, 0.07);
  const flag = kit.add(g, new BoxGeometry(0.85, 0.5, 0.04), "#ec4899", 0.46, top + 5.5, 0);
  if (kit.motion) kit.motions.add(flag, { motion: "sway", amount: 0.15, speed: 1.6 });
  void door;
};

/** A white studio of coloured blocks, saw-tooth skylights, pencils for columns and a palette. */
const studio: Look = (p, { size: { w, h, d }, wall, roof }) => {
  p.box("#fffaf5", 0, h / 2, 0, w, h, d);
  p.box(roof, 0, 0.16, 0, w + 0.2, 0.32, d + 0.2);
  const paint = ["#f472b6", "#38bdf8", "#34d399", "#a78bfa", "#fb7185"];
  /* Big square windows, each frame a colour. */
  for (let i = 0; i < 4; i++) {
    const x = [-3.5, -2, 2, 3.5][i];
    p.box(paint[i], x, h * 0.3, d / 2 + 0.02, 1.35, 1.7, 0.1);
    p.light(PANE, x, h * 0.3, d / 2 + 0.07, 1.05, 1.4, 0.06);
  }
  p.box(paint[4], 0, h * 0.76, d / 2 + 0.02, w - 1, 1.2, 0.1);
  p.light(PANE, 0, h * 0.76, d / 2 + 0.07, w - 1.3, 0.9, 0.06);
  for (const x of [-2.4, -0.8, 0.8, 2.4]) p.box(TRIM, x, h * 0.76, d / 2 + 0.1, 0.1, 0.9, 0.06);
  /* The roof: three slanting skylights. */
  for (let i = 0; i < 3; i++) {
    const x = (i - 1) * (w / 3);
    p.box(paint[i + 1], x, h + 0.5, 0, w / 3 - 0.1, 0.16, d + 0.3, { rz: 0.42 });
    p.box(wall, x + w / 6 - 0.1, h + 0.55, 0, 0.12, 1.15, d);
  }
  /* Pencils. */
  for (const s of [-1, 1]) {
    const x = s * (w / 2 + 0.1), z = d / 2 + 0.35, tall = h + 0.9;
    p.tube(s < 0 ? "#38bdf8" : "#f472b6", x, tall / 2, z, 0.62, tall, 0.62);
    p.tube("#fbcfe8", x, 0.25, z, 0.66, 0.5, 0.66);
    p.cone("#f3d2ac", x, tall + 0.4, z, 0.62, 0.8, 0.62);
    p.cone(s < 0 ? "#0369a1" : "#be185d", x, tall + 0.67, z, 0.22, 0.28, 0.22);
  }
  /* The palette over the door. */
  const y = h + 1.6;
  p.tube("#d8a273", 0, y, d / 2 + 0.1, 2.9, 0.16, 2.2, { rx: Math.PI / 2 });
  for (const [i, [x, dy]] of ([[-0.9, 0.2], [-0.35, 0.65], [0.4, 0.62], [0.95, 0.15]] as const).entries()) p.ball(paint[i], x, y + dy, d / 2 + 0.22, 0.5, 0.5, 0.16);
  p.ball("#ffffff", 0.35, y - 0.45, d / 2 + 0.2, 0.5, 0.42, 0.1);
  steps(p, d, 3.6);
};

/** A tower of glass with a friendly robot's face, turning rings and an aerial. */
const tower: Look = (p, { size: { w, h, d }, roof }, { kit, g }) => {
  const parts = [[0, 0.42, 1], [0.42, 0.74, 0.84], [0.74, 1, 0.68]] as const;
  for (const [from, to, s] of parts) {
    const a = from * h, tall = (to - from) * h, ww = w * s, dd = d * s;
    p.box("#e8edff", 0, a + tall / 2, 0, ww, tall, dd);
    for (let y = a + 0.95; y < a + tall - 0.3; y += 1.25) {
      if (from === 0 && y < 3) {
        for (const x of [-1, 1]) p.light("#8fd3ff", x * ww * 0.35, y, dd / 2 + 0.02, ww * 0.22, 0.85, 0.06);
      } else if (from < 0.74) p.light("#8fd3ff", 0, y, dd / 2 + 0.02, ww - 0.6, 0.85, 0.06);
      for (const side of [-1, 1]) p.light("#8fd3ff", side * (ww / 2 + 0.02), y, 0, 0.06, 0.85, dd - 0.6);
    }
    for (const x of [-1, 1]) for (const z of [-1, 1]) p.box(roof, (x * ww) / 2, a + tall / 2, (z * dd) / 2, 0.26, tall, 0.26);
    p.box(roof, 0, a + tall, 0, ww + 0.45, 0.28, dd + 0.45);
  }
  /* The robot's face looks down the street. */
  const fy = h * 0.87, fz = (d * 0.68) / 2;
  p.box("#312e81", 0, fy, fz + 0.03, w * 0.56, h * 0.17, 0.1);
  for (const x of [-1, 1]) p.light("#5eead4", x * w * 0.14, fy + 0.3, fz + 0.12, 0.62, 0.62, 0.1, "ball");
  p.light("#5eead4", 0, fy - 0.62, fz + 0.12, w * 0.24, 0.14, 0.06);
  for (const x of [-1, 1]) {
    p.light("#5eead4", x * w * 0.13, fy - 0.52, fz + 0.12, 0.14, 0.24, 0.06);
    p.tube("#f472b6", x * (w * 0.34 + 0.2), fy, 0, 1.3, 0.5, 1.3, { rz: Math.PI / 2 });
  }
  p.tube(DARK, 0, h + 1, 0, 0.14, 2, 0.14);
  const tip = kit.add(g, new kit.three.SphereGeometry(0.34, 12, 8), "#f472b6", 0, h + 2.1, 0, { glow: true });
  if (kit.motion) kit.motions.add(tip, { motion: "twinkle", amount: 0.6, speed: 1.5 });
  /* A ring of light turns round the waist. */
  const ring = kit.add(g, new kit.three.TorusGeometry(w * 0.74, 0.09, 6, 40), "#22d3ee", 0, h * 0.58, 0, { glow: true, shadow: false });
  ring.rotation.x = Math.PI / 2 + 0.16;
  if (kit.motion) kit.motions.add(ring, { motion: "sway", amount: 0.07, speed: 0.7 });
  p.box(roof, 0, 3.05, d / 2 + 0.6, 3.6, 0.26, 1.4);
  for (const x of [-1.6, 1.6]) p.tube(TRIM, x, 1.5, d / 2 + 1.1, 0.16, 3, 0.16);
  steps(p, d, 4);
};

/** A white laboratory: a glass dome, a telescope, a giant flask and a rocket. */
const lab: Look = (p, { size: { w, h, d }, wall, roof }) => {
  p.box(wall, 0, h * 0.31, 0, w, h * 0.62, d);
  p.box("#f8fcff", -w * 0.16, h * 0.5, 0, w * 0.52, h, d * 0.9);
  p.box(roof, 0, h * 0.62, 0, w + 0.3, 0.26, d + 0.3);
  p.box(roof, -w * 0.16, h, 0, w * 0.52 + 0.3, 0.26, d * 0.9 + 0.3);
  p.box(roof, 0, 0.15, 0, w + 0.2, 0.3, d + 0.2);
  windows(p, { w, d }, { y: h * 0.32, h: 1.4, wide: 1.5, gap: 0.35, skip: 1 });
  windows(p, { w: w * 0.52, d: d * 0.9 }, { y: h * 0.8, h: 1.2, wide: 1.1, gap: 0.3, at: { x: -w * 0.16, z: 0 } });
  /* The glass dome with a planet in it. */
  const dx = w * 0.3, dy = h * 0.62;
  p.tube(TRIM, dx, dy + 0.2, 0, 4.2, 0.4, 4.2);
  p.ball("#bae6fd", dx, dy + 0.35, 0, 3.9, 4, 3.9);
  for (const ry of [0, Math.PI / 3, -Math.PI / 3]) p.box(TRIM, dx, dy + 0.4, 0, 3.98, 0.1, 0.1, { ry });
  /* The telescope. */
  p.tube("#64748b", -w * 0.3, h + 0.5, 0, 0.5, 1, 0.5);
  p.tube(TRIM, -w * 0.3 + 0.3, h + 1.35, 0.35, 0.75, 2.5, 0.75, { rz: -0.7, rx: 0.45 });
  p.tube(roof, -w * 0.3 + 1.05, h + 2.2, 0.86, 0.86, 0.3, 0.86, { rz: -0.7, rx: 0.45 });
  /* A flask, half full, beside the door. */
  const fx = -w / 2 - 1.2;
  p.ball("#d9f3ff", fx, 1, d / 2 - 1, 2, 2, 2);
  p.ball("#34d399", fx, 0.86, d / 2 - 1, 2.04, 1.5, 2.04);
  p.tube("#d9f3ff", fx, 2.3, d / 2 - 1, 0.7, 1.2, 0.7);
  p.tube(TRIM, fx, 2.9, d / 2 - 1, 0.9, 0.14, 0.9);
  /* The rocket on its pad. */
  const rx = w / 2 + 1.7, rz = d / 2 - 1.4;
  p.tube("#94a3b8", rx, 0.1, rz, 2.4, 0.2, 2.4);
  p.tube(TRIM, rx, 2.4, rz, 1.2, 3.4, 1.2);
  p.cone("#f43f5e", rx, 4.8, rz, 1.22, 1.5, 1.22);
  p.light("#7dd3fc", rx, 3.1, rz + 0.55, 0.6, 0.6, 0.2, "ball");
  for (const [x, z] of [[-1, 0], [1, 0], [0, 1]] as const) p.box("#f43f5e", rx + x * 0.72, 0.95, rz + z * 0.72, x ? 0.55 : 0.12, 1.3, z ? 0.55 : 0.12);
  steps(p, d, 4);
};

/** A stadium: a ring of arches, blue roof, floodlights. */
const dome: Look = (p, { size: { w, h, d }, wall, roof }) => {
  p.tube(wall, 0, h * 0.4, 0, w, h * 0.8, d);
  p.tube(roof, 0, h * 0.82, 0, w + 0.7, 0.4, d + 0.5);
  p.tube("#dbe6ff", 0, h * 0.94, 0, w * 0.94, h * 0.16, d * 0.94);
  p.tube("#4ea35d", 0, h * 1.021, 0, w * 0.72, 0.03, d * 0.62);
  p.tube(roof, 0, 0.2, 0, w + 0.2, 0.4, d + 0.2);
  const n = 26;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2;
    const x = Math.sin(a) * w * 0.5, z = Math.cos(a) * d * 0.5;
    const ry = Math.atan2(Math.sin(a) / w, Math.cos(a) / d);
    p.box(TRIM, x, h * 0.4, z, 0.3, h * 0.8, 0.36, { ry });
    if (Math.abs(x) < 1.6 && z > 0) continue;
    const b = ((i + 0.5) / n) * Math.PI * 2;
    p.box("#8db7f5", Math.sin(b) * w * 0.5, h * 0.42, Math.cos(b) * d * 0.5, 0.95, h * 0.5, 0.12, { ry: Math.atan2(Math.sin(b) / w, Math.cos(b) / d) });
  }
  p.box(wall, 0, h * 0.36, d / 2 - 0.5, 4.6, h * 0.72, 1);
  p.box(roof, 0, h * 0.74, d / 2 - 0.3, 5, 0.3, 1.6);
  for (const x of [-1, 1]) for (const z of [-1, 1]) {
    const lx = x * w * 0.42, lz = z * d * 0.36, top = h + 2.6;
    p.tube("#94a3b8", lx, top / 2, lz, 0.22, top, 0.22);
    p.box("#475569", lx, top, lz, 1.7, 0.9, 0.2);
    for (const dx of [-0.5, 0, 0.5]) for (const dy of [-0.2, 0.2]) p.light("#f8fafc", lx + dx, top + dy, lz + 0.12, 0.36, 0.3, 0.06);
  }
  /* A ball over the gate. */
  p.ball("#ffffff", 0, h * 0.74 + 1.05, d / 2 - 0.2, 1.8, 1.8, 1.8);
  for (const [x, y, z] of [[0, 0, 0.86], [0.62, 0.42, 0.48], [-0.62, 0.42, 0.48], [0.4, -0.6, 0.5], [-0.4, -0.6, 0.5]] as const) p.ball("#1e3a8a", x, h * 0.74 + 1.05 + y, d / 2 - 0.2 + z, 0.42, 0.42, 0.22);
};

/** City Hall: broad steps, eight columns, a pediment and a high dome with a flag. */
const hall: Look = (p, { size: { w, h, d }, wall, roof }, { kit, g }) => {
  p.box(wall, 0, h / 2, -0.4, w, h, d - 0.8);
  p.box(STONE, 0, 0.2, -0.3, w + 0.5, 0.4, d - 0.4);
  p.box(TRIM, 0, h, -0.4, w + 0.5, 0.36, d - 0.2);
  for (const y of [h * 0.27, h * 0.72]) windows(p, { w, d: d - 0.8 }, { y, h: h * 0.24, wide: 0.95, gap: 0.55, skip: y < h / 2 ? 1 : undefined, at: { x: 0, z: -0.4 } });
  portico(p, { at: [-4, -2.9, -1.75, 1.75, 2.9, 4], z: d / 2 + 0.55, height: h - 0.35, width: 9.4, depth: 1.7, peak: 1.9, face: wall, edge: TRIM });
  p.tube(roof, 0, h + 0.85, d / 2 + 1.08, 0.95, 0.1, 0.95, { rx: Math.PI / 2 });
  p.box(roof, 0, 0.03, d / 2 + 1.1, 3, 0.07, 2.4);
  /* The dome on its drum. */
  p.tube(wall, 0, h + 1.1, -0.9, 5, 2, 5);
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    p.tube(TRIM, Math.sin(a) * 2.6, h + 1.1, -0.9 + Math.cos(a) * 2.6, 0.24, 2, 0.24);
  }
  p.tube(TRIM, 0, h + 2.15, -0.9, 5.7, 0.24, 5.7);
  p.ball(roof, 0, h + 2.2, -0.9, 5, 4.8, 5);
  p.tube(TRIM, 0, h + 4.8, -0.9, 0.9, 0.7, 0.9);
  p.cone(roof, 0, h + 5.4, -0.9, 1.1, 0.7, 1.1);
  p.tube(DARK, 0, h + 6.4, -0.9, 0.08, 1.7, 0.08);
  const flag = kit.add(g, new kit.three.BoxGeometry(1, 0.6, 0.04), "#8b5cf6", 0.52, h + 6.9, -0.9);
  if (kit.motion) kit.motions.add(flag, { motion: "sway", amount: 0.15, speed: 1.6 });
};

/** Friends' hall: a round pavilion under two big roofs, open all round, with bunting. */
const pavilion: Look = (p, { size: { w, h, d }, wall, roof }) => {
  p.tube(STONE, 0, 0.06, 0, w + 1, 0.12, d + 1);
  p.tube(wall, 0, h * 0.42, 0, w * 0.86, h * 0.84, d * 0.86);
  p.box(wall, 0, h * 0.4, d / 2 - 0.5, 3.4, h * 0.8, 1);
  const n = 14;
  for (let i = 0; i < n; i++) {
    const a = ((i + 0.5) / n) * Math.PI * 2, x = Math.sin(a), z = Math.cos(a);
    const ry = Math.atan2(x / w, z / d);
    p.tube(TRIM, x * w * 0.5, h * 0.44, z * d * 0.5, 0.26, h * 0.88, 0.26);
    if (z < 0.86) p.light("#fbd5e8", x * w * 0.432, h * 0.46, z * d * 0.432, 1.05, h * 0.5, 0.08);
    p.cone(["#f472b6", "#38bdf8", "#34d399"][i % 3], x * w * 0.53, h * 0.8, z * d * 0.53, 0.5, 0.5, 0.08, { ry, rx: Math.PI });
  }
  p.cone(roof, 0, h + 0.55, 0, w * 1.28, 1.9, d * 1.3);
  p.tube(wall, 0, h + 1.3, 0, w * 0.44, 0.9, d * 0.44);
  p.cone("#a78bfa", 0, h + 2.45, 0, w * 0.62, 1.6, d * 0.64);
  /* Two hearts for one: friends. */
  for (const s of [-1, 1]) p.ball("#fb7185", s * 0.3, h + 3.75, 0, 0.72, 0.72, 0.5);
  p.hip("#fb7185", 0, h + 3.38, 0, 0.85, 0.8, 0.36, { rx: Math.PI });
};

/** A corner café: striped awnings, a terrace, and a cup as big as a car on the roof. */
const cafe: Look = (p, { size: { w, h, d }, wall, roof }, { kit, g, door }) => {
  p.box(wall, 0, h / 2, 0, w, h, d);
  p.box("#7c4a2d", 0, 0.4, 0, w + 0.14, 0.8, d + 0.14);
  p.box(roof, 0, h, 0, w + 0.4, 0.36, d + 0.4);
  const side = (w - door.w) / 2 - 0.6;
  for (const s of [-1, 1]) {
    const x = s * (door.w / 2 + side / 2 + 0.3);
    p.box("#7c4a2d", x, 1.62, d / 2 + 0.01, side + 0.16, 1.56, 0.1);
    p.light("#ffe3cf", x, 1.62, d / 2 + 0.06, side, 1.4, 0.06);
    for (const [k, cake] of ["#f472b6", "#a16207", "#fb7185"].entries()) p.tube(cake === "#a16207" ? "#8b5e3c" : cake, x + (k - 1) * side * 0.3, 1.1, d / 2 + 0.16, 0.42, 0.34, 0.12);
  }
  for (let i = 0; i < 10; i++) p.box(i % 2 ? TRIM : "#e11d48", -w / 2 + (w / 10) * (i + 0.5), 2.7, d / 2 + 0.6, w / 10, 0.08, 1.35, { rx: 0.32 });
  windows(p, { w, d }, { y: h * 0.8, h: 0.95, wide: 1.2, gap: 0.4 });
  /* The cup. */
  p.tube(TRIM, 0, h + 0.28, 0, 3.1, 0.16, 3.1);
  p.tube("#fb7185", 0, h + 1.05, 0, 2.1, 1.5, 2.1);
  p.tube("#7c4a2d", 0, h + 1.82, 0, 1.85, 0.06, 1.85);
  const { TorusGeometry, SphereGeometry } = kit.three;
  kit.add(g, new TorusGeometry(0.46, 0.13, 8, 18), "#fb7185", 1.2, h + 1.1, 0);
  for (const [i, x] of [-0.3, 0.3].entries()) {
    const steam = kit.add(g, new SphereGeometry(0.26, 8, 6), "#ffffff", x, h + 2.5 + i * 0.45, 0, { shadow: false });
    if (kit.motion) kit.motions.add(steam, { motion: "bob", amount: 0.2, speed: 0.8 + i * 0.2 });
  }
  /* The terrace: tables under umbrellas, clear of the door. */
  for (const s of [-1, 1]) {
    const x = s * (w / 2 - 0.5), z = d / 2 + 1.5;
    p.tube(TRIM, x, 0.72, z, 1, 0.08, 1);
    p.tube("#7c4a2d", x, 1.1, z, 0.1, 2.2, 0.1);
    p.cone(s < 0 ? "#fb7185" : "#38bdf8", x, 2.4, z, 2, 0.6, 2);
  }
};

/** A forest: great trees, rocks, a tree house, toadstools. The way in is the ring of light between two old trunks. */
const forest: Look = (p, { size: { w, h, d } }, { kit, g }) => {
  const greens = ["#2f7d4f", "#3f9560", "#57ab63", "#6fbf73"];
  const tree = (x: number, z: number, s: number, i: number) => {
    const tall = h * s;
    p.tube("#7a5236", x, tall * 0.28, z, 0.62 * s, tall * 0.56, 0.62 * s);
    if (i % 3 === 0) for (let k = 0; k < 4; k++) p.cone(greens[(i + k) % 4], x, tall * (0.4 + k * 0.17), z, (3.7 - k * 0.72) * s, tall * 0.3, (3.7 - k * 0.72) * s);
    else for (const [dx, dy, dz, r] of [[0, 0.72, 0, 3.4], [-0.9, 0.58, 0.3, 2.4], [0.95, 0.6, -0.1, 2.5], [0.1, 0.92, -0.2, 2.2]] as const) p.ball(greens[(i + Math.round(r)) % 4], x + dx * s, tall * dy, z + dz * s, r * s, r * 0.86 * s, r * s);
  };
  /* The ground of the wood, and a hill at the back. */
  p.tube("#5f9f58", 0, 0.03, -0.3, w + 2.4, 0.06, d + 2);
  p.ball("#4f8d50", 0, 0, -d * 0.42, w, 3.2, 5);
  const spots: readonly (readonly [number, number, number])[] = [
    [-0.47, 0.18, 0.86], [-0.3, -0.12, 1.02], [-0.5, -0.32, 1.1], [-0.16, -0.42, 1.16], [0.1, -0.36, 1.05],
    [0.3, -0.42, 1.18], [0.5, -0.24, 1], [0.48, 0.2, 0.84], [0.02, -0.5, 1.2], [-0.36, -0.52, 0.95], [0.42, -0.54, 1.05],
  ];
  spots.forEach(([x, z, s], i) => tree(x * w, z * d, s, i));
  /* The tree house, its ladder and its rope bridge. */
  const hx = w * 0.27, hz = -d * 0.06, hy = 3.1;
  p.tube("#7a5236", hx, hy / 2, hz, 0.9, hy, 0.9);
  p.box(WOOD, hx, hy, hz, 3.1, 0.2, 2.7);
  p.box("#c88d56", hx, hy + 0.95, hz, 2.1, 1.7, 1.8);
  p.hip("#b45377", hx, hy + 2.35, hz, 2.9, 1.2, 2.6);
  p.light("#ffe3cf", hx, hy + 1, hz + 0.92, 0.7, 0.7, 0.06);
  for (const dx of [-0.32, 0.32]) p.box(WOOD, hx + 1.1 + dx, hy / 2, hz + 1.5, 0.1, hy, 0.1, { rx: -0.1 });
  for (let y = 0.4; y < hy; y += 0.45) p.box(WOOD, hx + 1.1, y, hz + 1.65 - y * 0.1, 0.7, 0.08, 0.1);
  for (let i = 0; i < 9; i++) {
    const t = i / 8, x = hx - 1.6 - t * (w * 0.42);
    const y = hy - Math.sin(t * Math.PI) * 0.6;
    p.box(WOOD, x, y, hz - t * 0.4, 0.5, 0.08, 0.9);
    p.box("#e9d8b8", x, y + 0.55, hz - t * 0.4 + 0.45, 0.72, 0.05, 0.05);
  }
  /* Rocks, toadstools and fireflies. */
  for (const [x, z, s] of [[-0.24, 0.42, 1.3], [-0.31, 0.36, 0.9], [0.3, 0.45, 1.1], [-0.52, 0.42, 1]] as const) p.ball("#9aa3b2", x * w, s * 0.28, z * d, s, s * 0.8, s * 0.9);
  for (const [x, z, s, color] of [[-0.17, 0.52, 1, "#f43f5e"], [0.22, 0.5, 1.2, "#ec4899"], [0.37, 0.4, 0.8, "#a855f7"], [-0.42, 0.52, 0.9, "#ec4899"]] as const) {
    p.tube("#fdf2e9", x * w, 0.3 * s, z * d, 0.24 * s, 0.6 * s, 0.24 * s);
    p.ball(color, x * w, 0.62 * s, z * d, 0.85 * s, 0.6 * s, 0.85 * s);
    for (const dx of [-0.2, 0.14]) p.ball("#ffffff", x * w + dx * s, 0.8 * s, z * d + 0.26 * s, 0.16 * s, 0.12 * s, 0.12 * s);
  }
  /* The gate: two leaning trunks and a leafy arch over the portal. */
  for (const s of [-1, 1]) {
    p.tube("#6b4630", s * 1.55, 1.75, d / 2 + 0.5, 0.6, 3.5, 0.6, { rz: s * 0.1 });
    p.ball(greens[2], s * 1.4, 3.6, d / 2 + 0.5, 1.7, 1.2, 1.3);
  }
  p.ball(greens[3], 0, 4, d / 2 + 0.45, 2.6, 1.2, 1.3);
  const { SphereGeometry } = kit.three;
  for (const [i, [x, y, z]] of ([[-2.6, 2.2, 2.6], [2.9, 1.7, 3.2], [-4.4, 2.8, 1.4], [4.6, 2.5, 2.2]] as const).entries()) {
    const fly = kit.add(g, new SphereGeometry(0.09, 6, 5), "#a7f3d0", x, y, z, { glow: true, shadow: false });
    if (kit.motion) kit.motions.add(fly, { motion: "bob", amount: 0.35, speed: 0.6 + i * 0.17 });
  }
};

/** Fun Park: a big wheel, a merry-go-round, a striped tent and a gate of lights. */
const park: Look = (p, { size: { w, h, d }, roof }, { kit, g }) => {
  const cabins = ["#38bdf8", "#34d399", "#a78bfa", "#f472b6"];
  const r = h * 0.4, wx = -w * 0.16, wy = r + 1.1, wz = -d * 0.25;
  const wheel = kit.group(wx, wy, wz, g);
  const rim = buildParts(kit, wheel);
  kit.add(wheel, new kit.three.TorusGeometry(r, 0.12, 8, 44), roof);
  kit.add(wheel, new kit.three.TorusGeometry(r * 0.7, 0.07, 6, 36), "#fbcfe8");
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    if (i < 6) rim.box("#fbcfe8", 0, 0, 0, 0.08, r * 2, 0.08, { rz: a });
    rim.box(cabins[i % 4], Math.cos(a) * r, Math.sin(a) * r, 0, 0.78, 0.7, 0.7);
    rim.light("#fdf2f8", Math.cos(a + 0.26) * r, Math.sin(a + 0.26) * r, 0.14, 0.18, 0.18, 0.1);
  }
  rim.tube(roof, 0, 0, 0, 1, 0.6, 1, { rx: Math.PI / 2 });
  rim.done();
  if (kit.motion) kit.motions.add(wheel, { motion: "spin", speed: 0.16, axis: "z" });
  for (const z of [-0.6, 0.6]) for (const s of [-1, 1]) p.box("#db2777", wx + s * r * 0.3, wy / 2, wz + z, 0.24, wy * 1.05, 0.24, { rz: s * 0.27 });
  /* The merry-go-round. */
  const cx = w * 0.36, cz = -0.2;
  p.tube("#a78bfa", cx, 0.16, cz, 3.8, 0.32, 3.8);
  p.tube(TRIM, cx, 1.4, cz, 0.4, 2.4, 0.4);
  p.cone("#ec4899", cx, 3.2, cz, 4.3, 1.4, 4.3);
  p.tube(TRIM, cx, 2.5, cz, 4.1, 0.24, 4.1);
  p.ball("#7dd3fc", cx, 4, cz, 0.5, 0.5, 0.5);
  const ride = kit.group(cx, 0, cz, g);
  const horses = buildParts(kit, ride);
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2, x = Math.sin(a) * 1.4, z = Math.cos(a) * 1.4;
    horses.tube("#fde2f1", x, 1.35, z, 0.07, 2.1, 0.07);
    horses.ball(cabins[i % 4], x, 1.05, z, 0.46, 0.46, 0.85, { ry: a + Math.PI / 2 });
    horses.ball(cabins[i % 4], x + Math.cos(a) * 0.4, 1.42, z - Math.sin(a) * 0.4, 0.3, 0.4, 0.34);
  }
  horses.done();
  if (kit.motion) kit.motions.add(ride, { motion: "spin", speed: 0.4, axis: "y" });
  /* The tent. */
  p.tube("#fff1f7", -w * 0.42, 0.9, d * 0.2, 2.6, 1.8, 2.6);
  p.cone("#8b5cf6", -w * 0.42, 2.5, d * 0.2, 3.1, 1.5, 3.1);
  p.ball("#f472b6", -w * 0.42, 3.3, d * 0.2, 0.36, 0.36, 0.36);
  /* The gate. */
  for (const s of [-1, 1]) {
    for (let i = 0; i < 6; i++) p.tube(i % 2 ? TRIM : "#ec4899", s * 1.7, 0.25 + i * 0.5, d / 2, 0.5, 0.5, 0.5);
    p.ball("#a78bfa", s * 1.7, 3.3, d / 2, 0.75, 0.75, 0.75);
  }
  p.box("#ec4899", 0, 2.95, d / 2, 3.3, 0.62, 0.3);
  for (let i = 0; i < 7; i++) p.light("#fdf2f8", (i - 3) * 0.44, 3.34, d / 2 + 0.1, 0.18, 0.18, 0.18, "ball");
};

export const PLACE_LOOKS: Partial<Record<CityBuilding["style"], Look>> = {
  library, market, school, studio, tower, lab, dome, hall, pavilion, cafe, forest, park,
};
