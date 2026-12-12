import type { Object3D } from "three";
import type { Vec3 } from "../physics";

export interface Leaves {
  /** Shake `count` leaves loose around a spot; they flutter down and fade. */
  fall(at: Vec3, spread: number, count?: number): void;
  update(dt: number): void;
  dispose(): void;
}

const POOL = 30;
const LIFE = 1.6;

/** Leaves that flutter down from a shaken tree. A fixed pool, nothing allocated while playing. */
export function createLeaves(three: typeof import("three"), parent: Object3D, motion: boolean, colors = ["#6cb854", "#4f9a3f", "#8ac96a"]): Leaves {
  const geometry = new three.CircleGeometry(0.09, 5);
  geometry.scale(1, 0.55, 1);
  const bits = Array.from({ length: POOL }, (_, i) => {
    const material = new three.MeshStandardMaterial({ color: colors[i % colors.length], roughness: 0.9, side: three.DoubleSide, transparent: true });
    const mesh = new three.Mesh(geometry, material);
    mesh.visible = false;
    parent.add(mesh);
    return { mesh, material, age: LIFE, x: 0, z: 0, phase: i * 1.7 };
  });
  let next = 0;
  return {
    fall(at, spread, count = 10) {
      if (!motion) return;
      for (let i = 0; i < count; i++) {
        const b = bits[next];
        next = (next + 1) % POOL;
        b.age = -Math.random() * 0.25;
        b.x = at.x + (Math.random() * 2 - 1) * spread;
        b.z = at.z + Math.random() * 0.3;
        b.mesh.position.set(b.x, at.y + (Math.random() - 0.5) * spread, b.z);
        b.mesh.visible = true;
      }
    },
    update(dt) {
      for (const b of bits) {
        if (b.age >= LIFE) continue;
        b.age += dt;
        if (b.age < 0) continue;
        b.mesh.position.x = b.x + Math.sin(b.age * 5 + b.phase) * 0.18;
        b.mesh.position.y -= dt * 1.5;
        b.mesh.rotation.set(b.age * 4 + b.phase, b.age * 3, b.phase);
        b.material.opacity = Math.min(1, (LIFE - b.age) * 2.5);
        if (b.age >= LIFE) b.mesh.visible = false;
      }
    },
    dispose() {
      for (const b of bits) {
        parent.remove(b.mesh);
        b.material.dispose();
      }
      geometry.dispose();
    },
  };
}
