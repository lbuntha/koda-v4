import type { Object3D } from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { bake } from "../bake";
import type { RoomKit } from "../house/roomKit";

/**
 * Pieces for a library hall: a long reading table with its chairs and lamps, a
 * librarian's desk, a globe, a ladder. Each is one mesh (plus what glows), in
 * its own frame, front toward +z.
 */

/** Where a reader sits at the table, in the table's frame: behind it, facing the front. */
export const TABLE_SEAT = { y: 0.5, z: -0.86 } as const;
const WOOD = { top: "#b9794f", leg: "#8f5a38", seat: "#7c5fd6" };

export interface ReadingTable {
  root: Object3D;
  /** The seats' places along the table. */
  seats: readonly number[];
  /** 0 = lamps off … 1 = fully lit. */
  light(amount: number): void;
}

export function buildReadingTable(kit: RoomKit, { width = 2.3, seats = 2, lamp = "#34d399" }: { width?: number; seats?: number; lamp?: string } = {}): ReadingTable {
  const { three, add, group } = kit;
  const { CylinderGeometry, SphereGeometry } = three;
  const g = group(0, 0, 0);
  const wood = new three.Group();
  const box = (w: number, h: number, d: number, color: string, x: number, y: number, z: number, round = 0.03) => add(wood, new RoundedBoxGeometry(w, h, d, 2, round), color, x, y, z);
  box(width, 0.08, 0.92, WOOD.top, 0, 0.74, 0);
  box(width - 0.2, 0.1, 0.74, WOOD.leg, 0, 0.66, 0);
  for (const x of [-1, 1]) for (const z of [-0.34, 0.34]) box(0.1, 0.64, 0.1, WOOD.leg, x * (width / 2 - 0.14), 0.32, z, 0.02);
  const places = Array.from({ length: seats }, (_, i) => (i - (seats - 1) / 2) * (width / seats));
  for (const x of places) {
    /* A chair for each reader, and an empty one across the table. */
    for (const [z, back] of [[TABLE_SEAT.z, -1], [-TABLE_SEAT.z - 0.02, 1]] as const) {
      box(0.62, 0.09, 0.56, WOOD.seat, x, TABLE_SEAT.y - 0.045, z, 0.04);
      if (back < 0) box(0.62, 0.62, 0.07, WOOD.leg, x, 0.86, z - 0.29, 0.05);
      for (const a of [-1, 1]) for (const b of [-1, 1]) box(0.05, 0.42, 0.05, WOOD.leg, x + a * 0.25, 0.21, z + b * 0.21, 0.01);
    }
  }
  /* A brass-free banker's lamp: a stem and a glass shade. */
  add(wood, new CylinderGeometry(0.1, 0.12, 0.03, 20), "#4c1d95", 0, 0.795, 0.22);
  add(wood, new CylinderGeometry(0.015, 0.015, 0.34, 8), "#4c1d95", 0, 0.96, 0.22);
  const solid = bake(wood);
  solid.receiveShadow = true;
  g.add(solid);
  const glass = new three.MeshStandardMaterial({ color: lamp, emissive: lamp, emissiveIntensity: 0.1, roughness: 0.35, side: three.DoubleSide });
  const shade = new three.Mesh(new SphereGeometry(0.2, 24, 10, 0, Math.PI * 2, 0, Math.PI / 2), glass);
  shade.scale.set(1.15, 0.7, 0.72);
  shade.position.set(0, 1.12, 0.22);
  g.add(shade);
  return { root: g, seats: places, light: (amount) => void (glass.emissiveIntensity = 0.1 + amount * 0.75) };
}

/** The librarian's desk: a rounded counter with books waiting on it. */
export function buildLibraryDesk(kit: RoomKit, { width = 2 }: { width?: number } = {}): Object3D {
  const { three, add, group } = kit;
  const wood = new three.Group();
  const box = (w: number, h: number, d: number, color: string, x: number, y: number, z: number, round = 0.03) => add(wood, new RoundedBoxGeometry(w, h, d, 2, round), color, x, y, z);
  box(width, 0.78, 0.6, "#a4683f", 0, 0.39, 0, 0.06);
  box(width + 0.14, 0.08, 0.74, WOOD.top, 0, 0.82, 0);
  for (let i = 0; i < 3; i++) box(width / 3 - 0.12, 0.5, 0.03, "#c08a55", (i - 1) * (width / 3), 0.4, 0.3, 0.02);
  ["#e11d74", "#0ea5e9", "#7c3aed", "#10b981"].forEach((c, i) => (box(0.42 - i * 0.03, 0.07, 0.3, c, -width / 2 + 0.38, 0.895 + i * 0.07, 0.04, 0.012).rotation.y = (i % 2 ? 1 : -1) * 0.12));
  box(0.3, 0.05, 0.22, "#ffffff", width / 2 - 0.4, 0.885, 0.08, 0.01);
  const g = group(0, 0, 0);
  const solid = bake(wood);
  solid.receiveShadow = true;
  g.add(solid);
  return g;
}

/** A globe on a stand, turning slowly. */
export function buildGlobe(kit: RoomKit): Object3D {
  const { three, add, group, motion, motions } = kit;
  const { CylinderGeometry, SphereGeometry, TorusGeometry } = three;
  const g = group(0, 0, 0);
  const stand = new three.Group();
  add(stand, new CylinderGeometry(0.2, 0.24, 0.06, 24), WOOD.leg, 0, 0.03, 0);
  add(stand, new CylinderGeometry(0.035, 0.05, 0.62, 12), WOOD.leg, 0, 0.36, 0);
  add(stand, new TorusGeometry(0.33, 0.02, 8, 40), WOOD.top, 0, 0.98, 0).rotation.y = Math.PI / 2;
  g.add(bake(stand));
  const ball = new three.Group();
  add(ball, new SphereGeometry(0.29, 28, 20), "#38bdf8", 0, 0, 0);
  /* Land: soft patches a little proud of the sea. */
  for (const [lat, lon, w, h] of [[0.5, 0.2, 0.15, 0.1], [-0.2, 0.6, 0.1, 0.16], [0.35, 2.1, 0.19, 0.11], [-0.35, 3, 0.12, 0.13], [0.6, 4, 0.15, 0.09], [-0.1, 4.9, 0.12, 0.16]] as const) {
    const patch = add(ball, new SphereGeometry(1, 14, 10), "#34b27b", 0.235 * Math.cos(lat) * Math.sin(lon), 0.235 * Math.sin(lat), 0.235 * Math.cos(lat) * Math.cos(lon));
    patch.scale.set(w, h, 0.065);
    patch.rotation.set(-lat, lon, 0, "YXZ");
  }
  const turning = group(0, 0.98, 0, g);
  turning.rotation.z = 0.3;
  const world = bake(ball);
  turning.add(world);
  if (motion) motions.add(world, { motion: "spin", speed: 0.03, axis: "y" });
  return g;
}

/** A rolling ladder leaning on the shelves behind it. */
export function buildLibraryLadder(kit: RoomKit, height = 3): Object3D {
  const { three, add, group } = kit;
  const wood = new three.Group();
  for (const x of [-0.22, 0.22]) add(wood, new RoundedBoxGeometry(0.06, height, 0.06, 2, 0.015), WOOD.leg, x, height / 2, 0);
  for (let y = 0.3; y < height - 0.1; y += 0.34) add(wood, new RoundedBoxGeometry(0.44, 0.045, 0.09, 2, 0.012), WOOD.top, 0, y, 0);
  const g = group(0, 0, 0);
  const lean = group(0, 0, 0, g);
  lean.rotation.x = -0.16;
  lean.add(bake(wood));
  return g;
}

/** A tree growing indoors, with a round bench to sit on; its crown sways a little. `bench` = how far out the seats are. */
export function buildReadingTree(kit: RoomKit, { bench = 0.78, seat = 0.44 }: { bench?: number; seat?: number } = {}): Object3D {
  const { three, add, group, motion, motions } = kit;
  const { CylinderGeometry, SphereGeometry } = three;
  const g = group(0, 0, 0);
  const wood = new three.Group();
  add(wood, new CylinderGeometry(bench + 0.24, bench + 0.24, 0.08, 40), WOOD.top, 0, seat - 0.04, 0);
  add(wood, new CylinderGeometry(bench, bench - 0.06, seat - 0.08, 40), "#ece6fe", 0, (seat - 0.08) / 2, 0);
  add(wood, new CylinderGeometry(0.46, 0.46, 0.06, 32), "#6b4226", 0, seat + 0.01, 0);
  add(wood, new CylinderGeometry(0.09, 0.16, 1.7, 14), WOOD.leg, 0, seat + 0.8, 0);
  for (const [yaw, y] of [[0.6, 1.4], [2.7, 1.5], [4.6, 1.45]] as const) {
    const arm = add(wood, new CylinderGeometry(0.04, 0.07, 0.8, 10), WOOD.leg, Math.sin(yaw) * 0.26, y + 0.35, Math.cos(yaw) * 0.26);
    arm.rotation.set(0.75, yaw, 0, "YXZ");
  }
  const solid = bake(wood);
  solid.receiveShadow = true;
  g.add(solid);
  const leaves = new three.Group();
  for (const [x, y, z, r, c] of [[0, 0.22, 0, 0.5, "#3fae7a"], [0.5, 0.2, 0.25, 0.44, "#56c08d"], [-0.52, 0.25, 0.15, 0.46, "#4ab883"], [0.05, 0.2, -0.5, 0.46, "#2f9c6b"], [-0.12, 0.12, 0.5, 0.38, "#62c997"]] as const) add(leaves, new SphereGeometry(r, 18, 14), c, x, y, z);
  const crown = group(0, 2.12, 0, g);
  crown.add(bake(leaves));
  if (motion) motions.add(crown, { motion: "sway", amount: 0.018, speed: 0.35, axis: "z" });
  return g;
}

/** A round floor cushion. */
export function buildFloorCushion(kit: RoomKit, color: string): Object3D {
  const { three, add, group } = kit;
  const g = group(0, 0, 0);
  add(g, new three.SphereGeometry(0.42, 26, 14), color, 0, 0.11, 0).scale.y = 0.27;
  return g;
}
