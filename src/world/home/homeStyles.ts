import type { Object3D } from "three";
import type { PieceStyle } from "../../skills/kit/world3d/house/style";
import type { RoomKit } from "./homeFurniture";

/**
 * Furniture sets for Koda's Home: each piece of the starter room in another
 * look. A style is data (colour swaps, keyed by the colour the starter piece
 * is drawn in) plus, sometimes, a trim (a few extra shapes). No yellow.
 */
export type HomeStyle = PieceStyle<RoomKit> & { shape: string };

export const FURNITURE_SETS = ["khmer", "space"] as const;
export type FurnitureSet = (typeof FURNITURE_SETS)[number];

/* Khmer house: wood, rattan, a red-and-white krama, indigo, lotus. */
const WOOD = "#8b5a2b";
const DARK_WOOD = "#5c3a1e";
const RATTAN = "#c9a27e";
const KRAMA = "#b91c1c";
const WHITE = "#f8fafc";
const INDIGO = "#3730a3";
/* Space: navy, silver, cyan glow, violet, a rose rocket. */
const NAVY = "#1e1b4b";
const DEEP = "#312e81";
const SILVER = "#cbd5e1";
const STEEL = "#94a3b8";
const CYAN = "#22d3ee";
const VIOLET = "#7c3aed";
const ROCKET = "#e11d48";

const at = (kit: RoomKit, built: { root: Object3D }) => ({ k: kit, g: built.root as Parameters<RoomKit["add"]>[0], T: kit.three });

/** A round window: a dark ring round a glowing glass. */
function porthole(kit: RoomKit, parent: Parameters<RoomKit["add"]>[0], x: number, y: number, z: number, r: number) {
  const ring = kit.add(parent, new kit.three.TorusGeometry(r, r * 0.22, 10, 28), NAVY, x, y, z);
  const glass = kit.add(parent, new kit.three.CylinderGeometry(r, r, 0.02, 28), CYAN, x, y, z - 0.01, { glow: CYAN, rough: 0.2 });
  glass.rotation.x = Math.PI / 2;
  return ring;
}

export const HOME_STYLES: readonly HomeStyle[] = [
  {
    shape: "wardrobe", id: "khmer", set: "khmer",
    colours: { "#8b6cf0": WOOD, "#6d4fd8": DARK_WOOD, "#a28bf6": "#a86b3c", "#f9a8c9": RATTAN, "#38bdf8": KRAMA, "#0284c7": "#7f1d1d" },
    trim(kit, built) {
      const { k, g, T } = at(kit, built);
      /* A carved peak over the doors, like a Khmer house gable. */
      const peak = k.add(g, new T.ConeGeometry(0.42, 0.3, 3), DARK_WOOD, 0, 2.0, 0.2);
      peak.scale.z = 0.25;
      peak.rotation.y = Math.PI;
    },
  },
  {
    shape: "wardrobe", id: "space", set: "space",
    colours: { "#8b6cf0": SILVER, "#6d4fd8": STEEL, "#a28bf6": "#e2e8f0", "#f9a8c9": CYAN, "#38bdf8": VIOLET, "#0284c7": "#4c1d95" },
    trim(kit, built) {
      const { k, g, T } = at(kit, built);
      porthole(k, g, 0.235, 1.35, 0.35, 0.12);
      k.add(g, new T.CylinderGeometry(0.015, 0.015, 0.34, 8), STEEL, -0.3, 2.0, 0);
      k.add(g, new T.SphereGeometry(0.05, 12, 8), "#f472b6", -0.3, 2.18, 0, { glow: "#f472b6" });
    },
  },
  {
    shape: "mirror", id: "khmer", set: "khmer",
    colours: { "#f472b6": WOOD, "#7dd3fc": KRAMA, "#c4b5fd": RATTAN },
    trim(kit, built) {
      const { k, g, T } = at(kit, built);
      k.add(g, new T.ConeGeometry(0.14, 0.28, 4), DARK_WOOD, 0, 1.99, 0.06);
    },
  },
  {
    shape: "mirror", id: "space", set: "space",
    colours: { "#f472b6": STEEL, "#7dd3fc": CYAN, "#c4b5fd": VIOLET },
    trim(kit, built) {
      const { k, g, T } = at(kit, built);
      for (const [x, y] of [[-0.48, 1.75], [0.46, 1.05], [0.4, 1.9]] as const) k.add(g, new T.SphereGeometry(0.035, 10, 8), "#f0abfc", x, y, 0.06, { glow: "#f0abfc", shadow: false });
    },
  },
  {
    shape: "shelf", id: "khmer", set: "khmer",
    colours: { "#b98252": WOOD, "#6366f1": KRAMA, "#0ea5e9": INDIGO, "#ec4899": WHITE, "#10b981": "#4d7c0f", "#e07a5f": "#7c2d12" },
  },
  {
    shape: "shelf", id: "space", set: "space",
    colours: { "#b98252": STEEL, "#6366f1": VIOLET, "#0ea5e9": CYAN, "#ec4899": "#f472b6", "#10b981": DEEP, "#e07a5f": SILVER, "#4f9a3f": "#a78bfa" },
    trim(kit, built) {
      const { k, g, T } = at(kit, built);
      /* A little ringed planet between the star and the plant. */
      k.add(g, new T.SphereGeometry(0.075, 16, 10), "#f472b6", 0.02, 1.68, 0.1);
      const ring = k.add(g, new T.TorusGeometry(0.12, 0.012, 8, 32), CYAN, 0.02, 1.68, 0.1, { glow: CYAN });
      ring.rotation.x = 1.2;
    },
  },
  {
    shape: "desk", id: "khmer", set: "khmer",
    colours: { "#7dd3fc": WOOD, "#38bdf8": DARK_WOOD, "#6366f1": KRAMA, "#4c1d95": DARK_WOOD, "#c4b5fd": "#dc2626", "#8b5cf6": "#f87171", "#f472b6": RATTAN, "#db2777": WOOD },
  },
  {
    shape: "desk", id: "space", set: "space",
    colours: { "#7dd3fc": "#e2e8f0", "#38bdf8": STEEL, "#6366f1": VIOLET, "#4c1d95": NAVY, "#c4b5fd": CYAN, "#8b5cf6": "#06b6d4", "#f472b6": VIOLET, "#db2777": DEEP },
  },
  {
    shape: "bed", id: "khmer", set: "khmer",
    colours: { "#c08a55": WOOD, "#a16f43": DARK_WOOD, "#8b5cf6": KRAMA, "#c4b5fd": WHITE, "#f9a8d4": INDIGO },
    trim(kit, built) {
      const { k, g, T } = at(kit, built);
      /* White stripes over the folded duvet: a krama. And a carved peak on the headboard. */
      for (let i = 0; i < 6; i++) k.add(g, new T.BoxGeometry(0.06, 0.012, 0.6), WHITE, -0.4 + i * 0.16, 0.594, 0.82, { shadow: false });
      const peak = k.add(g, new T.ConeGeometry(0.24, 0.34, 4), WOOD, 0, 1.07, -1.21);
      peak.rotation.y = Math.PI / 4;
      peak.scale.z = 0.3;
    },
  },
  {
    shape: "bed", id: "space", set: "space",
    colours: { "#c08a55": SILVER, "#a16f43": STEEL, "#8b5cf6": DEEP, "#c4b5fd": CYAN, "#f9a8d4": "#f472b6" },
    trim(kit, built) {
      const { k, g, T } = at(kit, built);
      /* A rocket: a nose over the headboard, a round window in it, fins at the foot. */
      k.add(g, new T.ConeGeometry(0.4, 0.5, 24), ROCKET, 0, 1.15, -1.21);
      porthole(k, g, 0, 0.62, -1.14, 0.13);
      for (const x of [-0.56, 0.56]) k.add(g, new T.BoxGeometry(0.05, 0.36, 0.32), ROCKET, x, 0.3, 1.08);
    },
  },
  {
    shape: "plant", id: "khmer", set: "khmer",
    colours: { "#e07a5f": "#7c2d12", "#5aa64a": "#4d7c0f" },
    trim(kit, built) {
      const { k, g, T } = at(kit, built);
      /* A pink lotus over the leaves. */
      k.add(g, new T.SphereGeometry(0.13, 16, 10), "#f472b6", 0, 0.93, 0.02).scale.set(1, 0.6, 1);
      k.add(g, new T.SphereGeometry(0.07, 12, 8), "#fbcfe8", 0, 0.98, 0.02);
    },
  },
  {
    shape: "plant", id: "space", set: "space",
    colours: { "#e07a5f": SILVER, "#5aa64a": VIOLET },
    trim(kit, built) {
      const { k, g, T } = at(kit, built);
      const ring = k.add(g, new T.TorusGeometry(0.3, 0.015, 8, 36), CYAN, 0, 0.62, 0, { glow: CYAN });
      ring.rotation.x = 1.3;
    },
  },
  {
    shape: "chest", id: "khmer", set: "khmer",
    colours: { "#7c3aed": WOOD, "#8b5cf6": "#a86b3c", "#f472b6": KRAMA, "#4c1d95": DARK_WOOD, "#f9a8d4": WHITE },
  },
  {
    shape: "chest", id: "space", set: "space",
    colours: { "#7c3aed": STEEL, "#8b5cf6": SILVER, "#f472b6": CYAN, "#4c1d95": NAVY, "#f9a8d4": "#f472b6" },
  },
];
