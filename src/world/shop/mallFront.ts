import { ShopAPI } from "../../lib/shop";
import { STORE_DEFAULTS } from "../../lib/storeDesign";
import type { Parts } from "../city/buildParts";
import { LOOKS } from "./departments";

/**
 * The mall's front: glass, automatic doors, a canopy on columns. The street
 * and the hall inside are both built with it, in the colours the owner chose
 * for the shop, so the child walks into the building it saw.
 */
export const MALL_GLASS = "#9fdcf2";
/** Both leaves together: wide enough for two to pass. */
export const MALL_DOOR = 2.2;
const FRAME = "#ffffff";

/** The shop's look now (Shop Studio → 3D shop). */
export const shopLook = () => LOOKS[(ShopAPI.current().store ?? STORE_DEFAULTS).look];

/** The way in, standing on the wall at `z`, `hall` wide and up to `sill` high. Returns where its columns stand. */
export function mallEntrance(p: Parts, { z, hall, sill, door, roof, at = 0 }: { z: number; hall: number; sill: number; door: { w: number; h: number }; roof: string; at?: number }) {
  const from = door.w / 2 + 0.14, edge = hall / 2 - 0.12, wide = edge - from, head = door.h + 0.14;
  for (const s of [-1, 1]) {
    const x = at + s * (from + wide / 2);
    p.light(MALL_GLASS, x, sill / 2, z + 0.02, wide, sill - 0.1, 0.05);
    for (const post of [from, from + wide / 2, edge]) p.box(FRAME, at + s * post, sill / 2, z + 0.06, 0.11, sill, 0.1);
  }
  /* Glass over the door, and one bar across all of it. */
  if (sill - head > 0.2) p.light(MALL_GLASS, at, (head + sill) / 2, z + 0.02, from * 2, sill - head, 0.05);
  p.box(FRAME, at, head, z + 0.06, edge * 2, 0.12, 0.12);
  /* The canopy, lit from below, and a mat to walk in on. */
  p.box(roof, at, sill, z + 0.65, hall + 0.3, 0.34, 1.5);
  p.light("#ffffff", at, sill - 0.19, z + 0.65, hall - 0.6, 0.05, 1.1);
  p.box(roof, at, 0.05, z + 0.85, door.w + 0.2, 0.03, 1.5);
  const columns = [-1, 1].map((s) => ({ x: at + s * (hall / 2 - 0.3), z: z + 1.1 }));
  for (const c of columns) p.tube(FRAME, c.x, sill / 2, c.z, 0.24, sill, 0.24);
  return columns;
}

/** What shows through the doors from the street: the light hall, its floor and two of its stands. */
export function mallLobby(p: Parts, z: number, door: { w: number; h: number }) {
  const look = shopLook();
  p.light(look.air, 0, door.h / 2, z + 0.01, door.w, door.h, 0.02);
  p.box(look.floor[1], 0, 0.22, z + 0.02, door.w, 0.44, 0.02);
  for (const [x, color] of [[-0.62, "#2563eb"], [0.62, "#059669"]] as const) {
    p.box("#ffffff", x, 0.95, z + 0.03, 0.72, 1.05, 0.02);
    p.box(color, x, 1.5, z + 0.04, 0.8, 0.2, 0.02);
    for (const y of [0.55, 0.95]) {
      p.box(color, x, y, z + 0.04, 0.72, 0.05, 0.02);
      for (const [i, dx] of [-0.2, 0, 0.2].entries()) p.ball(["#f472b6", "#38bdf8", "#a78bfa"][i], x + dx, y + 0.13, z + 0.04, 0.15, 0.17, 0.02);
    }
  }
}
