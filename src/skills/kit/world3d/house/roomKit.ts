import type { BufferGeometry, Group, Mesh, MeshStandardMaterial, Object3D } from "three";
import type { Motions } from "../motion/motions";

/** What a room lends a piece (furniture, a window, a book) to draw itself with. */
export interface RoomKit {
  three: typeof import("three");
  motion: boolean;
  motions: Motions;
  add(parent: Object3D, geometry: BufferGeometry, color: string, x?: number, y?: number, z?: number, opts?: { rough?: number; metal?: number; glow?: string; shadow?: boolean }): Mesh;
  group(x: number, y: number, z: number, parent?: Object3D): Group;
}

/** A room's kit: shapes of the same look share one material, so a full room stays light on a phone. */
export function createRoomKit(three: typeof import("three"), root: Object3D, motion: boolean, motions: Motions): RoomKit {
  const materials = new Map<string, MeshStandardMaterial>();
  return {
    three,
    motion,
    motions,
    add(parent, geometry, color, x = 0, y = 0, z = 0, opts = {}) {
      const key = `${color}|${opts.rough ?? 0.78}|${opts.metal ?? 0}|${opts.glow ?? ""}`;
      let material = materials.get(key);
      if (!material) {
        material = new three.MeshStandardMaterial({ color, roughness: opts.rough ?? 0.78, metalness: opts.metal ?? 0, ...(opts.glow ? { emissive: opts.glow, emissiveIntensity: 0.9 } : {}) });
        materials.set(key, material);
      }
      const mesh = new three.Mesh(geometry, material);
      mesh.position.set(x, y, z);
      mesh.castShadow = opts.shadow ?? true;
      mesh.receiveShadow = true;
      parent.add(mesh);
      return mesh;
    },
    group(x, y, z, parent = root) {
      const g = new three.Group();
      g.position.set(x, y, z);
      parent.add(g);
      return g;
    },
  };
}
