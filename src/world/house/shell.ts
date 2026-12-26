import { OUTDOORS } from "../worldLook";
import type { Group, Material, Mesh, MeshStandardMaterial, Object3D, Texture } from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { bake } from "../../skills/kit/world3d/bake";
import type { RoomKit } from "../../skills/kit/world3d/house/roomKit";
import type { HouseLook, RoofShape, WallSkin, WindowShape } from "./looks";
import { modernParts } from "./modern";
import { HALL_IDS, ROOM_D as D, ROOM_H as H, ROOM_W as W, WALL_T as T, houseShape, roomAt, type HallId, type HouseRoom } from "./rooms";

/** Shapes a look is drawn with: walls, windows, roofs, and what stands beside the house. */
type Extra = { rough?: number; metal?: number; glow?: string; shadow?: boolean };

export const LIT = "#ffd9c2";
const LIT_GLOW = "#ff9f6e";
export const GLASS = "#a9def7";
const PETALS = ["#fb7185", "#ffffff", "#c084fc"];
export const LEAF = OUTDOORS.leaf;

/** The front door: where on the street side. */
export const FRONT_DOOR_X = -0.95;

/** The sign by the path ("Built with 14 lessons"), on the house's own floor plan: the house draws it, the City walks round it. Smaller and nearer by a one-room house, so a phone shows all of it. */
export const signSpot = (rooms: number) => {
  const alone = rooms === 1;
  const size = alone ? 0.78 : 1;
  return { x: FRONT_DOOR_X + (alone ? 1.6 : 2.35), z: alone ? 3.2 : 4, size, w: 1.9 * size, d: 0.35 };
};

/** A piece of the street side: a room's, or a hall's between the columns. */
export type Face = Pick<HouseRoom, "col" | "floor" | "w"> & { id: HouseRoom["id"] | HallId };
/** The street side of the hall, floor by floor. Its middle is at `hall / 2`. */
export const hallFaces = (shape: ReturnType<typeof houseShape>): Face[] => shape.halls.map((id) => ({ id, col: 0, floor: HALL_IDS.indexOf(id) as 0 | 1 | 2, w: shape.hall }));
export const faceAt = (f: Face, hall: number) => (f.id.startsWith("hall") ? { x: hall / 2, y: f.floor * H } : roomAt(f, hall));

export type HouseKit = ReturnType<typeof createHouseKit>;

export function createHouseKit(kit: RoomKit) {
  const M = kit.three;
  const box = (g: Object3D, c: string, w: number, h: number, d: number, x: number, y: number, z: number, o?: Extra) => kit.add(g, new M.BoxGeometry(w, h, d), c, x, y, z, o);
  const ball = (g: Object3D, c: string, r: number, x: number, y: number, z: number, o?: Extra) => kit.add(g, new M.SphereGeometry(r, 14, 10), c, x, y, z, o);
  const rod = (g: Object3D, c: string, top: number, foot: number, h: number, x: number, y: number, z: number, o?: Extra) => kit.add(g, new M.CylinderGeometry(top, foot, h, 14), c, x, y, z, o);

  /* Real walls and roofs: boards, bricks, stones and tiles, drawn once in white and tinted by the wall's colour. */
  const skins = new Map<string, Texture | null>();
  const painted = new Map<string, MeshStandardMaterial>();
  const skin = (name: WallSkin | "tiles"): Texture | null => {
    if (skins.has(name)) return skins.get(name)!;
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = 128;
    const x = canvas.getContext?.("2d") ?? null;
    let texture: Texture | null = null;
    if (x) {
      x.fillStyle = "#fff";
      x.fillRect(0, 0, 128, 128);
      SKINS[name](x);
      texture = new M.CanvasTexture(canvas);
      texture.wrapS = texture.wrapT = M.RepeatWrapping;
      texture.colorSpace = M.SRGBColorSpace;
      texture.anisotropy = 4;
    }
    skins.set(name, texture);
    return texture;
  };
  /** Put a skin on a wall `w` by `h`: the pattern keeps its size however big the wall is.
   * `from`: where this piece starts, so the pieces of one wall match up. */
  /** Far houses: colours only, so a whole house is one draw. */
  let plain = false;
  const dress = (mesh: Mesh, name: WallSkin | "tiles", color: string, w: number, h: number, from = { x: 0, y: 0 }) => {
    if (plain) return mesh;
    const uv = mesh.geometry.getAttribute("uv");
    for (let i = 0; i < uv.count; i++) uv.setXY(i, (uv.getX(i) * w + from.x) / 1.3, (uv.getY(i) * h + from.y) / 1.3);
    const key = `${name}|${color}`;
    if (!painted.has(key)) painted.set(key, new M.MeshStandardMaterial({ color, roughness: 0.82, map: skin(name) }));
    mesh.material = painted.get(key)!;
    return mesh;
  };

  /**
   * Many still shapes made one, so the whole house is a few dozen draws on a
   * phone. Walls of one skin, and panes of glass, become one piece each. Shapes
   * that glow, move (`userData.keep`) or are put away (not visible) stay apart.
   */
  const settle = (g: Group): Mesh | null => {
    const still: Mesh[] = [];
    const skinned = new Map<Material, Mesh[]>();
    const shared = new Set<Material>(painted.values());
    g.updateMatrixWorld(true);
    const visit = (o: Object3D) => {
      if (o.userData.keep || !o.visible) return;
      const mesh = o as Mesh;
      if (mesh.isMesh) {
        const m = mesh.material as MeshStandardMaterial;
        /* Settled once already: its colours are in its corners. */
        if (shared.has(m) && !mesh.children.length) skinned.set(m, [...(skinned.get(m) ?? []), mesh]);
        else if (!m.map && !m.transparent && !m.vertexColors && m.emissive && m.emissive.getHex() === 0) still.push(mesh);
      }
      o.children.forEach(visit);
    };
    g.children.forEach(visit);
    const back = g.matrixWorld.clone().invert();
    for (const [material, list] of skinned) if (list.length > 1) {
      const whole = mergeGeometries(list.map((mesh) => mesh.geometry.clone().applyMatrix4(back.clone().multiply(mesh.matrixWorld))));
      if (!whole) continue;
      const one = new M.Mesh(whole, material);
      one.castShadow = list[0].castShadow;
      one.receiveShadow = true;
      for (const mesh of list) {
        mesh.removeFromParent();
        mesh.geometry.dispose();
      }
      g.add(one);
    }
    if (!still.length) return null;
    const pile = new M.Group();
    g.add(pile);
    /* Shapes hung on a shape: loosen the deepest first, so none is lost with its parent. */
    for (const mesh of still.reverse()) pile.attach(mesh);
    pile.updateMatrixWorld(true);
    const one = bake(pile);
    one.receiveShadow = true;
    g.add(one);
    return one;
  };

  /** Clear glass, so what is in the room shows from the street; warm at night with a light on. */
  const pane = (on: boolean) => {
    const key = `glass|${on}`;
    if (!painted.has(key)) painted.set(key, new M.MeshStandardMaterial(on
      ? { color: LIT, emissive: LIT_GLOW, emissiveIntensity: 0.55, transparent: true, opacity: 0.5, depthWrite: false }
      : { color: "#8fcbe6", roughness: 0.12, metalness: 0.1, transparent: true, opacity: 0.42, depthWrite: false }));
    return painted.get(key)!;
  };
  const glass = (g: Object3D, w: number, h: number, x: number, y: number, z: number, on = false) => {
    const mesh = box(g, GLASS, w, h, 0.03, x, y, z, { shadow: false });
    if (!plain) mesh.material = pane(on);
    return mesh;
  };

  const lit = (on: boolean): [string, Extra] => (on ? [LIT, { glow: LIT_GLOW, shadow: false }] : [GLASS, { shadow: false }]);

  /** A window on a wall behind it, its middle 1.65 up. `on`: a light inside. */
  const windows: Record<WindowShape, (g: Group, L: HouseLook, on: boolean) => void> = {
    square(g, _look, on) {
      const [c, o] = lit(on);
      box(g, "#ffffff", 1, 1.05, 0.06, 0, 1.65, 0);
      box(g, c, 0.84, 0.89, 0.08, 0, 1.65, 0, o);
      box(g, "#ffffff", 0.05, 0.9, 0.1, 0, 1.65, 0);
      box(g, "#ffffff", 0.85, 0.05, 0.1, 0, 1.65, 0);
    },
    shutters(g, L, on) {
      const [c, o] = lit(on);
      box(g, L.trim, 0.9, 1.15, 0.06, 0, 1.65, 0);
      box(g, c, 0.74, 1, 0.08, 0, 1.65, 0, o);
      for (const s of [-1, 1]) for (let i = 0; i < 6; i++) box(g, L.wall, 0.3, 0.11, 0.05, s * 0.6, 1.25 + i * 0.16, 0.05);
      box(g, L.trim, 1.6, 0.1, 0.12, 0, 2.27, 0.03);
    },
    lattice(g, L, on) {
      const [c, o] = lit(on);
      box(g, L.trim, 1.1, 1, 0.06, 0, 1.65, 0);
      box(g, c, 0.96, 0.86, 0.08, 0, 1.65, 0, o);
      for (const a of [-1, 1]) for (const x of [-0.3, 0, 0.3]) box(g, "#ffffff", 0.03, 0.75, 0.1, x, 1.65, 0).rotation.z = a * 0.6;
      box(g, L.trim, 1.2, 0.16, 0.22, 0, 1.08, 0.1);
      for (let i = 0; i < 6; i++) ball(g, PETALS[i % 3], 0.09, -0.45 + i * 0.18, 1.22, 0.14);
    },
    glass(g, L, on) {
      const [c, o] = lit(on);
      box(g, L.trim, 1.7, 1.5, 0.05, 0, 1.45, 0);
      box(g, c, 1.6, 1.4, 0.07, 0, 1.45, 0, o);
      for (const x of [-0.27, 0.27]) box(g, L.trim, 0.04, 1.4, 0.09, x, 1.45, 0);
    },
    arch(g, L, on) {
      const [glass, o] = lit(on);
      for (const [c, w, z, extra] of [[L.trim, 0.98, 0.02, undefined], [glass, 0.78, 0.04, o]] as const) {
        box(g, c, w, 0.9, 0.04, 0, 1.45, z, extra);
        kit.add(g, new M.CircleGeometry(w / 2, 24, 0, Math.PI), c, 0, 1.9, z + 0.021, extra);
      }
      box(g, L.trim, 0.05, 1.3, 0.05, 0, 1.6, 0.06);
      box(g, L.trim, 0.8, 0.05, 0.05, 0, 1.62, 0.06);
    },
    porthole(g, L, on) {
      const night = L.top === "dome" && !on;
      const [c, o] = lit(on);
      kit.add(g, new M.TorusGeometry(0.5, 0.08, 10, 30), L.trim, 0, 1.7, 0.04);
      kit.add(g, new M.CircleGeometry(0.5, 30), night ? "#0b1040" : c, 0, 1.7, 0.02, o);
      if (night) for (const [x, y] of [[-0.2, 0.15], [0.18, 0.25], [0.05, -0.2], [0.28, -0.08], [-0.3, -0.12]]) ball(g, "#ffffff", 0.025, x, 1.7 + y, 0.04, { glow: "#ffffff", shadow: false });
    },
  };

  const roof = (g: Group, L: HouseLook, line: readonly (readonly [number, number])[], thick = 0.16) => {
    const gable = new M.Shape(line.map(([x, y]) => new M.Vector2(x, y)));
    kit.add(g, new M.ExtrudeGeometry(gable, { depth: D + 0.1, bevelEnabled: false }), L.wall, 0, 0, -D / 2 - 0.05);
    for (let i = 1; i < line.length; i++) {
      const [a, b] = line[i - 1];
      const [c, d] = line[i];
      const long = Math.hypot(c - a, d - b);
      const slope = box(g, L.roof, long + 0.14, thick, D + 0.6, (a + c) / 2, (b + d) / 2 + thick * 0.56, 0.08);
      slope.rotation.z = Math.atan2(d - b, c - a);
      dress(slope, L.top === "cottage" ? "plaster" : "tiles", L.roof, long, D);
    }
    kit.add(g, new M.CircleGeometry(0.36, 26), "#ffffff", 0, 0.62, D / 2 + 0.08);
    kit.add(g, new M.CircleGeometry(0.28, 26), GLASS, 0, 0.62, D / 2 + 0.1);
  };

  /** A round tower with a pointed roof and a flag. */
  const tower = (g: Group, L: HouseLook, x: number, z: number, y: number, h: number, r: number) => {
    rod(g, L.wall, r, r * 1.06, h, x, y + h / 2, z);
    rod(g, L.trim, r * 1.14, r * 1.14, 0.16, x, y + h, z);
    kit.add(g, new M.ConeGeometry(r * 1.25, r * 2.3, 24), L.roof, x, y + h + r * 1.2, z);
    for (let k = y + 1.3; k < y + h; k += 2.3) box(g, "#3f4760", 0.2, 0.55, 0.1, x, k, z + r * 0.99);
    rod(g, L.trim, 0.025, 0.025, 0.7, x, y + h + r * 2.5, z);
    box(g, "#be123c", 0.45, 0.26, 0.03, x + 0.24, y + h + r * 2.5 + 0.2, z);
  };

  const roofs: Record<RoofShape, (g: Group, L: HouseLook) => void> = {
    gable(g, L) {
      roof(g, L, [[-W / 2 - 0.3, 0], [0, 1.55], [W / 2 + 0.3, 0]]);
      box(g, L.wall, 0.45, 1, 0.45, 1.2, 1.15, -0.6);
      box(g, L.trim, 0.56, 0.12, 0.56, 1.2, 1.68, -0.6);
    },
    khmer(g, L) {
      roof(g, L, [[-W / 2 - 0.55, -0.12], [-1.1, 0.75], [0, 2.3], [1.1, 0.75], [W / 2 + 0.55, -0.12]]);
      for (const s of [-1, 1]) kit.add(g, new M.ConeGeometry(0.09, 0.6, 10), "#c9a27e", s * (W / 2 + 0.62), 0.1, D / 2 + 0.2).rotation.z = -s * 0.75;
      kit.add(g, new M.ConeGeometry(0.1, 0.75, 10), "#c9a27e", 0, 2.62, D / 2 + 0.2);
    },
    dome(g, L) {
      kit.add(g, new M.SphereGeometry(1, 32, 14, 0, Math.PI * 2, 0, Math.PI / 2), L.roof, 0, 0, 0).scale.set(W / 2 + 0.1, 1.5, D / 2 + 0.1);
      kit.add(g, new M.TorusGeometry(0.42, 0.08, 10, 28), "#7c3aed", 0, 0.72, 1.42).rotation.x = -0.5;
      kit.add(g, new M.CircleGeometry(0.42, 28), "#22d3ee", 0, 0.72, 1.43, { glow: "#0891b2" }).rotation.x = -0.5;
      rod(g, L.trim, 0.03, 0.03, 0.9, 0.5, 1.8, 0);
      ball(g, "#f472b6", 0.12, 0.5, 2.3, 0, { glow: "#f472b6" });
    },
    cottage(g, L) {
      roof(g, L, [[-W / 2 - 0.45, -0.1], [-1.35, 1.25], [0, 1.95], [1.35, 1.25], [W / 2 + 0.45, -0.1]], 0.3);
      for (const x of [-0.9, 0, 0.9]) box(g, L.trim, 0.1, x ? 0.95 : 0.5, 0.06, x, x ? 0.45 : 1.35, D / 2 + 0.08);
      box(g, L.trim, 3.4, 0.1, 0.06, 0, 0.06, D / 2 + 0.08);
      box(g, "#a8a29e", 0.55, 1.3, 0.55, 1.35, 1.65, -0.6);
      for (const x of [1.2, 1.5]) rod(g, "#c2674f", 0.1, 0.12, 0.3, x, 2.42, -0.6);
    },
    barn(g, L) {
      roof(g, L, [[-W / 2 - 0.3, -0.05], [-1.55, 1.1], [0, 1.75], [1.55, 1.1], [W / 2 + 0.3, -0.05]]);
      box(g, "#ffffff", 1.05, 1.05, 0.1, 0, 0.62, D / 2 + 0.08);
      box(g, L.wall, 0.88, 0.88, 0.12, 0, 0.62, D / 2 + 0.09);
      for (const a of [-1, 1]) box(g, "#ffffff", 0.09, 1.2, 0.14, 0, 0.62, D / 2 + 0.09).rotation.z = (a * Math.PI) / 4;
      rod(g, "#374151", 0.02, 0.02, 0.6, 0, 2.05, 0);
      box(g, "#374151", 0.5, 0.06, 0.03, 0, 2.3, 0);
    },
    mansard(g, L) {
      /* Four sloping sides, as wide and deep as the house. */
      const body = new M.CylinderGeometry(0.78 * Math.SQRT1_2 * 2, Math.SQRT1_2 * 2, 1.25, 4);
      body.rotateY(Math.PI / 4);
      kit.add(g, body, L.roof, 0, 0.75, 0).scale.set((W + 0.25) / 2, 1, (D + 0.25) / 2);
      box(g, L.trim, W + 0.35, 0.2, D + 0.3, 0, 0.06, 0);
      box(g, L.trim, W * 0.84, 0.1, D * 0.86, 0, 1.42, 0);
      for (const x of [-1, 1]) {
        box(g, L.trim, 0.8, 0.85, 0.5, x, 0.68, D / 2 - 0.1);
        box(g, GLASS, 0.55, 0.58, 0.52, x, 0.66, D / 2 - 0.09);
      }
      box(g, L.wall, 0.5, 0.9, 0.5, 1.5, 1.75, -0.6);
    },
    flat(g, L) {
      if (L.modern) return modern.roof(g, L, W);
      box(g, L.wall, W + 0.9, 0.3, D + 0.8, 0, 0.16, 0.1);
      box(g, L.trim, W + 0.5, 0.05, D + 0.5, 0, -0.01, 0.1);
      box(g, "#c8a27f", 1.5, 0.75, 1.3, -1.1, 0.68, -0.5);
      box(g, L.wall, 1.8, 0.14, 1.6, -1.1, 1.1, -0.5);
      for (let i = 0; i < 3; i++) box(g, "#1e3a5f", 0.7, 0.05, 1, 0.35 + i * 0.78, 0.52, 0).rotation.x = 0.35;
    },
    castle(g, L) {
      box(g, L.wall, W + 0.2, 0.7, D + 0.1, 0, 0.35, 0);
      box(g, L.trim, W + 0.4, 0.14, D + 0.3, 0, 0.72, 0);
      for (const z of [-D / 2, D / 2]) for (let i = 0; i < 6; i++) box(g, L.wall, 0.42, 0.42, 0.22, -W / 2 + 0.2 + (i * (W - 0.4)) / 5, 0.98, z);
      tower(g, L, 0, -0.5, 0, 1.9, 0.75);
    },
  };

  /** What stands beside the house, once there is garden round it. */
  const beside = (g: Group, L: HouseLook, shape: ReturnType<typeof houseShape>) => {
    const { right: R, floors } = shape;
    const fence = (x: number) => {
      for (let i = 0; i < 6; i++) box(g, "#ffffff", 0.12, 0.6, 0.06, x - i * 0.36, 0.14, 1.6);
      box(g, "#ffffff", 2.05, 0.08, 0.05, x - 0.9, 0.24, 1.6);
    };
    switch (L.beside) {
      case "pool": {
        box(g, "#efe6da", 4.6, 0.1, 2.6, -W - 2.6, -0.2, 2.2);
        box(g, "#38bdf8", 3.9, 0.06, 1.9, -W - 2.6, -0.13, 2.2);
        for (let i = 0; i < 4; i++) box(g, "#bdeafc", 0.7, 0.02, 0.05, -W - 3.9 + i * 0.85, -0.09, 1.8 + (i % 2) * 0.7);
        rod(g, "#8a94a6", 0.03, 0.03, 1.7, -W - 1, 0.6, 0.7);
        kit.add(g, new M.ConeGeometry(0.95, 0.45, 10), "#fb7185", -W - 1, 1.6, 0.7);
        box(g, "#ffffff", 0.5, 0.1, 1.2, -W - 1.1, 0.05, 0.7);
        for (const x of [-W - 4.7, R + 1.9]) {
          rod(g, "#a47148", 0.1, 0.16, 3, x, 1.3, 0.2);
          for (let i = 0; i < 7; i++) {
            const a = (i * Math.PI * 2) / 7;
            const leaf = ball(g, "#3f9b58", 1, x + Math.cos(a) * 0.6, 2.75, 0.2 + Math.sin(a) * 0.6);
            leaf.scale.set(0.72, 0.07, 0.17);
            leaf.rotation.set(0, -a, -0.35);
          }
        }
        break;
      }
      case "towers":
        tower(g, L, -W - 0.55, 0.3, -0.18, H * floors[0] + 1.5, 0.72);
        tower(g, L, R + 0.55, 0.3, -0.18, H * (floors[2] ? 1 : floors[1]) + 1.4, 0.72);
        break;
      case "silo":
        rod(g, "#cbd5e1", 0.85, 0.85, 5.2, R + 1.3, 2.4, -0.4);
        for (const y of [0.8, 2, 3.2, 4.4]) rod(g, "#94a3b8", 0.88, 0.88, 0.08, R + 1.3, y, -0.4);
        ball(g, "#b91c1c", 0.9, R + 1.3, 5.02, -0.4).scale.y = 0.8;
        fence(-W - 0.6);
        break;
      case "lamps":
        for (const x of [-W - 0.9, R + 0.9]) {
          rod(g, "#1f2937", 0.05, 0.08, 2.6, x, 1.15, 1.7);
          ball(g, "#fff3ea", 0.22, x, 2.6, 1.7, { glow: "#ffc9a8" });
          rod(g, "#1f2937", 0.02, 0.2, 0.16, x, 2.86, 1.7);
        }
        break;
      case "roses":
        for (let i = 0; i < 13; i++) {
          const x = i % 2 ? R : -W;
          const out = i % 2 ? 1 : -1;
          const y = 0.1 + (i >> 1) * 0.42;
          ball(g, LEAF, 0.26, x + out * 0.05, y, 1.42);
          ball(g, i % 3 ? "#fb7185" : "#ffffff", 0.11, x + out * 0.1, y + 0.1, 1.66);
        }
        fence(-W - 0.5);
        break;
    }
  };

  const modern = modernParts({ kit, box, ball, rod, glass, dress, settle, lit });

  /** A roof you can stand on: planks and a railing. */
  const deck = (g: Group, L: HouseLook, x: number, y: number, w: number) => {
    const t = new M.Group();
    t.position.set(x, y, 0);
    g.add(t);
    box(t, L.trim, w + 0.2, 0.14, D + 0.2, 0, 0.02, 0);
    for (let i = 0; i < 6; i++) box(t, i % 2 ? L.floor : L.base, w / 6, 0.04, D, -w / 2 + w / 12 + (i * w) / 6, 0.11, 0);
    if (L.modern && !plain) {
      modern.rail(t, L, 0, D / 2 - 0.05, w, 0);
      modern.rail(t, L, w / 2 - 0.05, 0, D, Math.PI / 2);
      return t;
    }
    for (let i = 0; i <= 7; i++) rod(t, L.trim, 0.035, 0.035, 0.7, -w / 2 + 0.1 + (i * (w - 0.2)) / 7, 0.45, D / 2 - 0.05);
    box(t, L.trim, w, 0.08, 0.1, 0, 0.82, D / 2 - 0.05);
    box(t, L.trim, 0.1, 0.08, D, w / 2 - 0.05, 0.82, 0);
    return t;
  };
  const bush = (g: Object3D, L: HouseLook, x: number, z: number) => {
    rod(g, L.trim, 0.2, 0.15, 0.34, x, 0.3, z);
    for (const [dx, y] of [[-0.12, 0.6], [0.12, 0.62], [0, 0.78]]) ball(g, LEAF, 0.2, x + dx, y, z);
  };

  /** The house without its rooms: foot, posts, roof, terrace, balcony, garden. Its left edge is x = -W, its floor y = 0. */
  const drawShell = (g: Group, L: HouseLook, shape: ReturnType<typeof houseShape>, lift: number) => {
    const { floors: n, right: R, hall, columns } = shape;
    const mid = (R - W) / 2;
    const wide = R + W;
    /** Where the living room's column ends and the bathroom's starts. */
    const X = hall + W;
    if (L.stilts) {
      for (const x of [-W, -W / 2, 0, ...(hall ? [hall, hall + W / 2, X] : []), R]) for (const z of [-1.2, 1.2]) rod(g, L.trim, 0.13, 0.15, lift, x < 0 ? x + 0.15 : x - 0.15, -lift / 2 - T, z);
      for (let i = 0; i < 5; i++) box(g, L.floor, 1.5, 0.1, 0.34, FRONT_DOOR_X, -lift + 0.1 + i * 0.19, D / 2 + 1.75 - i * 0.33);
    } else {
      box(g, L.base, wide + 0.5, 0.18, D + 0.5, mid, -T - 0.09, 0);
      box(g, L.base, 1.4, 0.1, 0.5, FRONT_DOOR_X, -0.13, D / 2 + 0.45);
    }
    const corners = [-W, ...columns.map((c) => c.right)];
    if (!L.modern) for (const [i, x] of corners.entries()) for (const k of [Math.max(columns[i - 1]?.n ?? 0, columns[i]?.n ?? 0)]) box(g, L.trim, 0.16, H * k + 0.1, 0.16, x, (H * k) / 2, D / 2);
    box(g, L.trim, wide + 0.3, 0.14, D + 0.16, mid, -0.1, 0);
    const top = new M.Group();
    top.position.set(-W / 2, H * n[0] + 0.06, 0);
    g.add(top);
    if (L.modern) {
      top.position.x = (hall - W) / 2;
      modern.roof(top, L, W + hall);
      if (!plain) modern.garden(g, L, shape, lift);
    } else {
      roofs[L.top](top, L);
      /* The hall has a little roof of its own, like a tower between the rooms. */
      if (hall) {
        const y = H * n[0];
        box(g, L.trim, hall + 0.2, 0.16, D + 0.24, hall / 2, y + 0.04, 0.02);
        const cap = new M.CylinderGeometry(0.1, Math.SQRT1_2 * 2, 1.05, 4);
        cap.rotateY(Math.PI / 4);
        kit.add(g, cap, L.roof, hall / 2, y + 0.64, 0).scale.set(hall / 2 + 0.16, 1, D / 2 + 0.18);
      }
    }
    if (n[1]) {
      const t = deck(g, L, hall + W / 2, H * n[1], W);
      const built = shape.open.some((r) => r.id === "terrace");
      if (!built) bush(t, L, 1.5, -0.8);
      if (!built) bush(t, L, -1.6, -0.9);
      if (n[1] > 1 && !built) {
        /* A telescope for the stars. */
        for (const a of [0, 2.1, 4.2]) rod(t, L.trim, 0.03, 0.03, 0.9, Math.sin(a) * 0.2, 0.55, -0.2 + Math.cos(a) * 0.2).rotation.set(-Math.cos(a) * 0.4, 0, Math.sin(a) * 0.4);
        rod(t, L.rug, 0.15, 0.1, 0.9, 0.1, 1.18, -0.2).rotation.z = -0.9;
      }
    }
    if (n[2]) {
      const b = deck(g, L, X + (R - X) / 2, H, R - X);
      const built = shape.open.some((r) => r.id === "balcony");
      if (!built) for (const x of [-0.8, 0.8]) {
        box(b, L.rug, 0.62, 0.12, 0.9, x, 0.4, 0.1);
        box(b, L.rug, 0.62, 0.75, 0.12, x, 0.72, -0.42).rotation.x = -0.3;
        for (const z of [-0.3, 0.5]) box(b, L.trim, 0.56, 0.28, 0.06, x, 0.22, z);
      }
      if (!built) rod(b, L.trim, 0.28, 0.28, 0.05, 0, 0.55, 0.1);
      if (!built) rod(b, L.trim, 0.04, 0.04, 0.45, 0, 0.33, 0.1);
    }
    if (shape.rooms.length > 2) beside(g, L, shape);
  };

  /**
   * The street side of one room: its wall, windows and flower boxes. The bedroom
   * has the front door; with `door` it is a real gap that size (the caller hangs
   * the door), otherwise a door is painted on.
   */
  const drawFace = (face: Group, L: HouseLook, r: Face, { lit: on, night, door }: { lit: boolean; night: boolean; door?: { width: number; height: number } }) => {
    if (L.modern && !plain) return modern.face(face, L, r, { lit: on, night, door });
    const isDoor = r.id === "bedroom";
    const at = FRONT_DOOR_X + W / 2;
    /** One piece of the wall, from its left edge and foot. */
    const wall = (x: number, y: number, w: number, h: number) => dress(box(face, L.wall, w, h, 0.1, x + w / 2, y + h / 2, 0), L.skin, L.wall, w, h, { x: x + r.w / 2, y });
    const left = -r.w / 2 - 0.015;
    const right = r.w / 2 + 0.015;
    const gap = isDoor && door ? { left: at - door.width / 2 - 0.08, right: at + door.width / 2 + 0.08 } : null;
    if (gap && door) {
      /* Round the front door: a real gap, so Koda walks through it. */
      wall(left, -0.01, gap.left - left, H + 0.02);
      wall(gap.right, -0.01, right - gap.right, H + 0.02);
      wall(gap.left, door.height + 0.08, gap.right - gap.left, H - door.height - 0.07);
    } else wall(left, -0.01, r.w + 0.03, H + 0.02);
    const extras = new M.Group();
    face.add(extras);
    box(extras, L.trim, r.w + 0.1, 0.12, 0.16, 0, H - 0.04, 0.02);
    for (const [a, b] of gap ? [[left, gap.left], [gap.right, right]] : [[left, right]]) if (!r.floor) box(extras, L.base, b - a, 0.24, 0.16, (a + b) / 2, 0.12, 0.02);
    for (const x of r.col === 2 || r.id.startsWith("hall") ? [0] : isDoor ? [-1.05] : [-1.08, 1.08]) {
      const window = new M.Group();
      window.position.set(x, r.floor ? -0.12 : -0.02, 0.06);
      extras.add(window);
      windows[L.window](window, L, on);
      if (L.window !== "lattice" && L.window !== "glass" && r.floor < 2) {
        box(extras, L.trim, 1.15, 0.16, 0.26, x, 0.92, 0.14);
        for (let i = 0; i < 6; i++) {
          ball(extras, LEAF, 0.1, x - 0.45 + i * 0.18, 1.03, 0.16);
          ball(extras, ["#fb7185", "#ffffff", "#c084fc"][i % 3], 0.07, x - 0.45 + i * 0.18, 1.11, 0.2);
        }
      }
    }
    if (isDoor) {
      const { width, height } = door ?? { width: 0.95, height: 1.95 };
      const g = new M.Group();
      g.position.set(at, 0, 0.06);
      extras.add(g);
      if (!door) {
        box(g, L.trim, width + 0.2, height + 0.12, 0.08, 0, height / 2 + 0.05, 0);
        box(g, L.rug, width, height, 0.1, 0, height / 2, 0.02);
        ball(g, "#d9dde8", 0.06, 0.38, 0.98, 0.12);
      }
      box(g, L.top === "flat" ? L.trim : L.roof, 1.6, 0.1, 0.75, 0, height + 0.24, 0.35).rotation.x = 0.22;
      for (const x of [-0.7, 0.7]) box(g, L.trim, 0.07, 0.4, 0.07, x, height + 0.04, 0.3);
      ball(g, night ? "#fff1e6" : "#e6e9f3", 0.1, width / 2 + 0.24, 1.75, 0.14, night ? { glow: "#ffb777", shadow: false } : {});
    }
    if (!plain) settle(extras);
  };

  /** The other three sides of a shut house, with their windows: seen as soon as someone walks round the corner. */
  const drawSides = (g: Group, L: HouseLook, shape: ReturnType<typeof houseShape>, on: boolean) => {
    const { columns } = shape;
    const deep = D + 0.1;
    /** A wall from the ground up, `k` floors of it from floor `from`, facing `yaw`. */
    const side = (x: number, z: number, yaw: number, w: number, from: number, k: number) => {
      if (k <= 0) return;
      const s = new M.Group();
      s.position.set(x, from * H, z);
      s.rotation.y = yaw;
      g.add(s);
      dress(box(s, L.wall, w, H * k + 0.02, 0.1, 0, (H * k) / 2, 0), L.skin, L.wall, w, H * k);
      for (let f = 0; f < k; f++) {
        box(s, L.trim, w + 0.04, 0.12, 0.16, 0, H * (f + 1) - 0.04, 0);
        if (!f && !from) box(s, L.base, w, 0.24, 0.16, 0, 0.12, 0.02);
        const window = new M.Group();
        window.position.set(0, H * f - 0.12, 0.06);
        s.add(window);
        windows[L.window](window, L, on);
      }
    };
    for (const [i, c] of columns.entries()) {
      const [before, after] = [columns[i - 1]?.n ?? 0, columns[i + 1]?.n ?? 0];
      /* Each column's sides, as far as it stands above the next one; and its back. */
      side(c.left, 0, -Math.PI / 2, deep, before, c.n - before);
      side(c.right, 0, Math.PI / 2, deep, after, c.n - after);
      side((c.left + c.right) / 2, -D / 2, Math.PI, c.right - c.left, 0, c.n);
    }
  };

  /** A whole house to look at (a neighbour's): shut, with these rooms. `far`: colours only, no brick or tile patterns. */
  const drawHouse = (g: Group, L: HouseLook, rooms: Parameters<typeof houseShape>[0], { night, far, door, hall }: { night: boolean; far: boolean; door?: { width: number; height: number }; /** 0: a small neighbour's house without a stair hall. */ hall?: number }) => {
    const shape = houseShape(rooms, hall);
    const lift = L.stilts ? 0.95 : 0.18;
    plain = far;
    const h = new M.Group();
    h.position.y = lift;
    g.add(h);
    drawShell(h, { ...L, beside: undefined }, shape, lift);
    /* Unlit, so they are drawn together with the walls: a street of houses stays cheap. */
    drawSides(h, L, shape, false);
    for (const [i, r] of [...shape.rooms, ...hallFaces(shape)].entries()) {
      const face = new M.Group();
      const at = faceAt(r, shape.hall);
      face.position.set(at.x, at.y, D / 2 + 0.1 + r.col * 0.008);
      h.add(face);
      /* Not every window: somebody is out, somebody is asleep. */
      drawFace(face, L, r, { lit: night && i % 3 !== 2, night, door });
    }
    settle(g);
    plain = false;
    g.traverse((o) => void (o.castShadow = o.castShadow && !far));
  };

  return {
    kit, box, ball, rod, glass, dress, settle, windows, pergola: modern.pergola, drawShell, drawFace, drawHouse, bush,
    dispose() {
      skins.forEach((t) => t?.dispose());
      painted.forEach((m) => m.dispose());
    },
  };
}

const SKINS: Record<WallSkin | "tiles", (x: CanvasRenderingContext2D) => void> = {
  siding(x) {
    for (let y = 0; y < 128; y += 32) {
      x.fillStyle = "rgba(60,40,90,.28)";
      x.fillRect(0, y, 128, 3);
      x.fillStyle = "rgba(60,40,90,.07)";
      x.fillRect(0, y + 3, 128, 8);
    }
  },
  planks(x) {
    for (let i = 0; i < 128; i += 32) {
      x.fillStyle = "rgba(50,20,10,.34)";
      x.fillRect(i, 0, 3, 128);
      x.fillStyle = "rgba(50,20,10,.06)";
      x.fillRect(i + 12, 0, 2, 128);
    }
  },
  brick(x) {
    x.fillStyle = "rgba(255,240,230,.85)";
    for (let y = 0; y < 128; y += 16) {
      x.fillRect(0, y, 128, 2);
      for (let i = ((y / 16) % 2) * 16; i < 128; i += 32) x.fillRect(i, y, 2, 16);
    }
  },
  stone(x) {
    x.fillStyle = "rgba(50,55,80,.3)";
    for (let y = 0; y < 128; y += 32) {
      x.fillRect(0, y, 128, 3);
      for (let i = ((y / 32) % 2) * 32; i < 128; i += 64) x.fillRect(i, y, 3, 32);
    }
  },
  panels(x) {
    x.fillStyle = "rgba(40,50,80,.35)";
    x.fillRect(0, 0, 128, 2);
    x.fillRect(0, 0, 2, 128);
    for (const [a, b] of [[8, 8], [118, 8], [8, 118], [118, 118]]) x.fillRect(a, b, 4, 4);
  },
  plaster(x) {
    x.fillStyle = "rgba(90,70,60,.05)";
    for (let i = 0; i < 60; i++) x.fillRect((i * 37) % 128, (i * 53) % 128, 9, 3);
  },
  tiles(x) {
    for (let y = 0; y < 128; y += 32) {
      x.fillStyle = "rgba(20,10,40,.3)";
      x.fillRect(0, y, 128, 4);
      for (let i = ((y / 32) % 2) * 16; i < 128; i += 32) x.fillRect(i, y, 2, 32);
    }
  },
};
