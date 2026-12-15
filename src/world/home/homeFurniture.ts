import type { BufferGeometry, Group, Mesh, Object3D } from "three";
import type { Motions } from "../../skills/kit/world3d/motion/motions";
import type { BuiltPiece, Layout, PieceDef, RoomPlan, Slot } from "../../skills/kit/world3d/house/furniture";
import { buildStar } from "../../skills/kit/world3d/props/star";
import { buildMango } from "../../skills/kit/world3d/props/mango";
import { styled, styleOf } from "../../skills/kit/world3d/house/style";
import { HOME_STYLES, type FurnitureSet } from "./homeStyles";

/**
 * Koda's Home furniture: the pieces a child can move about the room (and,
 * later, buy in the Shop), and the places in the room they can stand.
 *
 * Each piece is drawn in its own frame, front toward +z, from simple shapes
 * (light on a phone). Everything Koda uses on it (where to stand, the stool,
 * the bed, the desk top) is in that frame too, so it moves with the piece.
 */

/** What the room lends a piece to draw itself with. */
export interface RoomKit {
  three: typeof import("three");
  motion: boolean;
  motions: Motions;
  add(parent: Object3D, geometry: BufferGeometry, color: string, x?: number, y?: number, z?: number, opts?: { rough?: number; metal?: number; glow?: string; shadow?: boolean }): Mesh;
  group(x: number, y: number, z: number, parent?: Object3D): Group;
}

export type HomePiece = PieceDef<RoomKit, BuiltPiece>;

/** A piece's own root: the room moves and turns it. */
const root = (kit: RoomKit) => new kit.three.Group();

const wardrobe: HomePiece = {
  id: "wardrobe",
  size: "big",
  role: "wardrobe",
  label: "world.home.piece.wardrobe",
  solids: [{ x: 0, z: 0, w: 0.95, d: 0.62 }],
  obstacles: [{ x: 0, z: 0, r: 0.78 }],
  stand: { x: -0.51, z: 1.17 },
  build(kit) {
    const { three, add, group } = kit;
    const { BoxGeometry, SphereGeometry, CylinderGeometry } = three;
    const g = root(kit);
    /* Two doors, round knobs, a cap on top. */
    add(g, new BoxGeometry(0.95, 1.75, 0.62), "#8b6cf0", 0, 0.9, 0);
    add(g, new BoxGeometry(1.02, 0.08, 0.68), "#6d4fd8", 0, 1.81, 0);
    for (const x of [-0.235, 0.235]) {
      add(g, new BoxGeometry(0.44, 1.55, 0.03), "#a28bf6", x, 0.92, 0.32);
      add(g, new SphereGeometry(0.035, 12, 8), "#f9a8c9", x > 0 ? 0.05 : -0.05, 0.95, 0.36);
    }
    for (const x of [-0.38, 0.38]) add(g, new CylinderGeometry(0.04, 0.05, 0.08, 10), "#6d4fd8", x, 0.04, 0.25);
    const cap = group(0.1, 1.9, 0, g);
    add(cap, new SphereGeometry(0.16, 16, 10, 0, Math.PI * 2, 0, Math.PI / 2), "#38bdf8");
    add(cap, new CylinderGeometry(0.2, 0.2, 0.02, 16), "#0284c7", 0.08, 0, 0.05);
    return { root: g };
  },
};

const mirror: HomePiece = {
  id: "mirror",
  size: "wall",
  role: "characters",
  label: "world.home.piece.mirror",
  stand: { x: 0.15, z: 1.16 },
  build(kit) {
    const { three, add, group } = kit;
    const { BoxGeometry, SphereGeometry, CylinderGeometry, TorusGeometry } = three;
    const g = root(kit);
    /* An oval glass in a soft frame over a little table; it shines when the camera moves. */
    const glass = group(0, 1.35, 0.05, g);
    glass.scale.set(1, 1.35, 1);
    add(glass, new TorusGeometry(0.36, 0.05, 12, 40), "#f472b6", 0, 0, 0.02);
    add(glass, new CylinderGeometry(0.36, 0.36, 0.02, 40), "#d6efff", 0, 0, 0, { rough: 0.08, metal: 0.6, shadow: false }).rotation.x = Math.PI / 2;
    add(g, new BoxGeometry(0.7, 0.06, 0.3), "#f472b6", 0, 0.62, 0.12);
    add(g, new SphereGeometry(0.06, 12, 8), "#7dd3fc", -0.2, 0.7, 0.14);
    add(g, new CylinderGeometry(0.05, 0.06, 0.12, 12), "#c4b5fd", 0.18, 0.71, 0.14);
    return { root: g };
  },
};

const shelf: HomePiece = {
  id: "shelf",
  size: "wall",
  role: "shelf",
  label: "world.home.piece.shelf",
  stand: { x: -0.2, z: 1.16 },
  build(kit) {
    const { three, add, motion, motions } = kit;
    const { BoxGeometry, CylinderGeometry, SphereGeometry } = three;
    const g = root(kit);
    /* Two boards with the child's things (a star, a mango, books, a plant). */
    for (const y of [1.0, 1.55]) add(g, new BoxGeometry(1.1, 0.06, 0.3), "#b98252", 0, y, 0.1);
    const star = buildStar(three);
    star.scale.setScalar(0.22);
    star.position.set(-0.3, 1.78, 0.12);
    g.add(star);
    if (motion) motions.add(star, { motion: "spin", speed: 0.5, axis: "y" });
    const mango = buildMango(three, 0.11);
    mango.position.set(0.32, 1.15, 0.12);
    g.add(mango);
    const books = ["#6366f1", "#0ea5e9", "#ec4899", "#10b981"];
    books.forEach((c, i) => add(g, new BoxGeometry(0.07, 0.26 - (i % 2) * 0.04, 0.2), c, -0.4 + i * 0.08, 1.16 - (i % 2) * 0.02, 0.1));
    add(g, new CylinderGeometry(0.08, 0.06, 0.14, 12), "#e07a5f", 0.3, 1.65, 0.1);
    const leaves = add(g, new SphereGeometry(0.13, 12, 8), "#4f9a3f", 0.3, 1.8, 0.1);
    if (motion) motions.add(leaves, { motion: "breathe", amount: 0.04, speed: 0.8 });
    return { root: g };
  },
};

/** Spot names on the desk (see homeRoom's bedtime): where the cap and glasses go, and where Koda stands to reach them. */
export const DESK_TOPS = { cap: "cap", glasses: "glasses", reach: "reach" } as const;

const stool = { x: -0.55, z: 0.55, r: 0.22 };
const desk: HomePiece = {
  id: "desk",
  size: "big",
  role: "focus",
  label: "world.home.piece.desk",
  solids: [{ x: 0, z: 0, w: 1.05, d: 0.62 }, stool],
  obstacles: [{ x: 0, z: 0, r: 0.72 }, { ...stool, r: stool.r + 0.36 }],
  stand: { x: stool.x, z: stool.z + 0.65 },
  seat: { x: stool.x, y: 0.45, z: stool.z },
  tops: {
    /* The cap on the left, by the open book; the glasses near the front corner. */
    [DESK_TOPS.cap]: { x: -0.19, y: 0.69, z: -0.13, yaw: 0.3 },
    [DESK_TOPS.glasses]: { x: 0.15, y: 0.69, z: 0.17, yaw: -0.35 },
    /* Where Koda stands to put things down (clear of the stool). */
    [DESK_TOPS.reach]: { x: 0.03, y: 0, z: 0.83 },
  },
  build(kit) {
    const { three, add, group } = kit;
    const { BoxGeometry, CylinderGeometry, ConeGeometry } = three;
    const g = root(kit);
    /* Table, stool, open book and a lamp with real light. */
    add(g, new BoxGeometry(1.05, 0.06, 0.62), "#7dd3fc", 0, 0.66, 0);
    for (const [x, z] of [[-0.46, -0.24], [0.46, -0.24], [-0.46, 0.24], [0.46, 0.24]] as const) add(g, new BoxGeometry(0.05, 0.64, 0.05), "#38bdf8", x, 0.32, z);
    add(g, new BoxGeometry(0.38, 0.02, 0.26), "#ffffff", -0.12, 0.7, 0.05).rotation.y = 0.2;
    add(g, new BoxGeometry(0.02, 0.025, 0.26), "#6366f1", -0.12, 0.7, 0.05).rotation.y = 0.2;
    const lamp = group(0.36, 0.69, -0.16, g);
    add(lamp, new CylinderGeometry(0.09, 0.1, 0.03, 16), "#4c1d95");
    add(lamp, new CylinderGeometry(0.012, 0.012, 0.36, 8), "#4c1d95", 0, 0.18, 0);
    add(lamp, new ConeGeometry(0.13, 0.15, 18, 1, true), "#c4b5fd", 0, 0.38, 0.03, { glow: "#8b5cf6" });
    const bulb = new three.PointLight("#ffe7c4", 0.25, 0.9, 2);
    bulb.position.set(0, 0.32, 0.05);
    lamp.add(bulb);
    add(g, new CylinderGeometry(stool.r, stool.r, 0.06, 20), "#f472b6", stool.x, 0.42, stool.z);
    add(g, new CylinderGeometry(0.04, 0.04, 0.4, 8), "#db2777", stool.x, 0.2, stool.z);
    return { root: g, dusk: (d) => void (bulb.intensity = 0.25 + d * 1.6) };
  },
};

/*
 * The bed: long enough for all of Koda (ears too, about 2.1 tall), so a
 * sleeping Koda lies on it, face up. Headboard at the back (-z), foot toward
 * the room (+z).
 */
const bed: HomePiece = {
  id: "bed",
  size: "bed",
  role: "bed",
  label: "world.home.piece.bed",
  solids: [{ x: 0, z: 0, w: 1.05, d: 2.38 }],
  obstacles: [{ x: 0, z: -0.65, r: 0.95 }, { x: 0, z: 0.6, r: 0.95 }],
  stand: { x: 1.05, z: 1.5 },
  bed: { foot: { x: 0, y: 0.5, z: 1.05 }, facing: 0, pillow: 0.12 },
  build(kit) {
    const { three, add, group } = kit;
    const { BoxGeometry, SphereGeometry, CylinderGeometry } = three;
    const g = root(kit);
    /* Drawn along x (headboard at -x), turned so x runs to the front. */
    const b = group(0, 0, 0, g);
    b.rotation.y = -Math.PI / 2;
    add(b, new BoxGeometry(2.38, 0.3, 1.05), "#c08a55", 0, 0.2, 0);
    for (const [x, z] of [[-1.13, -0.46], [1.13, -0.46], [-1.13, 0.46], [1.13, 0.46]] as const) add(b, new BoxGeometry(0.1, 0.12, 0.1), "#a16f43", x, 0.06, z);
    add(b, new BoxGeometry(2.3, 0.16, 0.98), "#ffffff", 0, 0.42, 0);
    /* The duvet, folded at the foot while the bed is made. */
    add(b, new BoxGeometry(0.62, 0.09, 1.02), "#8b5cf6", 0.82, 0.545, 0);
    add(b, new BoxGeometry(0.1, 0.095, 1.03), "#c4b5fd", 0.5, 0.548, 0);
    /* A puffy pillow where the head goes (the head rests on it, tipped up a little). */
    add(b, new SphereGeometry(1, 20, 12), "#fdf2f8", -0.48, 0.56, 0).scale.set(0.34, 0.1, 0.4);
    /* The duvet over a sleeping Koda, from the foot up to the chest: it grows out of the fold at the foot. */
    const duvet = group(1.13, 0.5, 0, b);
    add(duvet, new SphereGeometry(1, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2), "#8b5cf6", -0.55, 0, 0).scale.set(0.72, 0.81, 0.6);
    /* A rise over the toes (they point up under the covers). */
    add(duvet, new SphereGeometry(1, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2), "#8b5cf6", -0.2, 0, 0).scale.set(0.26, 1.02, 0.56);
    /* The folded-over top edge, under Koda's chin. */
    add(duvet, new CylinderGeometry(0.07, 0.07, 1.04, 12), "#c4b5fd", -1.12, 0.3, 0, { shadow: false }).rotation.x = Math.PI / 2;
    duvet.scale.x = 0.001;
    duvet.visible = false;
    add(b, new BoxGeometry(0.1, 0.85, 1.1), "#a16f43", -1.21, 0.48, 0);
    add(b, new SphereGeometry(0.09, 12, 8), "#f9a8d4", -1.21, 0.95, 0.42);
    add(b, new SphereGeometry(0.09, 12, 8), "#c4b5fd", -1.21, 0.95, -0.42);
    return {
      root: g,
      tuck(t) {
        const ease = t * t * (3 - 2 * t);
        duvet.visible = t > 0.01;
        duvet.scale.set(Math.max(0.001, ease), 0.4 + 0.6 * ease, 1);
      },
    };
  },
};

const plant: HomePiece = {
  id: "plant",
  size: "small",
  label: "world.home.piece.plant",
  solids: [{ x: 0, z: 0, r: 0.22 }],
  obstacles: [{ x: 0, z: 0, r: 0.4 }],
  stand: { x: -0.9, z: 0.4 },
  build(kit) {
    const { three, add, motion, motions } = kit;
    const g = root(kit);
    /* A plant in a pot, so the room feels lived in. */
    add(g, new three.CylinderGeometry(0.2, 0.15, 0.34, 16), "#e07a5f", 0, 0.17, 0);
    for (const [x, y, z, r] of [[0, 0.55, 0, 0.24], [-0.12, 0.72, 0.05, 0.17], [0.13, 0.7, -0.04, 0.16]] as const) {
      const leaf = add(g, new three.SphereGeometry(r, 12, 8), "#5aa64a", x, y, z);
      if (motion) motions.add(leaf, { motion: "sway", amount: 0.04, speed: 0.7 }, { phase: x * 9 });
    }
    return { root: g };
  },
};

/** The toy box: where pieces put away wait (tap it to see them). */
const chest: HomePiece = {
  id: "chest",
  size: "small",
  role: "box",
  label: "world.home.piece.chest",
  solids: [{ x: 0, z: 0, w: 0.72, d: 0.46 }],
  obstacles: [{ x: 0, z: 0, r: 0.55 }],
  stand: { x: -0.5, z: 0.75 },
  build(kit) {
    const { three, add, group } = kit;
    const { BoxGeometry, CylinderGeometry, SphereGeometry } = three;
    const g = root(kit);
    /* A violet chest with a round lid, a pink band and a star on the front. */
    add(g, new BoxGeometry(0.72, 0.4, 0.46), "#7c3aed", 0, 0.22, 0);
    const lid = add(g, new CylinderGeometry(0.23, 0.23, 0.74, 20, 1, false, 0, Math.PI), "#8b5cf6", 0, 0.42, 0);
    lid.rotation.z = Math.PI / 2;
    add(g, new BoxGeometry(0.74, 0.07, 0.48), "#f472b6", 0, 0.38, 0);
    for (const x of [-0.3, 0.3]) add(g, new CylinderGeometry(0.04, 0.05, 0.04, 10), "#4c1d95", x, 0.02, 0.16);
    const star = group(0, 0.24, 0.235, g);
    add(star, new SphereGeometry(0.06, 12, 8), "#f9a8d4", 0, 0, 0, { glow: "#f472b6" });
    return { root: g };
  },
};

export const HOME_PIECES: readonly HomePiece[] = [wardrobe, mirror, shelf, desk, bed, plant, chest];
const SHAPE_BY_ID = new Map(HOME_PIECES.map((p) => [p.id, p]));
/** Each piece in each set's look (homeStyles): same fit and use, id `shape:set`. */
export const HOME_STYLED_PIECES: readonly HomePiece[] = HOME_STYLES.flatMap((st) => {
  const shape = SHAPE_BY_ID.get(st.shape);
  return shape ? [styled(shape, st)] : [];
});
export const HOME_PIECE_BY_ID: ReadonlyMap<string, HomePiece> = new Map([...HOME_PIECES, ...HOME_STYLED_PIECES].map((p) => [p.id, p]));

/** The room with every piece in a set's look ("starter" = the plain pieces); a piece the set has no look for stays as it is. */
export function layoutInSet(layout: Layout, set: FurnitureSet | "starter"): Layout {
  const out: Record<string, string> = {};
  for (const [slot, id] of Object.entries(layout)) {
    const shape = styleOf(id).shape;
    const look = set === "starter" ? shape : `${shape}:${set}`;
    out[slot] = HOME_PIECE_BY_ID.has(look) ? look : id;
  }
  return out;
}

/** Turned so a big piece by the left wall shows its front to the child. */
const LEFT_TURN = Math.PI / 2 - 0.35;

/**
 * The places in the room: along the walls, never the middle (the play mat,
 * where Koda plays) and never the front door's way.
 */
export const HOME_SLOTS: readonly Slot[] = [
  { id: "leftBack", at: { x: -2.15, z: 0.1 }, turns: { big: LEFT_TURN, small: 0 }, mark: { w: 1.1, d: 1.1 } },
  { id: "leftFront", at: { x: -2.1, z: 2.25 }, turns: { bed: 0, big: LEFT_TURN, small: 0 }, mark: { w: 1.15, d: 2.45 } },
  { id: "backLeft", at: { x: -0.95, z: -0.86 }, turns: { wall: 0 }, mark: { w: 1.0, d: 0.3 } },
  { id: "backRight", at: { x: 0.95, z: -0.86 }, turns: { wall: 0 }, mark: { w: 1.0, d: 0.3 } },
  /* The middle of the back wall: a bed lies along it, head to the right; or a wardrobe, a desk, something small. */
  { id: "backMiddle", at: { x: 0, z: -0.45 }, turns: { bed: -Math.PI / 2, big: 0, small: 0 }, mark: { w: 1.3, d: 0.9 } },
  { id: "rightBack", at: { x: 2.05, z: 0.35 }, turns: { big: 0, small: 0 }, mark: { w: 1.15, d: 0.75 } },
  { id: "corner", at: { x: 2.35, z: -0.65 }, turns: { small: 0 }, mark: { w: 0.6, d: 0.6 } },
  { id: "frontRight", at: { x: 2.2, z: 3.7 }, turns: { small: 0 }, mark: { w: 0.7, d: 0.7 } },
  /* Empty at first: room for more furniture a child buys. In front of the play mat, above the bar while moving furniture. */
  { id: "frontLeft", at: { x: -0.85, z: 3.0 }, turns: { small: 0 }, mark: { w: 0.65, d: 0.65 } },
  { id: "frontMiddle", at: { x: 0.95, z: 3.0 }, turns: { small: 0 }, mark: { w: 0.65, d: 0.65 } },
  { id: "rightMiddle", at: { x: 2.3, z: 1.05 }, turns: { small: 0 }, mark: { w: 0.6, d: 0.6 } },
];
export const HOME_SLOT_BY_ID: ReadonlyMap<string, Slot> = new Map(HOME_SLOTS.map((s) => [s.id, s]));

/** The room as it first is. */
export const DEFAULT_HOME_LAYOUT: Layout = {
  leftBack: "wardrobe",
  leftFront: "bed",
  backLeft: "mirror",
  backRight: "shelf",
  rightBack: "desk",
  corner: "chest",
  frontRight: "plant",
};

/** Koda's Home as a room plan: its places (the cap on pieces) and how it first looks. */
export const HOME_ROOM: RoomPlan = { id: "home", slots: HOME_SLOTS, start: DEFAULT_HOME_LAYOUT };
