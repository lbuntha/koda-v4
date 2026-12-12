import type { Group, Object3D } from "three";
import type { Outdoor } from "../scenery";
import type { Vec3 } from "../physics";

/** A tree big enough to hang things on: where its trunk stands and its crown's centre and size. */
export interface TreeSpec {
  x: number;
  z: number;
  /** Height of the crown's centre. */
  crownY: number;
  /** Half the crown's width. It is a little lower than wide, and flatter front to back. */
  radius: number;
}

export const CROWN_HEIGHT = 0.85;
export const CROWN_DEPTH = 0.6;

/** A spot on the front of the crown, `dx`, `dy` from its centre: where a fruit hangs in plain view. */
export function crownFront(tree: TreeSpec, dx: number, dy: number, out = 0.12): Vec3 {
  const inside = 1 - (dx / tree.radius) ** 2 - (dy / (tree.radius * CROWN_HEIGHT)) ** 2;
  return { x: tree.x + dx, y: tree.crownY + dy, z: tree.z + tree.radius * CROWN_DEPTH * Math.sqrt(Math.max(0, inside)) + out };
}

/** A round leafy tree. `crown` turns around the top of the trunk, so it sways and shakes by itself. */
export function buildFruitTree(three: typeof import("three"), add: Outdoor["add"], tree: TreeSpec, colors = { leaf: "#4f9a3f", light: "#63ad4c", trunk: "#8a5d3b" }): { root: Group; crown: Group } {
  const { radius: r } = tree;
  const root = new three.Group();
  root.position.set(tree.x, 0, tree.z);
  add(root, new three.CylinderGeometry(0.16 * r, 0.24 * r, tree.crownY, 8), colors.trunk, 0, tree.crownY / 2);
  const crown = new three.Group();
  crown.position.y = tree.crownY - r * CROWN_HEIGHT;
  root.add(crown);
  const cy = r * CROWN_HEIGHT;
  add(crown, new three.SphereGeometry(r, 16, 12), colors.leaf, 0, cy).scale.set(1, CROWN_HEIGHT, CROWN_DEPTH);
  // Bumps round the edge, kept behind the front so they never hide a fruit.
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * Math.PI * 2 + 0.3;
    add(crown, new three.SphereGeometry(r * 0.4, 9, 7), i % 2 ? colors.light : colors.leaf, Math.cos(a) * r * 0.74, cy + Math.sin(a) * r * 0.6, -r * 0.18);
  }
  return { root, crown };
}

/** A clump of leaves that half hides what is behind it. */
export function buildLeafClump(three: typeof import("three"), add: Outdoor["add"], size = 0.24): Object3D {
  const clump = new three.Group();
  for (const [x, y, s] of [[-0.55, 0.1, 0.8], [0.3, 0.35, 1], [0.1, -0.45, 0.7]] as const) {
    add(clump, new three.SphereGeometry(size * s, 8, 6), s === 1 ? "#63ad4c" : "#4f9a3f", x * size, y * size).scale.z = 0.5;
  }
  return clump;
}
