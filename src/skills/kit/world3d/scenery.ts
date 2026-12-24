import type { BufferGeometry, Group, Mesh, MeshStandardMaterial, Object3D } from "three";
import type { Motions } from "./motion/motions";

/**
 * The shared outdoor world every Math Visual Kit place stands in: sky, sun with
 * soft shadows, a meadow, trees, bushes with flowers, drifting clouds. A place
 * only adds what is its own (a pond, an orchard, a hen house) in the clear
 * middle (|x| < 4.5, −3 < z < 3), so all places feel like one world.
 */
export interface Outdoor {
  root: Group;
  /** Solid shapes made with the kit's materials, cast and receive shadows. */
  add(parent: Object3D, geometry: BufferGeometry, color: string, x?: number, y?: number, z?: number): Mesh;
  update(dt: number, clock: number): void;
}

/** `motions`: the place's motions (ctx.motions); the clouds drift and float with them. */
export function buildOutdoor(three: typeof import("three"), scene: import("three").Scene, motions: Motions): Outdoor {
  const { Group: GroupCtor, Mesh: MeshCtor, MeshStandardMaterial: Standard, SphereGeometry, CylinderGeometry, ConeGeometry, Color } = three;
  const root = new GroupCtor();
  scene.add(root);
  scene.background = new Color("#a9dcf5");
  scene.fog = new three.Fog("#cdeaf6", 16, 34);

  root.add(new three.HemisphereLight("#eaf7ff", "#6a8f4e", 1.25));
  const sun = new three.DirectionalLight("#fff3df", 2.1);
  sun.position.set(5, 10, 6);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024);
  Object.assign(sun.shadow.camera, { left: -9, right: 9, top: 9, bottom: -9, near: 1, far: 30 });
  sun.shadow.bias = -0.0008;
  sun.shadow.radius = 4;
  root.add(sun);

  const materials = new Map<string, MeshStandardMaterial>();
  const add: Outdoor["add"] = (parent, geometry, color, x = 0, y = 0, z = 0) => {
    let material = materials.get(color);
    if (!material) {
      material = new Standard({ color, roughness: 0.82, flatShading: true });
      materials.set(color, material);
    }
    const mesh = new MeshCtor(geometry, material);
    mesh.position.set(x, y, z);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    parent.add(mesh);
    return mesh;
  };

  /* Meadow with gentle hills at the back, so the world has a horizon. */
  const ground = add(root, new CylinderGeometry(24, 24, 0.4, 48), "#8cc765", 0, -0.2, -2);
  ground.castShadow = false;
  for (const [x, z, r, c] of [[-9, -12, 5, "#7fbb5c"], [2, -15, 7, "#86c162"], [11, -11, 5.5, "#7ab657"]] as const) {
    add(root, new SphereGeometry(r, 20, 12), c, x, -r * 0.62, z).castShadow = false;
  }

  const tree = (x: number, z: number, s: number, round: boolean) => {
    const t = new GroupCtor();
    t.position.set(x, 0, z);
    t.scale.setScalar(s);
    add(t, new CylinderGeometry(0.15, 0.22, 1.3, 7), "#8a5d3b", 0, 0.65);
    if (round) {
      add(t, new SphereGeometry(0.85, 10, 8), "#5aa646", 0, 1.8);
      add(t, new SphereGeometry(0.6, 9, 7), "#6cb854", 0.45, 2.25, 0.15);
      add(t, new SphereGeometry(0.55, 9, 7), "#4f9a3f", -0.4, 2.1, -0.1);
    } else {
      add(t, new ConeGeometry(0.85, 1.5, 8), "#3f8a4a", 0, 1.7);
      add(t, new ConeGeometry(0.65, 1.2, 8), "#4c9a55", 0, 2.4);
    }
    root.add(t);
  };
  tree(-6.2, -4.4, 1.25, true);
  tree(-7.4, -1.2, 1.0, false);
  tree(6.0, -4.0, 1.1, true);
  tree(7.2, -0.8, 1.15, false);
  tree(-2.6, -6.4, 0.95, false);
  tree(3.4, -6.8, 1.3, true);
  tree(-8.5, 2.4, 1.1, true);
  tree(8.6, 2.8, 0.95, true);

  for (const [x, z, c] of [[-5.0, -2.6, "#f07aa8"], [5.0, -2.3, "#a77ee8"], [-5.6, 2.0, "#f07aa8"], [5.4, 1.8, "#58b8ea"], [-1.2, -4.4, "#f2f2f2"]] as const) {
    add(root, new SphereGeometry(0.45, 10, 8), "#6fb450", x, 0.22, z).scale.set(1.4, 0.85, 1.1);
    for (const [dx, dz] of [[0.2, 0.3], [-0.3, 0.2], [0.05, -0.25]] as const) add(root, new SphereGeometry(0.09, 6, 5), c, x + dx, 0.55, z + dz);
  }

  addClouds(three, root, motions, add, [[-7, 7, -10], [1, 8, -13], [9, 6.6, -11]], [-16, 16]);

  return {
    root,
    add,
    // Everything here moves with the kit's motions now; kept so places need not change.
    update() {},
  };
}

/**
 * Clouds that drift across the sky and come round again. `spots`: where each
 * starts (x, y, z, and how big); `wrap`: how far left and right they travel.
 */
export function addClouds(three: typeof import("three"), root: Object3D, motions: Motions, add: Outdoor["add"], spots: readonly (readonly [number, number, number, number?])[], wrap: [number, number]): void {
  spots.forEach(([x, y, z, size = 1], i) => {
    const cloud = new three.Group();
    cloud.position.set(x, y, z);
    cloud.scale.setScalar(size);
    for (const [dx, r] of [[0, 1], [1, 0.75], [-1, 0.7], [0.35, 0.85]] as const) add(cloud, new three.SphereGeometry(r, 10, 8), "#ffffff", dx, 0, dx * 0.2).castShadow = false;
    root.add(cloud);
    motions.add(cloud, { motion: "drift", along: "x", speed: 0.18 + (i % 4) * 0.06, wrap });
    motions.add(cloud, { motion: "bob", amount: 0.25, speed: 0.3 });
  });
}
