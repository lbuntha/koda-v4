import type { Group, Mesh, Object3D } from "three";
import type { RoomKit } from "../../skills/kit/world3d/house/roomKit";
import { OUTDOORS } from "../worldLook";
import type { HouseLook, WallSkin } from "./looks";
import { ROOM_D as D, ROOM_H as H, ROOM_W as W, houseShape } from "./rooms";
import { FRONT_DOOR_X, type Face } from "./shell";

/**
 * The modern house: white floors that reach out over each other, wood and stone
 * walls, glass from floor to ceiling with the rooms showing through, glass
 * railings, a slatted roof over a patio. Every part belongs to a room, so the
 * villa grows as the child builds. Used by any look with `modern` (looks.ts).
 */
type Extra = { rough?: number; metal?: number; glow?: string; shadow?: boolean };
interface Tools {
  kit: RoomKit;
  box(g: Object3D, c: string, w: number, h: number, d: number, x: number, y: number, z: number, o?: Extra): Mesh;
  ball(g: Object3D, c: string, r: number, x: number, y: number, z: number, o?: Extra): Mesh;
  rod(g: Object3D, c: string, top: number, foot: number, h: number, x: number, y: number, z: number, o?: Extra): Mesh;
  glass(g: Object3D, w: number, h: number, x: number, y: number, z: number, on?: boolean): Mesh;
  dress(mesh: Mesh, name: WallSkin | "tiles", color: string, w: number, h: number, from?: { x: number; y: number }): Mesh;
  settle(g: Group): Mesh | null;
  lit(on: boolean): [string, Extra];
}

type Wall = "white" | "wood" | "stone";
/** One stretch of wall, left to right, with a window in it: `hole` is left, right, foot, top, and how many panes. */
interface Bay { from: number; to: number; wall: Wall; hole?: readonly [number, number, number, number, number]; slats?: boolean; plants?: boolean; rail?: boolean }

/** The street side of each room. The bedroom's stretch with the front door is made in `face`. */
const BAYS: Readonly<Record<string, readonly Bay[]>> = {
  bedroom: [{ from: -2.2, to: 0.42, wall: "white", hole: [-1.85, 0.05, 0.42, 2.2, 3] }],
  living: [{ from: -2.2, to: 2.2, wall: "white", hole: [-2, 2, 0.04, 2.36, 4] }],
  bath: [{ from: -1.9, to: 1.9, wall: "wood", hole: [-1.35, 1.35, 1.55, 2.2, 3] }],
  study: [{ from: -2.2, to: 2.2, wall: "wood", hole: [-1.7, 1.7, 0.45, 2.28, 4], plants: true }],
  guest: [{ from: -2.2, to: 2.2, wall: "white", hole: [-1.85, 1.85, 0.1, 2.34, 4], rail: true }],
  studio: [{ from: -2.2, to: 0, wall: "wood", hole: [-1.85, -0.3, 0.3, 2.28, 2] }, { from: 0, to: 2.2, wall: "wood", hole: [0.3, 1.85, 0.3, 2.28, 2] }],
  hall: [{ from: -1.3, to: 1.3, wall: "stone", hole: [-0.42, 0.42, 0.25, 2.5, 1] }],
};
const CHIPS = ["#ffffff", "#ef4444", "#38bdf8", "#c79a6b", "#1f2937"];

export function modernParts({ kit, box, ball, rod, glass, dress, settle, lit }: Tools) {
  const M = kit.three;
  const LEAVES = ["#3f9b58", "#5cb87a", "#2f7d4a"];

  /** A box of green with some of it hanging down. */
  const greens = (g: Object3D, L: HouseLook, x: number, y: number, z: number, w: number) => {
    box(g, L.modern!.wood, w, 0.2, 0.26, x, y, z);
    const n = Math.round(w / 0.17);
    for (let i = 0; i < n; i++) {
      const at = x - w / 2 + 0.1 + (i * (w - 0.2)) / Math.max(1, n - 1);
      ball(g, LEAVES[i % 3], 0.12 + (i % 2) * 0.03, at, y + 0.14 + (i % 3) * 0.03, z);
      if (i % 2) ball(g, LEAVES[(i + 1) % 3], 0.09, at, y - 0.08 - (i % 4) * 0.06, z + 0.14);
    }
  };

  /** A railing of clear glass with a slim top, `w` long. */
  const rail = (g: Object3D, L: HouseLook, x: number, z: number, w: number, yaw: number) => {
    const r = new M.Group();
    r.position.set(x, 0.12, z);
    r.rotation.y = yaw;
    g.add(r);
    glass(r, w - 0.06, 0.66, 0, 0.36, 0);
    box(r, L.trim, w, 0.05, 0.07, 0, 0.72, 0);
    for (let i = 0; i <= 3; i++) box(r, L.trim, 0.04, 0.7, 0.05, -w / 2 + 0.03 + (i * (w - 0.06)) / 3, 0.35, 0);
  };

  /** A palm with a bent trunk. */
  const palm = (g: Object3D, x: number, z: number, tall: number, foot: number) => {
    for (let i = 0; i < 6; i++) rod(g, i % 2 ? "#a47148" : "#8f5f3b", 0.1 - i * 0.004, 0.13 - i * 0.004, tall / 6 + 0.03, x + i * i * 0.012, foot + ((i + 0.5) * tall) / 6, z);
    const top = { x: x + 0.34, y: foot + tall };
    for (let i = 0; i < 9; i++) {
      const a = (i * Math.PI * 2) / 9;
      for (const [far, down, size] of [[0.45, 0.06, 0.5], [1.05, -0.2, 0.46]] as const) {
        const leaf = ball(g, LEAVES[i % 3], 1, top.x + Math.cos(a) * far, top.y + down, z + Math.sin(a) * far);
        leaf.scale.set(size, 0.05, 0.15);
        leaf.rotation.set(0, -a, far > 0.6 ? -0.65 : -0.15);
      }
    }
    for (let i = 0; i < 3; i++) ball(g, "#8f5f3b", 0.1, top.x - 0.12 + i * 0.12, top.y - 0.12, z + 0.12);
  };

  return {
    rail,

    /** One room's street side. `door`: the gap for the front door, which the caller hangs. */
    face(face: Group, L: HouseLook, r: Face, { lit: on, night, door }: { lit: boolean; night: boolean; door?: { width: number; height: number } }) {
      const { wood, stone } = L.modern!;
      const paint: Record<Wall, [string, WallSkin]> = { white: [L.wall, "plaster"], wood: [wood, "siding"], stone: [stone, "plaster"] };
      const key = r.id.startsWith("hall") ? "hall" : r.id;
      const wall = (kind: Wall, x0: number, x1: number, y0: number, y1: number) => {
        if (x1 - x0 < 0.01 || y1 - y0 < 0.01) return;
        const [color, skin] = paint[kind];
        dress(box(face, color, x1 - x0, y1 - y0, 0.1, (x0 + x1) / 2, (y0 + y1) / 2, 0), skin, color, x1 - x0, y1 - y0, { x: x0 + 3, y: y0 });
      };
      const extras = new M.Group();
      face.add(extras);
      const edge = 0.012;
      for (const bay of BAYS[key]) {
        const [left, right] = [bay.from - (bay.from === -r.w / 2 ? edge : 0), bay.to + (bay.to === r.w / 2 ? edge : 0)];
        const h = bay.hole;
        if (!h) {
          wall(bay.wall, left, right, 0, H);
          continue;
        }
        const [a, b, foot, top, panes] = h;
        wall(bay.wall, left, a, 0, H);
        wall(bay.wall, b, right, 0, H);
        wall(bay.wall, a, b, 0, foot);
        wall(bay.wall, a, b, top, H);
        const w = b - a, tall = top - foot, x = (a + b) / 2, y = (foot + top) / 2;
        glass(face, w, tall, x, y, 0, on);
        for (const at of [foot + 0.025, top - 0.025]) box(extras, L.trim, w, 0.06, 0.13, x, at, 0);
        for (let i = 0; i <= panes; i++) box(extras, L.trim, 0.055, tall, 0.13, a + (i * w) / panes, y, 0);
        if (bay.plants) greens(extras, L, x, foot - 0.12, 0.2, w);
        if (bay.rail) rail(extras, L, x, 0.42, w + 0.3, 0);
      }
      if (key === "hall") {
        /* Bright chips set in the stone. */
        for (let i = 0; i < 26; i++) {
          const side = i % 2 ? 1 : -1;
          const chip = kit.add(extras, new M.CircleGeometry(0.05 + (i % 4) * 0.014, 3 + (i % 3)), CHIPS[(i + r.floor) % CHIPS.length], side * (0.6 + ((i * 0.618 + r.floor * 0.3) % 1) * 0.55), 0.2 + (i / 26) * 2.3, 0.056, { shadow: false });
          chip.rotation.z = i * 1.3;
        }
      }
      if (key === "bath") for (let i = 0; i < 9; i++) box(extras, L.trim, 0.05, 1.3, 0.08, -1.2 + i * 0.3, 0.72, 0.08);
      /* The floor above reaches out over this one. */
      if (key !== "hall") {
        box(extras, L.wall, r.w + 0.02, 0.24, 0.62, 0, H - 0.06, 0.28);
        box(extras, L.trim, r.w + 0.02, 0.03, 0.6, 0, H - 0.19, 0.28);
      }
      if (key === "bedroom") {
        const { width, height } = door ?? { width: 0.95, height: 1.95 };
        const at = FRONT_DOOR_X + W / 2;
        const gap = { left: at - width / 2 - 0.08, right: at + width / 2 + 0.08 };
        wall("wood", 0.42, gap.left, 0, H);
        wall("wood", gap.right, r.w / 2 + edge, 0, H);
        wall("wood", gap.left, gap.right, height + 0.08, H);
        if (!door) box(extras, L.rug, width, height, 0.1, at, height / 2, 0.04);
        /* A canopy on two slim rods, a wall lamp, the number of the house and a pot by the door. */
        box(extras, L.wall, width + 0.75, 0.1, 1, at, height + 0.24, 0.5);
        box(extras, L.trim, width + 0.75, 0.03, 1, at, height + 0.175, 0.5);
        const [, glow] = lit(night);
        box(extras, night ? "#fff1e6" : "#e6e9f3", 0.1, 0.3, 0.1, gap.right + 0.14, 1.72, 0.1, glow);
        rod(extras, L.wall, 0.16, 0.11, 0.36, gap.left - 0.22, 0.05, 0.36);
        for (let i = 0; i < 5; i++) ball(extras, LEAVES[i % 3], 0.15, gap.left - 0.22 + Math.cos(i * 1.3) * 0.1, 0.35 + (i % 3) * 0.13, 0.36 + Math.sin(i * 1.3) * 0.08);
      }
      settle(extras);
    },

    /** Slats of wood on slim posts over the patio, in front of the living room. It swings away with the front. */
    pergola(g: Group, L: HouseLook, x: number) {
      const wide = W - 0.1, deep = 2, z = D / 2 + 0.15 + deep / 2, y = H - 0.06;
      for (const s of [-1, 1]) {
        box(g, L.wall, 0.5, 0.24, deep, x + (s * (wide - 0.5)) / 2, y, z);
        rod(g, L.trim, 0.05, 0.05, H + 0.1, x + s * (wide / 2 - 0.16), H / 2 - 0.12, z + deep / 2 - 0.2);
      }
      for (const s of [-1, 1]) box(g, L.wall, wide, 0.24, 0.34, x, y, z + s * (deep / 2 - 0.17));
      for (let i = 0; i < 10; i++) box(g, L.modern!.wood, 0.1, 0.16, deep - 0.6, x - 1.5 + (i * 3) / 9, y, z);
    },

    /** The flat roof: a slab that reaches far out, with panels for the sun. */
    roof(g: Object3D, L: HouseLook, wide: number) {
      const w = wide + 1.1;
      box(g, L.wall, w, 0.28, D + 1.7, 0, 0.15, 0.4);
      box(g, L.modern!.wood, w - 0.3, 0.04, D + 1.4, 0, -0.005, 0.4);
      box(g, L.trim, w + 0.02, 0.05, D + 1.72, 0, 0.31, 0.4);
      for (let i = 0; i < Math.floor(wide / 1.5); i++) {
        const x = -wide / 2 + 0.9 + i * 0.98;
        const sheet = box(g, "#1e3a5f", 0.9, 0.05, 1.2, x, 0.62, 0.1);
        sheet.rotation.x = 0.45;
        for (const k of [-0.22, 0.22]) box(sheet, "#4f7fb5", 0.02, 0.06, 1.2, k, 0, 0);
        box(g, L.trim, 0.06, 0.4, 0.06, x, 0.5, -0.3);
      }
      box(g, "#c9cdd6", 0.5, 0.55, 0.5, wide / 2 - 0.5, 0.6, -0.5);
      box(g, L.trim, 0.56, 0.06, 0.56, wide / 2 - 0.5, 0.89, -0.5);
    },

    /** Round the house: stepping stones, hedges, a palm, and the patio once there is a living room. */
    garden(g: Group, L: HouseLook, shape: ReturnType<typeof houseShape>, lift: number) {
      const { right: R, hall } = shape;
      const ground = -lift;
      for (let i = 0; i < 4; i++) {
        box(g, "#8d8a87", 1.94, 0.06, 0.84, FRONT_DOOR_X, ground + 0.03, D / 2 + 1.75 + i * 0.98, { shadow: false });
        box(g, "#f3eee6", 1.86, 0.08, 0.76, FRONT_DOOR_X, ground + 0.035, D / 2 + 1.75 + i * 0.98, { shadow: false });
      }
      const hedge = (x: number, z: number, w: number, d: number, h: number) => {
        box(g, "#3f8f55", w, h, d, x, ground + h / 2, z);
        for (let i = 0; i < Math.round((w + d) * 3); i++) ball(g, LEAVES[i % 3], 0.13, x - w / 2 + ((i * 0.43) % w), ground + h - 0.02 + (i % 2) * 0.05, z - d / 2 + ((i * 0.31) % d));
      };
      hedge(-W + 0.95, D / 2 + 0.42, 1.7, 0.34, 0.42);
      if (hall) hedge(hall / 2 + 0.1, D / 2 + 0.42, hall - 0.5, 0.34, 0.42);
      if (shape.floors[2]) hedge((hall + W + R) / 2, D / 2 + 0.42, R - hall - W - 0.3, 0.34, 0.42);
      hedge(R + 0.75, -0.2, 0.45, D, 0.75);
      palm(g, R + 1.5, 1.3, 3.6 + shape.floors[1] * 0.5, ground);
      if (!hall) return;
      /* The patio: pale stone, two chairs by a low table, and a bowl of fire-coloured flowers. */
      const x = hall + W / 2;
      box(g, "#e8e2d8", W - 0.05, 0.12, 2.2, x, ground + 0.06, D / 2 + 1.2);
      for (let i = 1; i < 4; i++) box(g, "#cfc7ba", 0.02, 0.13, 2.2, x - W / 2 + (i * W) / 4, ground + 0.062, D / 2 + 1.2, { shadow: false });
      const y = ground + 0.12;
      for (const s of [-1, 1]) {
        const chair = new M.Group();
        chair.position.set(x + s * 0.95, y, D / 2 + 1);
        chair.rotation.y = -s * 0.45;
        g.add(chair);
        box(chair, L.modern!.wood, 0.7, 0.07, 0.66, 0, 0.26, 0);
        box(chair, "#ffffff", 0.62, 0.12, 0.58, 0, 0.35, 0.02);
        box(chair, "#ffffff", 0.62, 0.5, 0.12, 0, 0.6, -0.28).rotation.x = -0.2;
        for (const a of [-0.36, 0.36]) box(chair, L.modern!.wood, 0.06, 0.45, 0.66, a, 0.3, 0);
      }
      box(g, L.trim, 0.72, 0.06, 0.5, x, y + 0.3, D / 2 + 1.35);
      box(g, L.trim, 0.5, 0.28, 0.3, x, y + 0.14, D / 2 + 1.35);
      rod(g, "#ffffff", 0.12, 0.08, 0.1, x, y + 0.38, D / 2 + 1.35);
      for (let i = 0; i < 5; i++) ball(g, OUTDOORS.flowers[i % 3], 0.06, x - 0.1 + i * 0.05, y + 0.47 + (i % 2) * 0.05, D / 2 + 1.35);
      for (const s of [-1, 1]) {
        rod(g, L.trim, 0.2, 0.14, 0.4, x + s * (W / 2 - 0.45), y + 0.2, D / 2 + 0.5);
        for (let i = 0; i < 6; i++) ball(g, LEAVES[i % 3], 0.17, x + s * (W / 2 - 0.45) + Math.cos(i) * 0.13, y + 0.5 + (i % 3) * 0.14, D / 2 + 0.5 + Math.sin(i) * 0.1);
      }
    },
  };
}

/** What Koda walks round on the patio, in the garden's own measure. */
export function patioSolids(shape: ReturnType<typeof houseShape>) {
  if (!shape.hall) return [];
  const x = shape.hall + W / 2;
  return [{ x, z: D / 2 + 1.1, w: 2.9, d: 1.1 }, ...[-1, 1].map((s) => ({ x: x + s * (W / 2 - 0.21), z: D / 2 + 1.95, r: 0.09 }))];
}
