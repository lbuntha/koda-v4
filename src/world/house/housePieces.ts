import type { Mesh } from "three";
import type { Vec3 } from "../../skills/kit/world3d/physics";
import type { Solid } from "../../skills/kit/world3d/avatar/solids";
import type { BuiltPiece, PieceDef } from "../../skills/kit/world3d/house/furniture";
import type { RoomKit } from "../../skills/kit/world3d/house/roomKit";
import { HOME_PIECE_BY_ID } from "../home/homeFurniture";

/**
 * Furniture the bedroom does not have: a sofa, a study desk, and the rest room.
 * Drawn like every other piece (own frame, front = +z, starter colours), so a
 * style can recolour them later. `seat` is where Koda sits, facing `facing`.
 */
export type HousePiece = PieceDef<RoomKit, BuiltPiece> & { facing?: number };

const label = (id: string) => `world.house.piece.${id}`;
type Extra = { glow?: string; shadow?: boolean; rough?: number };

/** Short names for the shapes these pieces are made of. */
function drawer(kit: RoomKit) {
  const { three: T, add } = kit;
  const g = new T.Group();
  return {
    g,
    box: (c: string, w: number, h: number, d: number, x: number, y: number, z: number, o?: Extra): Mesh => add(g, new T.BoxGeometry(w, h, d), c, x, y, z, o),
    rod: (c: string, top: number, foot: number, h: number, x: number, y: number, z: number, o?: Extra): Mesh => add(g, new T.CylinderGeometry(top, foot, h, 20), c, x, y, z, o),
    ball: (c: string, r: number, x: number, y: number, z: number, o?: Extra): Mesh => add(g, new T.SphereGeometry(r, 16, 11), c, x, y, z, o),
  };
}

const NEW_PIECES: readonly HousePiece[] = [
  {
    id: "sofa", size: "big", label: label("sofa"), solids: [{ x: 0, z: -0.05, w: 1.9, d: 0.8 }], stand: { x: 0, z: 0.85 }, seat: { x: 0.3, y: 0.5, z: 0.12 }, facing: 0,
    build(kit) {
      const { g, box, rod } = drawer(kit);
      box("#a28bf6", 1.7, 0.26, 0.74, 0, 0.3, 0);
      for (const x of [-0.42, 0.42]) box("#b9a7fa", 0.8, 0.14, 0.66, x, 0.46, 0.05);
      box("#8b6cf0", 1.7, 0.62, 0.2, 0, 0.66, -0.32);
      for (const x of [-0.9, 0.9]) {
        box("#8b6cf0", 0.2, 0.52, 0.78, x, 0.42, 0);
        rod("#8b6cf0", 0.1, 0.1, 0.78, x, 0.68, 0).rotation.x = Math.PI / 2;
      }
      for (const x of [-0.75, 0.75]) for (const z of [-0.28, 0.28]) rod("#c08a55", 0.04, 0.03, 0.18, x, 0.09, z);
      const pillow = box("#f472b6", 0.36, 0.34, 0.12, -0.6, 0.7, -0.14);
      pillow.rotation.set(-0.25, 0.2, 0.12);
      return { root: g };
    },
  },
  {
    id: "study", size: "big", label: label("study"), solids: [{ x: 0, z: 0, w: 2.1, d: 0.85 }], stand: { x: -0.35, z: 1.35 }, seat: { x: -0.62, y: 0.56, z: 0.82 }, facing: 0.55,
    build(kit) {
      const { g, box, rod } = drawer(kit);
      const T = kit.three;
      box("#7dd3fc", 2.1, 0.08, 0.85, 0, 0.98, 0);
      box("#8b6cf0", 0.55, 0.9, 0.75, 0.72, 0.48, 0);
      for (const y of [0.25, 0.52, 0.79]) {
        box("#a28bf6", 0.47, 0.22, 0.03, 0.72, y, 0.39);
        box("#f472b6", 0.14, 0.04, 0.05, 0.72, y, 0.42);
      }
      for (const z of [-0.33, 0.33]) box("#38bdf8", 0.07, 0.95, 0.07, -0.95, 0.48, z);
      /* A computer, an open book, pencils and a study lamp. */
      box("#334155", 0.72, 0.46, 0.05, 0.1, 1.42, -0.22);
      box("#dff3ff", 0.64, 0.38, 0.02, 0.1, 1.42, -0.19, { glow: "#7cc4ee", shadow: false });
      box("#334155", 0.08, 0.16, 0.08, 0.1, 1.1, -0.22);
      box("#334155", 0.34, 0.03, 0.2, 0.1, 1.03, -0.2);
      box("#ffffff", 0.5, 0.03, 0.32, -0.45, 1.04, 0.14).rotation.y = 0.12;
      box("#6366f1", 0.02, 0.035, 0.32, -0.45, 1.04, 0.14).rotation.y = 0.12;
      rod("#f472b6", 0.07, 0.06, 0.16, 0.72, 1.1, 0.1);
      ["#2563eb", "#10b981", "#ef4444"].forEach((c, i) => (rod(c, 0.013, 0.013, 0.26, 0.7 + i * 0.025, 1.24, 0.1).rotation.z = (1 - i) * 0.2));
      rod("#4c1d95", 0.11, 0.12, 0.03, -0.82, 1.03, -0.22);
      rod("#4c1d95", 0.016, 0.016, 0.5, -0.74, 1.26, -0.2).rotation.z = -0.35;
      kit.add(g, new T.ConeGeometry(0.15, 0.18, 20), "#c4b5fd", -0.6, 1.48, -0.16, { glow: "#a78bfa" }).rotation.z = -0.4;
      /* The chair, its back to the side: Koda's face stays toward the child. */
      const chair = new T.Group();
      chair.position.set(-0.62, 0, 0.8);
      chair.rotation.y = 0.55;
      g.add(chair);
      const c = (color: string, w: number, h: number, d: number, x: number, y: number, z: number) => kit.add(chair, new T.BoxGeometry(w, h, d), color, x, y, z);
      c("#f472b6", 0.54, 0.08, 0.5, 0, 0.5, 0);
      c("#f472b6", 0.54, 0.12, 0.06, 0, 0.92, -0.25);
      for (const x of [-0.23, 0.23]) for (const z of [-0.23, 0.21]) c("#db2777", 0.05, z < 0 ? 0.95 : 0.48, 0.05, x, z < 0 ? 0.48 : 0.24, z);
      return { root: g };
    },
  },
  {
    id: "toilet", size: "small", label: label("toilet"), solids: [{ x: 0, z: 0, w: 0.6, d: 0.95 }], stand: { x: 0, z: 0.95 },
    build(kit) {
      const { g, box, rod } = drawer(kit);
      box("#ffffff", 0.56, 0.55, 0.24, 0, 0.78, -0.22);
      box("#8b6cf0", 0.6, 0.07, 0.28, 0, 1.08, -0.22);
      box("#94a3b8", 0.14, 0.05, 0.05, -0.12, 0.95, -0.09);
      rod("#ffffff", 0.2, 0.24, 0.42, 0, 0.21, 0.1);
      rod("#ffffff", 0.3, 0.2, 0.24, 0, 0.46, 0.16).scale.z = 1.2;
      rod("#8b5cf6", 0.31, 0.31, 0.06, 0, 0.61, 0.16).scale.z = 1.2;
      return { root: g };
    },
  },
  {
    id: "sink", size: "wall", label: label("sink"), solids: [{ x: 0, z: 0, w: 0.76, d: 0.5 }], stand: { x: 0, z: 0.85 },
    build(kit) {
      const { g, box, rod } = drawer(kit);
      const T = kit.three;
      box("#8b6cf0", 0.74, 0.7, 0.44, 0, 0.38, 0);
      for (const x of [-0.18, 0.18]) box("#a28bf6", 0.33, 0.56, 0.03, x, 0.38, 0.23);
      rod("#ffffff", 0.36, 0.26, 0.16, 0, 0.82, 0.02).scale.z = 0.72;
      rod("#a9def7", 0.27, 0.27, 0.02, 0, 0.895, 0.02).scale.z = 0.7;
      rod("#94a3b8", 0.025, 0.025, 0.22, 0, 0.98, -0.17);
      box("#94a3b8", 0.05, 0.04, 0.18, 0, 1.08, -0.1);
      kit.add(g, new T.CircleGeometry(0.3, 30), "#d6efff", 0, 1.62, -0.2, { shadow: false });
      kit.add(g, new T.TorusGeometry(0.31, 0.04, 10, 36), "#f472b6", 0, 1.62, -0.2);
      return { root: g };
    },
  },
  {
    id: "tub", size: "big", label: label("tub"), solids: [{ x: 0, z: 0, w: 1.96, d: 0.92 }], stand: { x: -0.2, z: 1.15 }, seat: { x: 0.34, y: 0.42, z: 0 }, facing: -1.25,
    build(kit) {
      const { g, box, ball } = drawer(kit);
      const T = kit.three;
      kit.add(g, new T.CapsuleGeometry(0.46, 1.02, 8, 24), "#ffffff", 0, 0.47, 0).rotation.z = Math.PI / 2;
      kit.add(g, new T.CapsuleGeometry(0.39, 0.98, 6, 22), "#8fdcf3", 0, 0.58, 0).rotation.z = Math.PI / 2;
      for (const x of [-0.5, 0.5]) box("#db2777", 0.12, 0.14, 0.7, x, 0.06, 0);
      for (const [x, y, z, r] of [[-0.45, 0.97, 0.05, 0.15], [-0.22, 0.99, -0.1, 0.12], [-0.3, 0.96, 0.22, 0.11], [-0.62, 0.94, -0.1, 0.12], [0, 0.96, 0.24, 0.1], [0.62, 0.94, 0.16, 0.11]]) ball("#ffffff", r, x, y, z);
      /* A rubber duck in coral. */
      ball("#fb7a5c", 0.09, -0.12, 1.06, 0.24);
      ball("#fb7a5c", 0.062, -0.18, 1.17, 0.24);
      box("#94a3b8", 0.05, 0.36, 0.05, 0.95, 1, 0);
      box("#94a3b8", 0.2, 0.05, 0.05, 0.86, 1.16, 0);
      return { root: g };
    },
  },
];

const NEW_BY_ID = new Map(NEW_PIECES.map((p) => [p.id, p]));

/**
 * The piece standing in for a shape: the one the child has in that style when
 * they own it, else the starter one. `have` lists owned piece ids ("bed:khmer").
 */
export function housePiece(shape: string, style: string | null, have: ReadonlySet<string>): HousePiece {
  const own = style && have.has(`${shape}:${style}`) ? HOME_PIECE_BY_ID.get(`${shape}:${style}`) : undefined;
  const piece = own ?? NEW_BY_ID.get(shape) ?? HOME_PIECE_BY_ID.get(shape);
  if (!piece) throw new Error(`No house piece ${shape}`);
  return piece as HousePiece;
}

/** A point of a piece, in its room. */
export function pointIn(p: Vec3, at: { x: number; z: number }, yaw: number): Vec3 {
  const c = Math.cos(yaw), s = Math.sin(yaw);
  return { x: at.x + p.x * c + p.z * s, y: p.y, z: at.z - p.x * s + p.z * c };
}

export function solidIn(s: Solid, at: { x: number; z: number }, yaw: number): Solid {
  const p = pointIn({ x: s.x, y: 0, z: s.z }, at, yaw);
  return "r" in s ? { x: p.x, z: p.z, r: s.r } : { x: p.x, z: p.z, w: s.w, d: s.d, yaw: (s.yaw ?? 0) + yaw };
}
