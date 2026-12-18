import type { Matrix4, Group, Object3D, BufferGeometry, Mesh, MeshStandardMaterial } from "three";
import type { PlaceContext } from "../../skills/kit/world3d/World3D";
import { cityPlaces } from "./places";
import type { CityLayout } from "./cityLayout";

/** A small seeded random, so the trees stand in the same spots every time. */
export function seeded(seed: number) {
  let s = seed;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

export type CityKit = ReturnType<typeof cityKit>;

export function cityKit(ctx: PlaceContext, root: Group, layout: CityLayout) {
  const { three } = ctx;
  const materials = new Map<string, MeshStandardMaterial>();
  const mat = (color: string, glow = false) => {
    const key = `${color}|${glow}`;
    let m = materials.get(key);
    if (!m) {
      m = new three.MeshStandardMaterial({ color, roughness: 0.78, flatShading: true, ...(glow ? { emissive: color, emissiveIntensity: 0.6 } : {}) });
      materials.set(key, m);
    }
    return m;
  };
  const add = (parent: Object3D, geometry: BufferGeometry, color: string, x = 0, y = 0, z = 0, opts: { glow?: boolean; shadow?: boolean } = {}): Mesh => {
    const mesh = new three.Mesh(geometry, mat(color, opts.glow));
    mesh.position.set(x, y, z);
    mesh.castShadow = opts.shadow ?? true;
    mesh.receiveShadow = true;
    parent.add(mesh);
    return mesh;
  };
  const group = (x: number, y: number, z: number, parent: Object3D = root): Group => {
    const g = new three.Group();
    g.position.set(x, y, z);
    parent.add(g);
    return g;
  };

  function instances(geometry: BufferGeometry, color: string, transforms: readonly Matrix4[], glow = false) {
    const mesh = new three.InstancedMesh(geometry, mat(color, glow), transforms.length);
    transforms.forEach((transform, i) => mesh.setMatrixAt(i, transform));
    mesh.receiveShadow = true;
    root.add(mesh);
    return mesh;
  }

  return { instances, ...ctx, ...cityPlaces(layout), root, group, add, mat };
}
