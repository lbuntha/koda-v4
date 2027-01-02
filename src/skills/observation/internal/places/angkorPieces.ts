import type { Object3D } from "three";
import type { Outdoor } from "../../../kit/world3d/scenery";
import { stand } from "../../../kit/world3d/hunt";

/** The parts Angkor is built from, shared by the small courtyard and the big place to walk in. */
type Three = typeof import("three");
export const SAND = ["#d3b79c", "#c6a78b", "#e0c7ad", "#b89a81"] as const;
export const sand = (i: number) => SAND[i % SAND.length];

/** One lotus-bud tower. */
export function buildTower(three: Three, add: Outdoor["add"], root: Object3D, x: number, z: number, s: number, y = 0): Object3D {
  const { BoxGeometry, ConeGeometry, CylinderGeometry, Group } = three;
  const tower = stand(root, new Group(), x, z, s);
  tower.position.y = y;
  add(tower, new BoxGeometry(1.25, 0.95, 1.25), sand(1), 0, 0.47, 0);
  add(tower, new BoxGeometry(0.42, 0.68, 0.06), "#5d4a44", 0, 0.38, 0.64);
  for (let i = 0; i < 8; i++) {
    const r = 0.74 * Math.sin(Math.PI * (0.5 + (i / 8) * 0.46)) + 0.04;
    add(tower, new CylinderGeometry(r * 0.9, r, 0.25, 12), sand(i), 0, 1.06 + i * 0.25, 0).rotation.y = i * 0.26;
    for (let k = 0; k < 8 && i < 7; k++) {
      const a = (k / 8) * Math.PI * 2;
      add(tower, new ConeGeometry(0.075, 0.2, 4), sand(i + 1), Math.cos(a) * r, 1.24 + i * 0.25, Math.sin(a) * r).castShadow = false;
    }
  }
  add(tower, new ConeGeometry(0.1, 0.4, 8), sand(2), 0, 3.2, 0);
  return tower;
}

/** Five of them on stepped terraces. */
export function buildTemple(three: Three, add: Outdoor["add"], root: Object3D, x: number, z: number): Object3D {
  const { BoxGeometry, Group } = three;
  const temple = stand(root, new Group(), x, z);
  [[10.5, 0], [8.8, 0.6], [7, 1.2]].forEach(([w, y], i) => {
    add(temple, new BoxGeometry(w, 0.6, 3.4 - i * 0.5), sand(i), 0, y + 0.3, 0);
    add(temple, new BoxGeometry(w + 0.18, 0.1, 3.5 - i * 0.5), sand(i + 2), 0, y + 0.6, 0);
  });
  for (const [tx, y, tz, s] of [[0, 1.8, 0, 1.3], [-2.3, 1.8, 0.1, 0.95], [2.3, 1.8, 0.1, 0.95], [-4.1, 1.2, 0.4, 0.72], [4.1, 1.2, 0.4, 0.72]]) buildTower(three, add, temple, tx, tz, s, y);
  return temple;
}

/** The pale old tree whose roots run over the stones. */
export function buildGiant(three: Three, add: Outdoor["add"], root: Object3D, x: number, z: number): Object3D {
  const { CylinderGeometry, Group } = three;
  const giant = stand(root, new Group(), x, z);
  add(giant, new CylinderGeometry(0.42, 0.75, 6, 10), "#d4c3b0", 0, 3, 0);
  for (let i = 0; i < 9; i++) {
    const turn = -0.5 + i * 0.44;
    const reach = 1.6 + ((i * 7) % 5) * 0.25;
    const path = [[0.3, 1.9], [0.55, 0.95], [reach * 0.65, 0.3], [reach, 0.02]].map(([r, y], k) => new three.Vector3(Math.cos(turn + k * 0.09) * r, y, Math.sin(turn + k * 0.09) * r));
    add(giant, new three.TubeGeometry(new three.CatmullRomCurve3(path), 14, 0.14, 7), i % 2 ? "#cbb9a5" : "#dccdbb");
  }
  return giant;
}

/** Sugar palms: [x, z, how tall]. */
export function plantPalms(three: Three, add: Outdoor["add"], root: Object3D, spots: readonly (readonly [number, number, number])[]): void {
  const { ConeGeometry, CylinderGeometry } = three;
  for (const [x, z, h] of spots) {
    add(root, new CylinderGeometry(0.09, 0.15, h, 8), "#8b7262", x, h / 2, z);
    for (let i = 0; i < 15; i++) {
      const leaf = new ConeGeometry(0.17, 1.15, 4);
      leaf.scale(1, 1, 0.2);
      leaf.translate(0, 0.55, 0);
      add(root, leaf, i % 2 ? "#3f8f52" : "#5dab58", x, h, z).rotation.set(0, i * 2.4, 0.35 + (i % 5) * 0.42, "YXZ");
    }
  }
}
