import type { Object3D } from "three";
import { createWater } from "../../../kit/world3d/effects/water";
import { plantTrees } from "../../../kit/world3d/props/trees";
import { createCovers, stand, type HuntScenery } from "../../../kit/world3d/hunt";

const SAND = ["#d3b79c", "#c6a78b", "#e0c7ad", "#b89a81"] as const;
const sand = (i: number) => SAND[i % SAND.length];

/** A quiet courtyard at Angkor: towers, a pillared gallery, a lotus pond and the roots of a great tree. */
export const angkor: HuntScenery = ({ three, scene, motion, motions }, { root, add }) => {
  const { BoxGeometry, CircleGeometry, ConeGeometry, CylinderGeometry, Group, SphereGeometry } = three;
  scene.background = new three.Color("#bfe6f2");
  scene.fog = new three.Fog("#dff0ee", 13, 32);
  const box = (parent: Object3D, w: number, h: number, d: number, color: string, x: number, y: number, z: number) => add(parent, new BoxGeometry(w, h, d), color, x, y, z);

  /* Five lotus-bud towers on stepped terraces. */
  const temple = stand(root, new Group(), 0, -8.2);
  [[10.5, 0], [8.8, 0.6], [7, 1.2]].forEach(([w, y], i) => {
    box(temple, w, 0.6, 3.4 - i * 0.5, sand(i), 0, y + 0.3, 0);
    box(temple, w + 0.18, 0.1, 3.5 - i * 0.5, sand(i + 2), 0, y + 0.6, 0);
  });
  for (const [x, y, z, s] of [[0, 1.8, 0, 1.3], [-2.3, 1.8, 0.1, 0.95], [2.3, 1.8, 0.1, 0.95], [-4.1, 1.2, 0.4, 0.72], [4.1, 1.2, 0.4, 0.72]]) {
    const tower = stand(temple, new Group(), x, z, s);
    tower.position.y = y;
    box(tower, 1.25, 0.95, 1.25, sand(1), 0, 0.47, 0);
    box(tower, 0.42, 0.68, 0.06, "#5d4a44", 0, 0.38, 0.64);
    for (let i = 0; i < 8; i++) {
      const r = 0.74 * Math.sin(Math.PI * (0.5 + (i / 8) * 0.46)) + 0.04;
      add(tower, new CylinderGeometry(r * 0.9, r, 0.25, 12), sand(i), 0, 1.06 + i * 0.25, 0).rotation.y = i * 0.26;
      for (let k = 0; k < 8 && i < 7; k++) {
        const a = (k / 8) * Math.PI * 2;
        add(tower, new ConeGeometry(0.075, 0.2, 4), sand(i + 1), Math.cos(a) * r, 1.24 + i * 0.25, Math.sin(a) * r).castShadow = false;
      }
    }
    add(tower, new ConeGeometry(0.1, 0.4, 8), sand(2), 0, 3.2, 0);
  }

  /* The gallery across the middle: pillars, barred windows, a dark doorway. */
  const hall = stand(root, new Group(), 0, -2.6);
  box(hall, 9.4, 0.34, 1.5, sand(3), 0, 0.17, 0);
  for (const s of [-1, 1]) {
    box(hall, 3.5, 1.75, 0.3, sand(0), s * 2.75, 1.2, -0.3);
    for (let i = 0; i < 4; i++) {
      const x = s * (1.25 + i * 1.02);
      box(hall, 0.24, 1.6, 0.24, sand(2), x, 1.14, 0.45);
      box(hall, 0.36, 0.14, 0.36, sand(1), x, 1.98, 0.45);
    }
    for (let i = 0; i < 3; i++) {
      const x = s * (1.76 + i * 1.02);
      box(hall, 0.52, 0.84, 0.05, "#6b564d", x, 1.2, -0.13);
      for (const bar of [-0.15, 0, 0.15]) add(hall, new CylinderGeometry(0.035, 0.035, 0.82, 6), sand(2), x + bar, 1.2, -0.08);
    }
    const roof = add(hall, new CylinderGeometry(0.72, 0.72, 3.9, 12, 1, false, 0, Math.PI), "#a78269", s * 2.9, 2.02, 0.05);
    roof.rotation.z = Math.PI / 2;
    roof.scale.x = 0.75;
    box(hall, 0.34, 2.2, 0.7, sand(1), s * 0.72, 1.3, 0.1);
  }
  box(hall, 1.9, 0.3, 0.85, sand(2), 0, 2.5, 0.1);
  const gable = add(hall, new CylinderGeometry(0, 1.05, 0.95, 4, 1), sand(0), 0, 3.1, 0.1);
  gable.rotation.y = Math.PI / 4;
  gable.scale.z = 0.5;
  const door = box(hall, 1.2, 2, 0.04, "#4b3d45", 0, 1.3, -0.5);

  /* The paved way. */
  for (let r = 0; r < 7; r++) for (let c = -2; c <= 2; c++) {
    box(root, 0.74, 0.05, 0.74, ["#d9c2aa", "#cfb69c", "#e0cbb5"][(r * 2 + c + 6) % 3], c * 0.78 + (r % 2) * 0.1, 0.03, -1.5 + r * 0.8).castShadow = false;
  }

  /* The lotus pond. */
  const pond = add(root, new CircleGeometry(1.75, 32), "#58bcc9", 4, 0.04, 1.5);
  pond.rotation.x = -Math.PI / 2;
  pond.scale.y = 1.3;
  pond.castShadow = false;
  const water = createWater(three, root, 0.05, motion);
  water.idle({ minX: 3, maxX: 5, minZ: 0.4, maxZ: 2.6 }, 1.2);
  for (const [x, z] of [[3.1, 1], [4.3, 0.4], [3.5, 2.4], [4.7, 1.8]]) add(root, new CylinderGeometry(0.34, 0.34, 0.025, 18, 1, false, 0.3, 5.7), "#4ea35a", x, 0.07, z);
  for (const [x, z, s] of [[3.35, 1.35, 1], [4.5, 1.15, 1.15], [3.9, 2.7, 0.9]]) {
    const lotus = stand(root, new Group(), x, z, s);
    lotus.position.y = 0.05;
    for (let ring = 0; ring < 2; ring++) for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2 + ring * 0.39;
      const out = 0.15 - ring * 0.07;
      const petal = add(lotus, new SphereGeometry(0.13, 8, 6), ring ? "#ffc2da" : "#ee7fb0", Math.cos(a) * out, 0.16 + ring * 0.05, Math.sin(a) * out);
      petal.scale.set(0.55, 1.35, 0.3);
      petal.rotation.y = Math.PI / 2 - a;
    }
    motions.add(lotus, { motion: "bob", amount: 0.02, speed: 0.8 });
  }

  /* The great tree and its roots. */
  const giant = stand(root, new Group(), -4.2, -1.9);
  add(giant, new CylinderGeometry(0.42, 0.75, 6, 10), "#d4c3b0", 0, 3, 0);
  for (let i = 0; i < 9; i++) {
    const turn = -0.5 + i * 0.44;
    const reach = 1.6 + ((i * 7) % 5) * 0.25;
    const path = [[0.3, 1.9], [0.55, 0.95], [reach * 0.65, 0.3], [reach, 0.02]].map(([r, y], k) => new three.Vector3(Math.cos(turn + k * 0.09) * r, y, Math.sin(turn + k * 0.09) * r));
    add(giant, new three.TubeGeometry(new three.CatmullRomCurve3(path), 14, 0.14, 7), i % 2 ? "#cbb9a5" : "#dccdbb");
  }
  plantTrees(three, root, [[-7.4, -5, 1.9], [7.5, -5.2, 1.8], [-8.5, -1, 1.7], [8.6, -1.4, 1.6], [10, -8, 2]].map(([x, z, s]) => ({ x, z, s, kind: "leafy" as const })));
  /* Sugar palms. */
  for (const [x, z, h] of [[-5.9, -4.4, 5.2], [5.6, -3.9, 5.7], [6.6, -2.7, 4.6]]) {
    add(root, new CylinderGeometry(0.09, 0.15, h, 8), "#8b7262", x, h / 2, z);
    for (let i = 0; i < 15; i++) {
      const leaf = new ConeGeometry(0.17, 1.15, 4);
      leaf.scale(1, 1, 0.2);
      leaf.translate(0, 0.55, 0);
      add(root, leaf, i % 2 ? "#3f8f52" : "#5dab58", x, h, z).rotation.set(0, i * 2.4, 0.35 + (i % 5) * 0.42, "YXZ");
    }
  }

  /* Where friends can hide. */
  const covers = createCovers(three, add);
  const jar = stand(root, covers.jar(), -1.25, 1.15, 1.45);
  const pot = stand(root, covers.jar("#9a6a8a"), 1.65, -0.95, 1.45);
  const stones = stand(root, covers.blocks(SAND), 1.25, 1.2);
  const lantern = stand(root, covers.lantern(SAND), -1.62, -0.55);
  const bush = stand(root, covers.bush(), 0.5, -0.7);
  motions.add(bush, { motion: "sway", amount: 0.02, speed: 1 });
  stand(root, covers.jar(), 2.35, -1.25, 0.65);
  stand(root, covers.fern(), -2.9, 2.3);
  stand(root, covers.fern(), 2.55, 3.1, 0.8);

  return {
    nooks: [
      { id: "jar", cover: jar, edge: { x: -1.25, y: 1.2, z: 1.15 }, way: "up", room: { w: 1.02, d: 1.06 } },
      { id: "pot", cover: pot, edge: { x: 1.65, y: 1.2, z: -0.95 }, way: "up", room: { w: 1.02, d: 1.06 } },
      { id: "stones", cover: stones, edge: { x: 0.72, y: 0.05, z: 0.75 }, way: "left" },
      { id: "lantern", cover: lantern, edge: { x: -1.9, y: 0.05, z: -1 }, way: "left" },
      { id: "bush", cover: bush, edge: { x: 0.5, y: 0.05, z: -0.9 }, way: "behind" },
      { id: "door", cover: door, edge: { x: 0.55, y: 0.36, z: -2.95 }, way: "left" },
    ],
    koda: { x: -0.55, z: -0.35 },
    solids: [{ x: -1.25, z: 1.15, r: 0.62 }, { x: 1.65, z: -0.95, r: 0.62 }, { x: 1.05, z: 1.2, r: 0.3 }, { x: 1.5, z: 1.2, r: 0.3 }, { x: -1.62, z: -0.55, r: 0.36 }, { x: 0.5, z: -0.7, r: 0.42 }],
    area: { left: -2.7, right: 2.5, back: -1.5, front: 1.75 },
    camera: { at: { x: 0, y: 3.7, z: 8.2 }, look: { x: 0, y: 1.55, z: 0 }, fov: 43 },
    update: (dt) => water.update(dt),
  };
};
