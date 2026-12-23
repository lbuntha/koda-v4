import type { Object3D } from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import type { ReadingPlace } from "../../lib/libraryDesign";
import { bake } from "../../skills/kit/world3d/bake";
import type { RoomKit } from "../../skills/kit/world3d/house/roomKit";
import { TABLE_SEAT, buildFloorCushion, buildReadingTable, buildReadingTree } from "../../skills/kit/world3d/props/library";
import { ARMCHAIR_SEAT, buildArmchair, buildFloorLamp } from "../../skills/kit/world3d/props/readingNook";

/**
 * The corners of the library where one sits and reads. Each is designed whole
 * in its own frame (middle at 0, front toward +z, about 2.6 across), so the
 * owner can put any of them on any floor. The first seat is Koda's.
 */
export interface LocalSeat {
  x: number;
  /** The seat's top. */
  y: number;
  z: number;
  yaw: number;
  /** How far in front of it one stands before sitting down. */
  out: number;
  /** Where one walks to it from, when straight in front is not free. */
  from?: { x: number; z: number };
}
export type LocalSolid = { x: number; z: number; r: number } | { x: number; z: number; w: number; d: number };
interface PlaceDesign {
  seats: readonly LocalSeat[];
  solids: readonly LocalSolid[];
  build(kit: RoomKit, g: Object3D): ((lamps: number) => void) | void;
}

const TABLE_Z = 0.25;
const BENCH = 0.78;
const around = (angle: number): LocalSeat => ({ x: Math.sin(angle) * BENCH, y: 0.44, z: Math.cos(angle) * BENCH, yaw: angle, out: 0.5 });
const rug = (kit: RoomKit, g: Object3D, color: string, ring: string, r = 1.32) => {
  const { three, add } = kit;
  add(g, new three.CylinderGeometry(r, r, 0.02, 48), color, 0, 0.01, 0, { shadow: false });
  add(g, new three.TorusGeometry(r - 0.13, 0.022, 6, 48), ring, 0, 0.021, 0, { shadow: false }).rotation.x = Math.PI / 2;
};
/** A lamp that glows without lighting the room: one real light there is enough for a phone. */
const softLamp = (kit: RoomKit, color: string) => {
  const lamp = buildFloorLamp(kit, color);
  lamp.root.children.filter((o) => (o as { isPointLight?: boolean }).isPointLight).forEach((o) => o.removeFromParent());
  return lamp;
};
const chairAt = (x: number, yaw: number): LocalSeat => ({ x: x + Math.sin(yaw) * ARMCHAIR_SEAT.z, y: ARMCHAIR_SEAT.y, z: -0.25 + Math.cos(yaw) * ARMCHAIR_SEAT.z, yaw, out: 0.55 });

export const PLACES: Record<ReadingPlace, PlaceDesign> = {
  /* A long study table with a green glass lamp. */
  table: {
    seats: [0.575, -0.575].map((x) => ({ x, y: TABLE_SEAT.y, z: TABLE_Z + TABLE_SEAT.z, yaw: 0, out: 0, from: { x: 1.6, z: TABLE_Z + TABLE_SEAT.z } })),
    solids: [{ x: 0, z: TABLE_Z, w: 2.3, d: 2.4 }],
    build(kit, g) {
      const table = buildReadingTable(kit, { width: 2.3 });
      table.root.position.z = TABLE_Z;
      g.add(table.root);
      return table.light;
    },
  },
  /* A tree with a round bench, on a green rug with little flowers. */
  tree: {
    seats: [around(-0.35), around(0.85), around(-1.55)],
    solids: [{ x: 0, z: 0, r: BENCH + 0.26 }],
    build(kit, g) {
      rug(kit, g, "#8fd1ac", "#ffffff", 1.4);
      g.add(buildReadingTree(kit, { bench: BENCH }));
      const { three, add } = kit;
      const flowers = new three.Group();
      for (let i = 0; i < 9; i++) {
        const a = 1.5 + i * 0.52;
        add(flowers, new three.SphereGeometry(0.045, 10, 8), ["#f472b6", "#ffffff", "#a78bfa"][i % 3], Math.sin(a) * 1.24, 0.06, Math.cos(a) * 1.24);
        add(flowers, new three.ConeGeometry(0.05, 0.08, 6), "#2fa36b", Math.sin(a) * 1.24, 0.03, Math.cos(a) * 1.24);
      }
      g.add(bake(flowers));
    },
  },
  /* Two deep armchairs, a tall lamp and a small table with a cup. */
  window: {
    seats: [chairAt(-0.68, 0.22), chairAt(0.68, -0.22)],
    solids: [{ x: -0.68, z: -0.25, r: 0.62 }, { x: 0.68, z: -0.25, r: 0.62 }, { x: 0, z: -0.85, r: 0.25 }],
    build(kit, g) {
      const { three, add } = kit;
      rug(kit, g, "#8b6cf0", "#f9a8d4");
      const green = buildArmchair(kit);
      const pink = buildArmchair(kit, { body: "#c0437f", cushion: "#ec77ab", arm: "#a83670", leg: "#8a5a34" });
      [green, pink].forEach((chair, i) => {
        chair.position.set(i ? 0.68 : -0.68, 0, -0.25);
        chair.rotation.y = i ? -0.22 : 0.22;
        g.add(chair);
      });
      const lamp = buildFloorLamp(kit, "#f472b6");
      lamp.root.position.set(0, 0, -0.95);
      const table = new three.Group();
      add(table, new three.CylinderGeometry(0.2, 0.2, 0.04, 24), "#b9794f", 0, 0.46, 0.22);
      add(table, new three.CylinderGeometry(0.03, 0.12, 0.45, 12), "#8f5a38", 0, 0.23, 0.22);
      add(table, new three.CylinderGeometry(0.05, 0.04, 0.09, 16), "#38bdf8", 0.04, 0.525, 0.24);
      g.add(lamp.root, bake(table));
      return lamp.light;
    },
  },
  /* A long soft sofa with bright cushions, a lamp at one end and a stool of books at the other. */
  sofa: {
    seats: [0.68, -0.68, 0].map((x) => ({ x, y: 0.47, z: -0.12, yaw: 0, out: 0.6 })),
    solids: [{ x: 0, z: -0.35, w: 2.7, d: 1 }],
    build(kit, g) {
      const { three, add } = kit;
      rug(kit, g, "#7cc4e8", "#ffffff");
      const s = new three.Group();
      const box = (w: number, h: number, d: number, c: string, x: number, y: number, z: number, r = 0.1) => add(s, new RoundedBoxGeometry(w, h, d, 4, r), c, x, y, z);
      box(2.3, 0.3, 0.86, "#4f46e5", 0, 0.24, -0.32);
      box(2.3, 0.86, 0.28, "#4f46e5", 0, 0.62, -0.66, 0.13);
      for (const x of [-1.16, 1.16]) box(0.24, 0.5, 0.88, "#4338ca", x, 0.4, -0.32, 0.11);
      for (const x of [-0.68, 0, 0.68]) {
        box(0.66, 0.16, 0.7, "#6366f1", x, 0.4, -0.24, 0.07);
        box(0.6, 0.46, 0.14, "#818cf8", x, 0.72, -0.5, 0.07).rotation.x = -0.12;
      }
      box(0.3, 0.3, 0.12, "#f472b6", -1, 0.66, -0.3, 0.05).rotation.set(-0.3, 0.5, 0);
      box(0.3, 0.3, 0.12, "#34d399", 1, 0.66, -0.3, 0.05).rotation.set(-0.3, -0.5, 0);
      ["#0ea5e9", "#e11d74", "#10b981"].forEach((c, i) => (box(0.36 - i * 0.04, 0.07, 0.26, c, -1.12, 0.05 + i * 0.07, 0.46, 0.012).rotation.y = i * 0.3));
      g.add(bake(s));
      const lamp = softLamp(kit, "#a78bfa");
      lamp.root.position.set(1.16, 0, -0.95);
      g.add(lamp.root);
      return lamp.light;
    },
  },
  /* A little tent with a string of lights and floor cushions. */
  cushions: {
    seats: [{ x: 0, y: 0.2, z: 0.3, yaw: 0, out: 0.55 }, { x: -0.86, y: 0.2, z: 0.15, yaw: 0.4, out: 0.55 }, { x: 0.86, y: 0.2, z: 0.15, yaw: -0.4, out: 0.55 }],
    solids: [{ x: 0, z: 0.3, r: 0.4 }, { x: -0.86, z: 0.15, r: 0.4 }, { x: 0.86, z: 0.15, r: 0.4 }, { x: 0, z: -0.5, r: 0.7 }],
    build(kit, g) {
      const { three, add } = kit;
      rug(kit, g, "#f0a6c6", "#ffffff");
      const poles = new three.Group();
      for (const a of [0.75, 2.4, 3.9, 5.53]) {
        const pole = add(poles, new three.CylinderGeometry(0.022, 0.028, 2.55, 8), "#a16f43", Math.sin(a) * 0.52, 1.18, Math.cos(a) * 0.52 - 0.4);
        pole.rotation.set(-Math.cos(a) * 0.42, 0, Math.sin(a) * 0.42);
      }
      g.add(bake(poles));
      /* The cloth, open to the front. */
      const cloth = new three.Mesh(new three.CylinderGeometry(0.06, 1.02, 2.05, 24, 1, true, 0.72, Math.PI * 2 - 1.44), new three.MeshStandardMaterial({ color: "#c4b5fd", roughness: 0.85, side: three.DoubleSide }));
      cloth.position.set(0, 1.04, -0.4);
      cloth.castShadow = true;
      g.add(cloth);
      SEAT_COLOURS.forEach((c, i) => {
        const seat = PLACES.cushions.seats[i];
        const cushion = buildFloorCushion(kit, c);
        cushion.position.set(seat.x, 0, seat.z);
        g.add(cushion);
      });
      /* Lights hung across the front, in one draw. */
      const glow = new three.MeshStandardMaterial({ color: "#fbcfe8", emissive: "#f9a8d4", emissiveIntensity: 0.3 });
      const N = 11;
      const bulbs = new three.InstancedMesh(new three.SphereGeometry(0.035, 10, 8), glow, N);
      const at = new three.Matrix4();
      for (let i = 0; i < N; i++) {
        const k = (i / (N - 1)) * 2 - 1;
        bulbs.setMatrixAt(i, at.makeTranslation(k * 0.72, 0.42 + (1 - Math.abs(k)) * 1.5, 0.42 - (1 - Math.abs(k)) * 0.72));
      }
      g.add(bulbs);
      return (amount) => void (glow.emissiveIntensity = 0.3 + amount * 0.9);
    },
  },
  /* Two egg chairs to curl up in. */
  pod: {
    seats: [-0.74, 0.74].map((x) => ({ x, y: 0.5, z: 0.02, yaw: x < 0 ? 0.15 : -0.15, out: 0.72 })),
    solids: [{ x: -0.74, z: -0.05, r: 0.64 }, { x: 0.74, z: -0.05, r: 0.64 }],
    build(kit, g) {
      const { three, add } = kit;
      rug(kit, g, "#a5b4fc", "#ffffff");
      for (const [x, shell, pad] of [[-0.74, "#0ea5e9", "#fbcfe8"], [0.74, "#10b981", "#ddd6fe"]] as const) {
        const egg = new three.Group();
        egg.position.set(x, 0, -0.05);
        egg.rotation.y = x < 0 ? 0.15 : -0.15;
        g.add(egg);
        const solid = new three.Group();
        add(solid, new three.CylinderGeometry(0.3, 0.36, 0.07, 28), "#ffffff", 0, 0.035, 0);
        add(solid, new three.CylinderGeometry(0.07, 0.09, 0.2, 14), "#ffffff", 0, 0.16, 0);
        add(solid, new three.SphereGeometry(0.52, 24, 14), pad, 0, 0.42, 0.04).scale.set(1, 0.22, 0.95);
        add(solid, new three.SphereGeometry(0.45, 24, 14), pad, 0, 0.92, -0.36).scale.set(1, 1, 0.3);
        egg.add(bake(solid));
        const open = 1.12;
        const wall = new three.Mesh(new three.SphereGeometry(0.68, 32, 22, Math.PI / 2 + open, Math.PI * 2 - open * 2), new three.MeshStandardMaterial({ color: shell, roughness: 0.55, side: three.DoubleSide }));
        wall.scale.y = 1.22;
        wall.position.y = 1.02;
        wall.castShadow = true;
        egg.add(wall);
      }
    },
  },
};
const SEAT_COLOURS = ["#8b5cf6", "#0ea5e9", "#ec4899"] as const;
