import { createWater } from "../../../kit/world3d/effects/water";
import { plantTrees, type TreeKindId, type TreeSpot } from "../../../kit/world3d/props/trees";
import { createCovers, stand, type HuntScenery } from "../../../kit/world3d/hunt";

const ROCK = ["#a3adb1", "#8f9aa0", "#b4bcbf", "#87929a"] as const;
const FAR: readonly TreeKindId[] = ["leafy", "birch", "pine", "leafy", "flower"];
/** The same wood every visit: a small spread from the index, no dice. */
const spread = (i: number, k: number) => ((i * 37 + k * 53) % 17) / 17;

/** A clearing in the jungle: tall trees, a stream, sunbeams and butterflies. */
export const jungle: HuntScenery = ({ three, scene, motion, motions }, { root, add }) => {
  const { CircleGeometry, CylinderGeometry, DodecahedronGeometry, Group, Mesh, MeshBasicMaterial, MeshStandardMaterial, SphereGeometry } = three;
  scene.background = new three.Color("#bfe9ee");
  scene.fog = new three.Fog("#cfeee6", 11, 27);

  const wood: TreeSpot[] = Array.from({ length: 17 }, (_, i) => ({ kind: FAR[i % 5], x: -11 + i * 1.4 + spread(i, 1), z: -6.2 - spread(i, 2) * 3.5, s: 1.35 + spread(i, 3) * 0.9 }));
  wood.push({ kind: "leafy", x: -4.6, z: -3.6, s: 1.25 }, { kind: "blossom", x: 4.9, z: -3.9, s: 1.2 }, { kind: "birch", x: -5.9, z: -1.2, s: 1.4 }, { kind: "leafy", x: 7.4, z: -1.6, s: 1.25 });
  plantTrees(three, root, wood);

  /* The stream, and stones along its bank. */
  const bed = new three.Shape();
  bed.moveTo(1.4, -9);
  bed.bezierCurveTo(1.6, -5, 4.2, -4.2, 2.9, -1.6);
  bed.bezierCurveTo(2.4, -0.3, 4.4, 1.2, 4.6, 4);
  bed.lineTo(7.4, 4);
  bed.bezierCurveTo(7, 1.4, 4.9, 0.3, 4.9, -1.3);
  bed.bezierCurveTo(5.3, -3.6, 3.6, -5, 3.4, -9);
  const stream = new Mesh(new three.ShapeGeometry(bed, 24), new MeshStandardMaterial({ color: "#4cc3d9", roughness: 0.15, side: three.DoubleSide }));
  stream.rotation.x = Math.PI / 2;
  stream.position.y = 0.02;
  stream.receiveShadow = true;
  root.add(stream);
  const water = createWater(three, root, 0.03, motion);
  water.idle({ minX: 3.2, maxX: 4.6, minZ: -3, maxZ: 2 }, 1.1);
  for (let i = 0; i < 15; i++) {
    const z = -5.5 + (i / 14) * 8.5;
    add(root, new DodecahedronGeometry(0.16 + spread(i, 4) * 0.17, 0), i % 3 ? "#9fa8ad" : "#b9bfbf", 2.75 + Math.sin(z * 0.75 + 2.3) * 0.45 + (z > 0 ? z * 0.32 : 0), 0.05, z);
  }

  /* The worn ground, flowers and mushrooms round it. */
  const ground = add(root, new CircleGeometry(1, 40), "#d9a877", 0, 0.012, 1.1);
  ground.rotation.x = -Math.PI / 2;
  ground.scale.set(2.5, 1.9, 1);
  ground.castShadow = false;
  for (let i = 0; i < 30; i++) {
    const a = spread(i, 5) * Math.PI * 2 + i;
    const r = 3 + spread(i, 6) * 2.4;
    const [x, z] = [Math.cos(a) * r, 0.6 + Math.sin(a) * r * 0.8];
    if (x > 2.4) continue;
    add(root, new CylinderGeometry(0.012, 0.016, 0.24, 4), "#4c9a48", x, 0.12, z);
    for (let k = 0; k < 5; k++) add(root, new SphereGeometry(0.05, 6, 5), ["#f27aa6", "#ffffff", "#b48af0", "#ef6f5e"][i % 4], x + Math.cos(k * 1.257) * 0.055, 0.25, z + Math.sin(k * 1.257) * 0.055).castShadow = false;
  }
  for (const [x, z, s] of [[-2.35, 0.25, 1], [-2.6, 0.55, 0.7], [2.2, 0.9, 0.8]]) {
    add(root, new CylinderGeometry(0.05 * s, 0.07 * s, 0.22 * s, 8), "#fbeee0", x, 0.11 * s, z);
    add(root, new SphereGeometry(0.17 * s, 14, 8, 0, Math.PI * 2, 0, 1.6), "#d9483b", x, 0.2 * s, z);
  }

  /* Sunbeams. */
  for (const [x, w] of [[-2.6, 0.5], [-0.9, 0.35], [1.7, 0.45]]) {
    const beam = new Mesh(new CylinderGeometry(w * 0.35, w * 1.5, 9, 20, 1, true), new MeshBasicMaterial({ color: "#fff6f2", transparent: true, opacity: 0.1, depthWrite: false, side: three.DoubleSide }));
    beam.position.set(x, 3.6, -3.4);
    beam.rotation.z = -0.38;
    root.add(beam);
  }
  /* Butterflies. */
  for (const [x, y, z, color] of [[-2.1, 1.7, 0.4, "#8a63d8"], [2.1, 2.2, -0.6, "#ef6fa4"]] as const) {
    const butterfly = new Group();
    for (const side of [-1, 1]) {
      const wing = add(butterfly, new CircleGeometry(0.11, 12), color, side * 0.09);
      wing.material = new MeshStandardMaterial({ color, side: three.DoubleSide });
      wing.scale.y = 1.3;
      motions.add(wing, { motion: "flutter" });
    }
    butterfly.position.set(x, y, z);
    butterfly.rotation.x = -0.5;
    root.add(butterfly);
    motions.add(butterfly, { motion: "bob", amount: 0.18, speed: 1.1 });
  }

  /* Where friends can hide. */
  const covers = createCovers(three, add);
  const log = stand(root, covers.log(), -1.1, 1.3, 1, -0.2);
  const rocks = stand(root, covers.blocks(ROCK), 1.25, 1.3);
  const stump = stand(root, covers.stump(), 1.6, -0.5, 1.5);
  const bush = stand(root, covers.bush(), -1.5, -0.55, 1.05);
  const thicket = stand(root, covers.bush(), 0.42, -0.75);
  for (const plant of [bush, thicket]) motions.add(plant, { motion: "sway", amount: 0.02, speed: 1 });
  const trunk = stand(root, new Group(), 0.95, -2.1);
  const [tree] = plantTrees(three, trunk, [{ x: 0, z: 0, s: 1.5, kind: "leafy" }]);
  for (const [x, z, s] of [[-2.9, 1.6, 1.1], [-3.4, -0.5, 1.3], [-2.5, -2, 1], [2.45, 1.9, 0.9], [-3.9, 2.6, 1.4], [3.1, 3, 1]]) stand(root, covers.fern(), x, z, s);

  return {
    nooks: [
      { id: "log", cover: log, edge: { x: -0.42, y: 0.05, z: 1.2 }, way: "right", room: { h: 0.72 } },
      { id: "rocks", cover: rocks, edge: { x: 0.72, y: 0.03, z: 0.85 }, way: "left" },
      { id: "stump", cover: stump, edge: { x: 1.6, y: 0.96, z: -0.5 }, way: "up", room: { w: 1.02, d: 1.08 } },
      { id: "bush", cover: bush, edge: { x: -1.5, y: 0.03, z: -0.75 }, way: "behind" },
      { id: "thicket", cover: thicket, edge: { x: 0.42, y: 0.03, z: -0.95 }, way: "behind" },
      { id: "tree", cover: tree, edge: { x: 1.18, y: 0.02, z: -2.5 }, way: "right" },
    ],
    koda: { x: -0.5, z: -0.35 },
    solids: [{ x: -1.55, z: 1.2, r: 0.42 }, { x: -0.7, z: 1.35, r: 0.42 }, { x: 1.05, z: 1.3, r: 0.3 }, { x: 1.5, z: 1.3, r: 0.3 }, { x: 1.6, z: -0.5, r: 0.68 }, { x: -1.5, z: -0.55, r: 0.45 }, { x: 0.42, z: -0.75, r: 0.42 }],
    area: { left: -2.7, right: 2.4, back: -1.7, front: 1.75 },
    camera: { at: { x: 0, y: 3.5, z: 7.8 }, look: { x: 0, y: 1.45, z: 0 }, fov: 43 },
    update: (dt) => water.update(dt),
  };
};
