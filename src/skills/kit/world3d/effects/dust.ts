import type { Object3D } from "three";

export interface Dust {
  /** A puff at a spot on the ground; strength 0..1 sets size and count. */
  puff(x: number, y: number, z: number, strength: number): void;
  update(dt: number): void;
  dispose(): void;
}

const POOL = 28;
const LIFE = 0.55;

/**
 * Little dust puffs where feet hit the ground: soft spheres that drift out,
 * rise a touch, grow and fade. A fixed pool, so a long run never allocates.
 */
export function createDust(three: typeof import("three"), parent: Object3D, color = "#e9dcc4"): Dust {
  const geometry = new three.SphereGeometry(0.09, 7, 5);
  const bits = Array.from({ length: POOL }, () => {
    const material = new three.MeshStandardMaterial({ color, roughness: 1, transparent: true, opacity: 0, depthWrite: false });
    const mesh = new three.Mesh(geometry, material);
    mesh.visible = false;
    parent.add(mesh);
    return { mesh, material, age: LIFE, vx: 0, vy: 0, vz: 0, size: 1 };
  });
  let next = 0;
  return {
    puff(x, y, z, strength) {
      const count = 2 + Math.round(strength * 4);
      for (let i = 0; i < count; i++) {
        const b = bits[next];
        next = (next + 1) % POOL;
        const angle = Math.random() * Math.PI * 2;
        const out = 0.35 + Math.random() * 0.6 * (0.5 + strength);
        b.age = 0;
        b.vx = Math.cos(angle) * out;
        b.vz = Math.sin(angle) * out;
        b.vy = 0.25 + Math.random() * 0.35;
        b.size = 0.6 + strength * 0.9;
        b.mesh.position.set(x + b.vx * 0.12, y + 0.04, z + b.vz * 0.12);
        b.mesh.visible = true;
      }
    },
    update(dt) {
      for (const b of bits) {
        if (b.age >= LIFE) continue;
        b.age += dt;
        const k = Math.min(1, b.age / LIFE);
        b.vx *= 1 - dt * 3.5;
        b.vz *= 1 - dt * 3.5;
        b.vy *= 1 - dt * 2.5;
        b.mesh.position.x += b.vx * dt;
        b.mesh.position.y += b.vy * dt;
        b.mesh.position.z += b.vz * dt;
        b.mesh.scale.setScalar(b.size * (0.6 + k * 1.1));
        b.material.opacity = 0.55 * (1 - k) * (1 - k);
        if (k >= 1) b.mesh.visible = false;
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
