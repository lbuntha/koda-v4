import type { Object3D } from "three";
import type { LandStyle } from "./land";
import { flower, type Kit, type Look } from "./scenery";

const STONE = ["#b9c0cb", "#a5adb9", "#c8ced8", "#979fac"] as const;
const ROOF = ["#8159d3", "#dd5f95"] as const;
type Tools = Pick<Kit, "three" | "add">;

/** Square teeth along the top of a wall. */
function teeth({ three, add }: Tools, g: Object3D, w: number, y: number, z: number, d = 0.5) {
  const count = Math.max(2, Math.round(w / 0.62));
  for (let i = 0; i < count; i++) add(g, new three.BoxGeometry(0.34, 0.34, d), STONE[i % 2], -w / 2 + (i + 0.5) * (w / count), y + 0.17, z);
}
function turret({ three, add }: Tools, g: Object3D, x: number, z: number, r: number, h: number, roof: string) {
  add(g, new three.CylinderGeometry(r, r * 1.08, h, 14), STONE[1], x, h / 2, z);
  for (let i = 0; i < 4; i++) for (let k = 0; k < 6; k++) if ((i + k) % 2) add(g, new three.BoxGeometry(0.34, 0.2, 0.08), STONE[2 + (k % 2)], x + Math.sin(k * 1.047) * r * 1.02, h * (0.2 + i * 0.2), z + Math.cos(k * 1.047) * r * 1.02).rotation.y = k * 1.047;
  add(g, new three.CylinderGeometry(r * 1.18, r, 0.45, 14), STONE[2], x, h + 0.1, z);
  add(g, new three.ConeGeometry(r * 1.32, r * 2.3, 14), roof, x, h + 0.3 + r * 1.15, z);
  add(g, new three.BoxGeometry(0.3, 0.62, 0.1), "#4f4a68", x, h * 0.72, z + r);
}
function flag({ three, add, motions }: Pick<Kit, "three" | "add" | "motions">, g: Object3D, y: number, color: string) {
  add(g, new three.CylinderGeometry(0.03, 0.03, 1.1, 6), "#5c6672", 0, y + 0.5, 0);
  const cloth = add(g, new three.BoxGeometry(0.85, 0.5, 0.02), color, 0, y + 0.78, 0);
  cloth.geometry.translate(0.44, 0, 0);
  motions.add(cloth, { motion: "swing", amount: 0.16, axis: "z" });
}

/** The castle: wells, bell towers, tents, flower hedges and old gates, with the great castle ahead. */
export const castle: LandStyle = {
  covers: ["barrel", "barrel", "crates", "crates", "jar", "bush", "log"],
  trees: ["leafy", "pine", "blossom"],
  marks: {
    well: { solids: [{ x: 0, z: 0, r: 0.9 }], blocks: [{ x: 0, z: 0, w: 1.6, d: 1.6, color: "#a5adb9" }], sound: { id: "wave", every: 5 } },
    tower: { solids: [{ x: 0, z: 0, r: 1.4 }], blocks: [{ x: 0, z: 0, w: 2.4, d: 2.4, color: "#a5adb9" }], sound: { id: "ding", every: 7 } },
    camp: { solids: [{ x: 0, z: 0, r: 1.5 }], blocks: [{ x: 0, z: 0, w: 2.5, d: 2.5, color: "#dd5f95" }] },
    garden: { solids: [{ x: 0, z: -0.8, w: 3.4, d: 0.7 }, { x: -1.4, z: 0.2, w: 0.7, d: 1.4 }], blocks: [{ x: 0, z: -0.8, w: 3.4, d: 0.7, color: "#4f9f52" }, { x: -1.4, z: 0.2, w: 0.7, d: 1.4, color: "#4f9f52" }], sound: { id: "buzz", every: 8 } },
    gate: { solids: [{ x: -1.35, z: 0, w: 1.2, d: 0.7 }, { x: 1.35, z: 0, w: 1.2, d: 0.7 }], blocks: [{ x: -1.35, z: 0, w: 1.2, d: 0.7, color: "#a5adb9" }, { x: 1.35, z: 0, w: 1.2, d: 0.7, color: "#a5adb9" }] },
  },
  colors: { ground: "#88c56c", path: "#cfc3b8", water: "#4fa9d8" },
  air: [{ id: "bird", every: 8 }, { id: "duck", every: 11 }, { id: "wind", every: 7 }],
};

export const castleLook: Look = {
  sky: "#bfe0fb",
  fog: "#dcecf8",
  stones: STONE,
  bridge: { boards: ["#a87450", "#8c5b3c"], rail: "#5c6672" },
  marks: {
    well({ three, add, g }) {
      add(g, new three.CylinderGeometry(0.72, 0.78, 0.75, 16), STONE[1], 0, 0.37, 0);
      add(g, new three.CylinderGeometry(0.62, 0.62, 0.04, 16), "#4fa9d8", 0, 0.75, 0);
      for (let k = 0; k < 10; k++) add(g, new three.BoxGeometry(0.4, 0.16, 0.2), STONE[k % 3], Math.sin(k * 0.628) * 0.72, 0.8, Math.cos(k * 0.628) * 0.72).rotation.y = k * 0.628;
      for (const s of [-1, 1]) add(g, new three.CylinderGeometry(0.06, 0.06, 1.5, 7), "#8c5b3c", s * 0.66, 1.3, 0);
      add(g, new three.ConeGeometry(1.05, 0.7, 4), ROOF[0], 0, 2.3, 0).rotation.y = Math.PI / 4;
      return true;
    },
    tower({ three, add, motions, g }) {
      turret({ three, add }, g, 0, 0, 1.15, 4.4, ROOF[1]);
      add(g, new three.BoxGeometry(0.7, 1.3, 0.12), "#6b4630", 0, 0.65, 1.22);
      flag({ three, add, motions }, g, 7.1, ROOF[0]);
      return true;
    },
    camp({ three, add, motions, g }) {
      for (let i = 0; i < 12; i++) {
        const a = (i / 12) * Math.PI * 2;
        add(g, new three.CylinderGeometry(1.2, 1.35, 1.1, 3, 1, false, a, Math.PI / 6), i % 2 ? "#f6eef4" : ROOF[1], 0, 0.55, 0);
        add(g, new three.ConeGeometry(1.55, 1.3, 3, 1, false, a, Math.PI / 6), i % 2 ? "#f6eef4" : ROOF[1], 0, 1.75, 0);
      }
      add(g, new three.BoxGeometry(0.7, 0.95, 0.05), "#6b3f5c", 0, 0.47, 1.31);
      flag({ three, add, motions }, g, 2.3, ROOF[0]);
      return true;
    },
    garden({ three, add, g }) {
      for (const [x, z, w, d] of [[0, -0.8, 3.4, 0.7], [-1.4, 0.2, 0.7, 1.4]]) {
        add(g, new three.BoxGeometry(w, 0.8, d), "#4a9650", x, 0.4, z);
        const long = Math.max(w, d);
        for (let i = 0; i < long / 0.45; i++) {
          const t = -long / 2 + 0.25 + i * 0.45;
          const [a, b] = w > d ? [x + t, z] : [x, z + t];
          add(g, new three.SphereGeometry(0.34, 8, 6), i % 2 ? "#63b560" : "#55a556", a, 0.78, b).scale.y = 0.6;
          if (i % 2) add(g, new three.SphereGeometry(0.08, 6, 5), i % 4 > 1 ? "#f27aa6" : "#ffffff", a + 0.1, 0.97, b + 0.12);
        }
      }
      for (let n = 0; n < 15; n++) flower({ three, add }, g, -0.5 + (n % 5) * 0.48, -0.05 + Math.floor(n / 5) * 0.42, ["#f27aa6", "#ffffff", "#b48af0", "#ef6f5e"][n % 4]);
      return false;
    },
    gate({ three, add, g }) {
      for (const s of [-1, 1]) {
        add(g, new three.BoxGeometry(1.1, 1.15, 0.55), STONE[1], s * 1.4, 0.57, 0);
        for (const x of [1.1, 1.7]) add(g, new three.BoxGeometry(0.34, 0.34, 0.55), STONE[2], s * x, 1.32, 0);
        add(g, new three.CylinderGeometry(0.3, 0.34, 2.2, 12), STONE[2], s * 0.85, 1.1, 0);
        add(g, new three.ConeGeometry(0.42, 0.7, 12), ROOF[0], s * 0.85, 2.95, 0);
      }
      add(g, new three.BoxGeometry(2, 0.4, 0.42), STONE[0], 0, 2.4, 0);
      return true;
    },
  },
  skyline(kit) {
    const { three, add, random, g } = kit;
    const keep = new three.Group();
    keep.scale.setScalar(0.82);
    keep.position.z = -2;
    g.add(keep);
    const box = (w: number, h: number, d: number, color: string, x: number, y: number, z: number) => add(keep, new three.BoxGeometry(w, h, d), color, x, y, z);
    box(13, 4, 2.2, STONE[0], 0, 2, 0);
    teeth(kit, keep, 13, 4, 0.95);
    box(5.4, 6.2, 2.4, STONE[2], 0, 3.1, -0.3);
    teeth(kit, keep, 5.4, 6.2, 0.75);
    box(2, 2.7, 0.14, "#6b4630", 0, 1.35, 1.12);
    for (const x of [-4.6, -2.6, 2.6, 4.6]) box(0.42, 0.95, 0.1, "#4f4a68", x, 2.4, 1.1);
    for (const x of [-1.4, 0, 1.4]) box(0.44, 0.95, 0.1, "#4f4a68", x, 4.7, 0.92);
    for (const s of [-1, 1]) {
      turret(kit, keep, s * 6.9, 0.3, 1.25, 5.6, ROOF[0]);
      turret(kit, keep, s * 3, -0.6, 0.85, 7.6, ROOF[1]);
    }
    for (let i = 0; i < 30; i++) {
      const x = (i - 15) * 2.1;
      if (Math.abs(x) > 7.5) add(g, new three.ConeGeometry(1.5, 3.4 + random() * 1.6, 7), ["#3f7f5a", "#4a8c62"][i % 2], x, 1.5, random());
    }
  },
};
