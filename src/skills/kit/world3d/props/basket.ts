import type { Group, Object3D } from "three";
import type { Outdoor } from "../scenery";
import type { Vec3 } from "../physics";

export interface Basket {
  root: Group;
  /** Where the next things land inside: a mound, lowest first (local to `root`). */
  slots: readonly Vec3[];
  /** How much smaller things are drawn inside, so the mound fits. */
  packed: number;
  /** The cloth over the top: show it to ask "how many are inside?". */
  cover: Object3D;
}

/** A woven basket, about 1 wide, its origin in the middle of its floor. Holds a mound of ten. */
export function buildBasket(three: typeof import("three"), add: Outdoor["add"], colors = { straw: "#c08a55", band: "#9a6a3c", cloth: "#8b6ad8" }): Basket {
  const root = new three.Group();
  const wall = add(root, new three.CylinderGeometry(0.5, 0.38, 0.42, 16, 1, true), colors.straw, 0, 0.21);
  wall.material = new three.MeshStandardMaterial({ color: colors.straw, roughness: 0.9, side: three.DoubleSide, flatShading: true });
  add(root, new three.CylinderGeometry(0.38, 0.38, 0.04, 16), colors.band, 0, 0.02);
  for (const [y, r] of [[0.42, 0.5], [0.28, 0.46], [0.13, 0.42]] as const) {
    const band = add(root, new three.TorusGeometry(r, y === 0.42 ? 0.045 : 0.022, 6, 24), colors.band, 0, y);
    band.rotation.x = Math.PI / 2;
  }
  const ring = (n: number, r: number, y: number, turn: number) =>
    Array.from({ length: n }, (_, i) => ({ x: Math.cos((i / n) * Math.PI * 2 + turn) * r, y, z: Math.sin((i / n) * Math.PI * 2 + turn) * r }));
  const slots = [...ring(5, 0.25, 0.38, 1.2), ...ring(4, 0.17, 0.56, 0.8), { x: 0, y: 0.72, z: 0 }];
  const cover = new three.Group();
  cover.position.y = 0.4;
  add(cover, new three.SphereGeometry(0.56, 18, 8, 0, Math.PI * 2, 0, Math.PI / 2), colors.cloth).scale.y = 0.85;
  add(cover, new three.SphereGeometry(0.08, 10, 8), colors.cloth, 0, 0.5);
  cover.visible = false;
  root.add(cover);
  return { root, slots, packed: 0.6, cover };
}
