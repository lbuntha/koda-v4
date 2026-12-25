import type { Group, Mesh, MeshStandardMaterial, Object3D } from "three";
import type { DayPhase } from "../../skills/kit/world3d/time/clock";
import type { PieceDef, BuiltPiece } from "../../skills/kit/world3d/house/furniture";
import type { RoomKit } from "../../skills/kit/world3d/house/roomKit";
import { bake } from "../../skills/kit/world3d/bake";
import { styled } from "../../skills/kit/world3d/house/style";
import { inside, outside, type HouseLook, type HouseLookId, type PaintId } from "../house/looks";
import { createHouseKit, GLASS } from "../house/shell";

/**
 * The bedroom round the furniture: floor, walls, window, curtains, rug and
 * what hangs on the walls. In a child's house it wears the house's own look and
 * paint, and every room built adds something fancy to it. Without a house
 * (`decor` missing) it is the plain lilac room.
 */
export interface RoomDecor {
  look: HouseLookId;
  /** The bedroom's own colour, and the colour of the house outside; none = the look's own. */
  room?: PaintId;
  out?: PaintId;
  /** How many rooms of the house stand, this one too: 1 to 6. */
  rooms: number;
}

/** Where the room ends, and where its front door is. */
export interface RoomSize {
  floor: { left: number; right: number; back: number; front: number };
  height: number;
  /** How far the room goes on past the play floor, round the camera. */
  behind: number;
  door: { z: number; width: number; height: number };
}

interface Colours {
  planks: readonly [string, string];
  back: string; panel: string; rail: string;
  left: string; leftFoot: string; right: string; rightFoot: string;
  ceiling: string; ceilingGlow: string;
  curtain: string; doormat: string;
  mat: readonly [string, string, string];
}

const LILAC: Colours = {
  planks: ["#e3b585", "#d9a877"],
  back: "#e7defd", panel: "#d3c4fb", rail: "#b7a2f3",
  left: "#dcefff", leftFoot: "#a5c8ea", right: "#dcf5ea", rightFoot: "#9fd8bf",
  ceiling: "#f3eefe", ceilingGlow: "#b9aee6",
  curtain: "#f9a8c9", doormat: "#f9a8c9",
  mat: ["#c4b5fd", "#a78bfa", "#f9a8c9"],
};

/** Toward another colour: 0 = as it is, 1 = all of the other. */
export function mix(from: string, to: string, by: number): string {
  const at = (c: string, i: number) => parseInt(c.slice(1 + i * 2, 3 + i * 2), 16);
  return `#${[0, 1, 2].map((i) => Math.round(at(from, i) + (at(to, i) - at(from, i)) * by).toString(16).padStart(2, "0")).join("")}`;
}
const WHITE = "#ffffff";
const INK = "#1e1b2e";
const light = (c: string, by = 0.5) => mix(c, WHITE, by);
const dark = (c: string, by = 0.25) => mix(c, INK, by);

const coloursOf = (L: HouseLook): Colours => ({
  planks: [light(L.floor, 0.12), L.floor],
  back: L.back, panel: light(L.back, 0.35), rail: WHITE,
  left: light(L.back, 0.18), leftFoot: WHITE, right: light(L.back, 0.18), rightFoot: WHITE,
  ceiling: light(L.back, 0.75), ceilingGlow: light(L.back, 0.3),
  curtain: L.rug, doormat: L.rug,
  mat: [light(L.rug, 0.55), L.rug, light(L.rug, 0.85)],
});

/** Furniture still in its starter look takes on the house's colours; a piece bought in a style keeps its own. */
export function matching<P extends PieceDef<RoomKit, BuiltPiece>>(piece: P, L: HouseLook): P {
  if (piece.id.includes(":")) return piece;
  const wood = dark(L.floor, 0.12);
  const trim = L.trim === WHITE ? light(L.roof, 0.7) : L.trim;
  const colours = {
    "#8b5cf6": L.rug, "#c4b5fd": light(L.rug, 0.6), "#7c3aed": L.rug, "#4c1d95": dark(L.rug, 0.45),
    "#8b6cf0": trim, "#6d4fd8": dark(trim), "#a28bf6": light(trim, 0.25),
    "#c08a55": wood, "#a16f43": dark(wood), "#b98252": wood,
    "#7dd3fc": light(trim, 0.45), "#38bdf8": trim, "#6366f1": L.rug,
    "#f472b6": light(L.rug, 0.2), "#db2777": dark(L.rug, 0.15),
  };
  return { ...styled<RoomKit, BuiltPiece>(piece, { id: "house", set: "house", colours }), id: piece.id } as P;
}

/** What hangs along the back wall: each look has its own. */
type Garland = "flags" | "lanterns" | "banners" | "flowers" | "planets";
const GARLANDS: Partial<Record<HouseLookId, Garland>> = { khmer: "lanterns", castle: "banners", cottage: "flowers", space: "planets" };
const PARTY = ["#8b5cf6", "#38bdf8", "#f472b6", "#34d399"];

/** The window's sky at each time of day. */
const SKY: Record<DayPhase, { color: string; glow: string }> = {
  morning: { color: "#e0e7ff", glow: "#c7d2fe" },
  day: { color: "#bfe6ff", glow: "#a5dcff" },
  evening: { color: "#fbcfe8", glow: "#f472b6" },
  night: { color: "#1e1b4b", glow: "#312e81" },
};

export interface RoomShell {
  /** The sky in the window. */
  setPhase(phase: DayPhase): void;
  /** The play mat, drawn on this floor spot. */
  mat(on: Group): void;
  /** A piece of furniture as it looks in this room. */
  dress<P extends PieceDef<RoomKit, BuiltPiece>>(piece: P): P;
  /** The front door, the same as from the street. */
  door: { color: string; frame: string };
}

export function buildRoomShell(kit: RoomKit, root: Group, { floor: F, height: H, behind, door }: RoomSize, decor?: RoomDecor): RoomShell {
  const { three: T, motion, motions } = kit;
  const L = decor && inside(decor.look, decor.room, decor.out);
  /** The house as it is outside. */
  const own = decor && outside(decor.look, decor.out);
  const C = L ? coloursOf(L) : LILAC;
  const house = createHouseKit(kit);
  const { box, ball, rod } = house;
  const still = { shadow: false };
  /** Still things, made one mesh at the end. */
  const fixed = new T.Group();
  root.add(fixed);
  const width = F.right - F.left, depth = F.front - F.back, all = depth + behind;
  const midZ = F.back + all / 2;

  /* Floor, walls and ceiling go on past the camera, so a phone never sees round them. */
  const plank = width / 9;
  for (let i = 0; i < 9; i++) box(fixed, C.planks[i % 2], plank - 0.015, 0.08, all, F.left + plank * (i + 0.5), -0.04, midZ, still);
  box(fixed, C.back, width, H, 0.12, 0, H / 2, F.back - 0.06, still);
  box(fixed, C.panel, width, 0.9, 0.04, 0, 0.45, F.back + 0.02, still);
  box(fixed, C.rail, width, 0.06, 0.06, 0, 0.92, F.back + 0.04, still);
  box(fixed, C.left, 0.12, H, all, F.left - 0.06, H / 2, midZ, still);
  box(fixed, C.leftFoot, 0.05, 0.12, depth, F.left + 0.02, 0.06, F.back + depth / 2, still);
  box(root, C.ceiling, width + 0.24, 0.12, all, 0, H + 0.06, midZ, { shadow: false, glow: C.ceilingGlow });
  /* The right wall leaves room for the front door, with a garden outside it. */
  const gap = { from: door.z - door.width / 2 - 0.1, to: door.z + door.width / 2 + 0.1, top: door.height + 0.1 };
  const wall = (z0: number, z1: number, y0: number) => box(fixed, C.right, 0.12, H - y0, z1 - z0, F.right + 0.06, (y0 + H) / 2, (z0 + z1) / 2, still);
  wall(F.back, gap.from, 0);
  wall(gap.to, F.front + behind, 0);
  wall(gap.from, gap.to, gap.top);
  for (const [z0, z1] of [[F.back, gap.from], [gap.to, F.front]]) box(fixed, C.rightFoot, 0.05, 0.12, z1 - z0, F.right - 0.02, 0.06, (z0 + z1) / 2, still);
  const garden = kit.group(F.right + 1.2, 0, door.z, root);
  box(garden, "#bfe6ff", 0.05, 3, 3, 1, 1.5, 0, { glow: "#a5dcff", shadow: false });
  box(garden, "#8cc765", 2.2, 0.04, 3, 0, 0, 0, still);
  for (const [z, r] of [[-0.7, 0.35], [0.8, 0.42]]) ball(garden, "#5aa646", r, 0.5, r * 0.9, z);
  box(fixed, C.doormat, 0.7, 0.02, 1, F.right - 0.4, 0.012, door.z, still);

  /* The window on the left wall: the house's own shape. */
  const window = new T.Group();
  window.position.set(F.left + 0.02, -0.05, 0.9);
  window.rotation.y = Math.PI / 2;
  root.add(window);
  house.windows[L?.window ?? "square"](window, L && own ? { ...L, wall: own.wall } : { trim: WHITE } as HouseLook, false);
  /* The glass has its own colour, so the sky changes and nothing else with it. */
  const sky = new T.MeshStandardMaterial({ color: SKY.day.color, emissive: SKY.day.glow, emissiveIntensity: 0.9, roughness: 0.78 });
  const glassHex = new T.Color(GLASS).getHex();
  window.traverse((o: Object3D) => {
    const pane = o as Mesh;
    if (pane.isMesh && (pane.material as MeshStandardMaterial).color.getHex() === glassHex) pane.material = sky;
  });
  /** Wide windows and shutters need their curtains further out. */
  const beside = L?.window === "glass" || L?.window === "shutters" ? 1.02 : 0.78;
  for (const s of [-1, 1]) {
    const curtain = box(window, C.curtain, 0.28, 1.3, 0.05, s * beside, 1.6, 0.09);
    if (motion) motions.add(curtain, { motion: "sway", amount: 0.025, speed: 0.6, axis: "z" }, { phase: s });
  }

  /* Two pictures, and what this look hangs along the wall. */
  for (const [x, c] of [[-1.9, "#7dd3fc"], [2.25, "#86efac"]] as const) {
    box(fixed, L && L.trim !== WHITE ? L.trim : WHITE, 0.5, 0.4, 0.04, x, 1.95, F.back + 0.03, still);
    box(fixed, c, 0.4, 0.3, 0.02, x, 1.95, F.back + 0.055, still);
  }
  garland(kit, root, F.back + 0.08, (decor && GARLANDS[decor.look]) ?? "flags", L ? [L.rug, light(L.rug, 0.6), L.roof === WHITE ? L.trim : L.roof, WHITE] : PARTY);

  if (L && own) fancy(decor!.rooms, L, own);
  const walls = house.settle(fixed);
  if (walls) walls.castShadow = false;

  /** One more fine thing with every room built, so the bedroom grows with the house. */
  function fancy(rooms: number, look: HouseLook, outside: HouseLook) {
    const back = F.back + 0.05;
    const metal = look.trim === WHITE ? dark(look.back, 0.2) : look.trim;
    /* A lower wall made like the outside of the house: boards, bricks or stone. */
    const skin = new T.Mesh(new T.BoxGeometry(width, 0.88, 0.03));
    skin.position.set(0, 0.45, back);
    skin.receiveShadow = true;
    root.add(house.dress(skin, look.skin, light(outside.wall, 0.25), width, 0.88));
    if (rooms >= 2) {
      /* A lamp in the middle of the room. */
      rod(fixed, metal, 0.015, 0.015, H - 2.95, 0, (H + 2.95) / 2, 0.2, still);
      kit.add(fixed, new T.ConeGeometry(0.34, 0.24, 24), look.rug, 0, 2.86, 0.2, still);
      ball(root, "#fff1e6", 0.12, 0, 2.73, 0.2, { glow: "#ffd2ae", shadow: false });
    }
    if (rooms >= 3) {
      /* A lamp on the wall by each picture. */
      for (const x of [-1.35, 1.7]) {
        box(fixed, metal, 0.07, 0.2, 0.05, x, 2.06, back, still);
        kit.add(root, new T.CylinderGeometry(0.07, 0.12, 0.18, 16), "#fff1e6", x, 2.2, back + 0.09, { glow: "#ffd2ae", shadow: false });
      }
    }
    if (rooms >= 4) {
      /* A big rug with a border under the play mat, and pillars in the corners. */
      box(fixed, look.rug, 3.5, 0.012, 2.9, 0, 0.004, 1.95, still);
      box(fixed, light(look.rug, 0.75), 3.26, 0.012, 2.66, 0, 0.006, 1.95, still);
      for (const x of [F.left + 0.1, F.right - 0.1]) box(fixed, WHITE, 0.2, H, 0.12, x, H / 2, back, still);
      box(fixed, WHITE, width, 0.12, 0.14, 0, 3.05, back, still);
    }
    if (rooms >= 5) {
      /* The lamp becomes a chandelier. */
      kit.add(fixed, new T.TorusGeometry(0.52, 0.025, 8, 36), metal, 0, 2.8, 0.2, still).rotation.x = Math.PI / 2;
      for (let i = 0; i < 6; i++) {
        const a = (i * Math.PI) / 3;
        ball(root, "#fff1e6", 0.065, Math.cos(a) * 0.52, 2.87, 0.2 + Math.sin(a) * 0.52, { glow: "#ffd2ae", shadow: false });
      }
    }
    if (rooms >= 6) {
      /* The whole house stands: long drapes, and small stars all over the wall. */
      for (const s of [-1, 1]) for (let i = 0; i < 3; i++) rod(fixed, i % 2 ? light(look.rug, 0.2) : look.rug, 0.07, 0.1, 3, s * (width / 2 - 0.28 - i * 0.13), 1.5, back + 0.08, still);
      for (let i = 0; i < 14; i++) {
        const star = ball(root, WHITE, 0.03, -2 + ((i * 1.31) % 4), 2.42 + ((i * 0.37) % 0.5), back, { glow: "#ffffff", shadow: false });
        if (motion) motions.add(star, { motion: "twinkle", amount: 0.7, speed: 0.8 }, { phase: i });
      }
    }
  }

  return {
    door: own ? { color: own.rug, frame: own.trim } : { color: "#c08a55", frame: WHITE },
    dress: (piece) => (L ? matching(piece, L) : piece),
    setPhase(phase) {
      sky.color.set(SKY[phase].color);
      sky.emissive.set(SKY[phase].glow);
    },
    mat(on) {
      kit.add(on, new T.CylinderGeometry(1.05, 1.05, 0.02, 48), C.mat[0], 0, 0.015, -0.15, still);
      for (const [r, thick, c] of [[0.8, 0.035, C.mat[1]], [0.45, 0.03, C.mat[2]]] as const) kit.add(on, new T.TorusGeometry(r, thick, 8, 40), c, 0, 0.028, -0.15, still).rotation.x = Math.PI / 2;
    },
  };
}

/** Thirteen little things on a string across the back wall, with small lights between. */
function garland(kit: RoomKit, root: Group, z: number, kind: Garland, colours: readonly string[]) {
  const { three: T, motion, motions, add } = kit;
  const count = 13;
  for (let i = 0; i < count; i++) {
    const x = -2.4 + (4.8 * i) / (count - 1);
    const hang = Math.sin((Math.PI * i) / (count - 1));
    const y = 2.72 - 0.18 * hang;
    const c = colours[i % colours.length];
    /* Drawn round its own middle, then made one shape: thirteen draws, however fine they are. */
    const parts = new T.Group();
    if (kind === "lanterns") {
      add(parts, new T.SphereGeometry(0.1, 14, 10), c);
      add(parts, new T.CylinderGeometry(0.05, 0.05, 0.22, 10), "#5c3a1e");
    } else if (kind === "banners") {
      add(parts, new T.BoxGeometry(0.2, 0.3, 0.02), c);
      add(parts, new T.ConeGeometry(0.115, 0.12, 3), c, 0, -0.2).rotation.z = Math.PI;
    } else if (kind === "flowers") {
      add(parts, new T.SphereGeometry(0.05, 10, 8), "#ffffff", 0, 0, 0.03);
      for (let p = 0; p < 5; p++) add(parts, new T.SphereGeometry(0.055, 10, 8), c, Math.cos(p * 1.257) * 0.08, Math.sin(p * 1.257) * 0.08);
    } else if (kind === "planets") {
      add(parts, new T.SphereGeometry(0.06 + (i % 3) * 0.025, 14, 10), c);
      if (i % 3 === 1) add(parts, new T.TorusGeometry(0.14, 0.012, 6, 24), "#22d3ee").rotation.x = 1.2;
    } else add(parts, new T.ConeGeometry(0.11, 0.24, 3), c).rotation.z = Math.PI;
    const thing = bake(parts);
    thing.castShadow = false;
    thing.position.set(x, y, z);
    root.add(thing);
    if (motion) motions.add(thing, { motion: "sway", amount: 0.06, speed: 0.9 }, { phase: i * 0.7 });
    const bulb = add(root, new T.SphereGeometry(0.035, 10, 8), i % 2 ? "#f9a8c9" : "#bae6fd", x + 0.2, 2.95 - 0.12 * hang, z, { glow: i % 2 ? "#f472b6" : "#7dd3fc", shadow: false });
    if (motion) motions.add(bulb, { motion: "twinkle", amount: 0.5, speed: 1.2 }, { phase: i * 1.3 });
  }
}
