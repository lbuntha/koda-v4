import type { BufferGeometry, Group, Mesh, Object3D } from "three";

/** Little models that say what each journey stop is about, at a glance. */
export const LANDMARKS = [
  "pond",
  "orchard",
  "seesaw",
  "dice",
  "fireworks",
  "fish",
  "hen",
  "bus",
  "train",
  "frog",
  "rocket",
  "bridge",
  "factory",
  "warehouse",
  "blocks",
] as const;
export type Landmark = (typeof LANDMARKS)[number];

/**
 * A low-poly landmark about 0.8 units across, sitting on y = 0. Colours are
 * Koda's (no yellow). Built from primitives so it costs nothing to load.
 */
export function buildLandmark(three: typeof import("three"), kind: Landmark): Group {
  const g = new three.Group();
  const mats = new Map<string, InstanceType<typeof three.MeshStandardMaterial>>();
  const add = (geometry: BufferGeometry, color: string, x = 0, y = 0, z = 0, parent: Object3D = g): Mesh => {
    let m = mats.get(color);
    if (!m) mats.set(color, (m = new three.MeshStandardMaterial({ color, roughness: 0.7, flatShading: true })));
    const mesh = new three.Mesh(geometry, m);
    mesh.position.set(x, y, z);
    mesh.castShadow = true;
    parent.add(mesh);
    return mesh;
  };
  const { BoxGeometry: Box, CylinderGeometry: Cyl, SphereGeometry: Ball, ConeGeometry: Cone } = three;
  const tree = (x: number, z: number, fruit?: string) => {
    add(new Cyl(0.05, 0.07, 0.4, 6), "#8a5d3b", x, 0.2, z);
    add(new Ball(0.26, 8, 6), "#4f9e45", x, 0.55, z);
    if (fruit) for (const [dx, dy, dz] of [[0.16, 0.5, 0.12], [-0.14, 0.6, 0.1], [0.02, 0.48, 0.22]]) add(new Ball(0.055, 6, 5), fruit, x + dx, dy, z + dz);
  };

  switch (kind) {
    case "pond": {
      add(new Cyl(0.42, 0.45, 0.06, 16), "#9ca3af", 0, 0.03, 0);
      add(new Cyl(0.36, 0.36, 0.07, 16), "#38a3d6", 0, 0.05, 0);
      const duck = new three.Group();
      add(new Ball(0.1, 8, 6), "#ffffff", 0, 0, 0, duck).scale.set(1.3, 0.85, 1);
      add(new Ball(0.065, 8, 6), "#ffffff", 0.09, 0.09, 0, duck);
      add(new Cone(0.025, 0.07, 6), "#f97316", 0.16, 0.09, 0, duck).rotation.z = -Math.PI / 2;
      duck.position.set(0.02, 0.14, 0.05);
      g.add(duck);
      break;
    }
    case "orchard":
      tree(-0.2, 0, "#f97316");
      tree(0.22, 0.12, "#22c55e");
      break;
    case "seesaw": {
      add(new Cone(0.12, 0.2, 4), "#64748b", 0, 0.1, 0);
      const plank = add(new Box(0.9, 0.05, 0.14), "#ec4899", 0, 0.22, 0);
      plank.rotation.z = 0.22;
      add(new Ball(0.08, 8, 6), "#8b5cf6", -0.38, 0.17, 0);
      add(new Ball(0.08, 8, 6), "#38bdf8", 0.38, 0.38, 0);
      break;
    }
    case "dice": {
      const die = add(new Box(0.36, 0.36, 0.36), "#ffffff", 0, 0.18, 0);
      die.rotation.y = 0.5;
      for (const [x, y] of [[-0.09, 0.09], [0, 0], [0.09, -0.09]]) add(new Ball(0.03, 6, 5), "#6d28d9", x, y, 0.18, die);
      add(new Box(0.26, 0.26, 0.26), "#8b5cf6", 0.3, 0.13, 0.15).rotation.y = -0.3;
      break;
    }
    case "fireworks":
      for (const [x, c] of [[-0.18, "#ec4899"], [0.2, "#38bdf8"]] as const) {
        add(new Cyl(0.05, 0.05, 0.32, 8), c, x, 0.16, 0);
        add(new Cone(0.06, 0.1, 8), "#6d28d9", x, 0.37, 0);
        for (let k = 0; k < 6; k++) {
          const a = (k / 6) * Math.PI * 2;
          add(new Ball(0.035, 5, 4), c, x + Math.cos(a) * 0.15, 0.62 + Math.sin(a) * 0.15, 0);
        }
      }
      break;
    case "fish":
      add(new Cyl(0.4, 0.4, 0.06, 16), "#38a3d6", 0, 0.03, 0);
      for (const [x, z, c] of [[-0.12, 0.05, "#f97316"], [0.14, -0.08, "#ec4899"]] as const) {
        add(new Ball(0.08, 8, 6), c, x, 0.13, z).scale.set(1.5, 0.8, 0.6);
        add(new Cone(0.06, 0.1, 4), c, x - 0.15, 0.13, z).rotation.z = Math.PI / 2;
      }
      break;
    case "hen": {
      add(new Box(0.5, 0.32, 0.36), "#9a3412", 0, 0.16, 0);
      add(new Cone(0.38, 0.22, 4), "#991b1b", 0, 0.43, 0).rotation.y = Math.PI / 4;
      add(new Ball(0.1, 8, 6), "#ffffff", 0.36, 0.1, 0.1);
      add(new Ball(0.06, 8, 6), "#ffffff", 0.43, 0.2, 0.1);
      add(new Box(0.03, 0.05, 0.03), "#dc2626", 0.43, 0.27, 0.1);
      break;
    }
    case "bus":
      add(new Box(0.7, 0.3, 0.3), "#2563eb", 0, 0.22, 0);
      add(new Box(0.56, 0.1, 0.31), "#bae6fd", 0.02, 0.28, 0);
      for (const x of [-0.22, 0.22]) for (const z of [-0.15, 0.15]) add(new Cyl(0.07, 0.07, 0.05, 10), "#1f2937", x, 0.07, z).rotation.x = Math.PI / 2;
      break;
    case "train":
      add(new Box(0.36, 0.26, 0.28), "#dc2626", -0.12, 0.2, 0);
      add(new Box(0.2, 0.2, 0.26), "#7c3aed", 0.2, 0.17, 0);
      add(new Cyl(0.05, 0.06, 0.16, 8), "#1f2937", -0.22, 0.4, 0);
      for (const x of [-0.24, 0, 0.22]) add(new Cyl(0.06, 0.06, 0.3, 10), "#1f2937", x, 0.06, 0).rotation.x = Math.PI / 2;
      break;
    case "frog":
      add(new Cyl(0.38, 0.38, 0.05, 14), "#38a3d6", 0, 0.025, 0);
      add(new Cyl(0.2, 0.2, 0.03, 12), "#16a34a", 0.05, 0.06, 0);
      add(new Ball(0.11, 8, 6), "#22c55e", 0.05, 0.14, 0).scale.set(1.2, 0.8, 1);
      for (const x of [-0.04, 0.12]) {
        add(new Ball(0.04, 6, 5), "#ffffff", x, 0.22, 0.05);
        add(new Ball(0.018, 5, 4), "#111827", x, 0.22, 0.085);
      }
      break;
    case "rocket":
      add(new Cyl(0.11, 0.13, 0.5, 10), "#e5e7eb", 0, 0.3, 0);
      add(new Cone(0.11, 0.2, 10), "#dc2626", 0, 0.65, 0);
      add(new Ball(0.045, 8, 6), "#38bdf8", 0, 0.38, 0.11);
      for (const a of [0, (Math.PI * 2) / 3, (Math.PI * 4) / 3]) add(new Box(0.03, 0.16, 0.12), "#7c3aed", Math.sin(a) * 0.13, 0.1, Math.cos(a) * 0.13).rotation.y = a;
      break;
    case "bridge":
      add(new Box(0.8, 0.04, 0.2), "#38a3d6", 0, 0.02, 0);
      for (let k = 0; k < 4; k++) add(new Box(0.14, 0.04, 0.26), k === 2 ? "#9ca3af" : "#a0703f", -0.3 + k * 0.2, k === 2 ? 0.08 : 0.14, 0);
      break;
    case "factory":
      add(new Box(0.6, 0.3, 0.36), "#7c3aed", 0, 0.15, 0);
      add(new Cyl(0.06, 0.07, 0.36, 8), "#475569", 0.2, 0.46, -0.08);
      for (const x of [-0.18, 0, 0.18]) add(new Ball(0.05, 6, 5), "#f97316", x, 0.36, 0.14);
      break;
    case "warehouse":
      add(new Box(0.6, 0.32, 0.4), "#8a5a35", 0, 0.16, 0);
      add(new Cone(0.46, 0.2, 4), "#475569", 0, 0.42, 0).rotation.y = Math.PI / 4;
      for (const x of [-0.12, 0.12]) add(new Cyl(0.08, 0.09, 0.16, 8), "#f5f5f4", x + 0.3, 0.08, 0.26);
      break;
    case "blocks":
      add(new Box(0.24, 0.24, 0.24), "#ec4899", -0.14, 0.12, 0);
      add(new Box(0.24, 0.24, 0.24), "#38bdf8", 0.14, 0.12, 0.04);
      add(new Box(0.24, 0.24, 0.24), "#8b5cf6", 0, 0.36, 0.02);
      add(new Box(0.08, 0.5, 0.08), "#f97316", 0.34, 0.25, -0.12);
      break;
  }
  return g;
}
