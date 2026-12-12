import type { Object3D } from "three";
import { GRAVITY } from "../physics";

export interface Water {
  /** A ring spreading out on the surface at (x, z): `size` how far, `life` how long (s). */
  ripple(x: number, z: number, size?: number, life?: number): void;
  /** Droplets thrown up from (x, z) that fall back in with a ring: something landing in water. */
  splash(x: number, z: number, strength?: number): void;
  /** A slow ring now and then somewhere inside the area, so still water looks alive. */
  idle(area: { minX: number; maxX: number; minZ: number; maxZ: number }, every?: number): void;
  update(dt: number): void;
  dispose(): void;
}

const RINGS = 12;
const DROPS = 24;

/**
 * Rings and splashes on water at height `surface`. Fixed pools (no allocation
 * while playing); under reduced motion nothing is drawn.
 */
export function createWater(three: typeof import("three"), parent: Object3D, surface: number, motion: boolean): Water {
  const ringGeo = new three.TorusGeometry(1, 0.035, 6, 32);
  const rings = Array.from({ length: RINGS }, () => {
    const material = new three.MeshBasicMaterial({ color: "#ffffff", transparent: true, opacity: 0, depthWrite: false });
    const mesh = new three.Mesh(ringGeo, material);
    mesh.rotation.x = Math.PI / 2;
    mesh.visible = false;
    parent.add(mesh);
    return { mesh, material, age: 1, life: 1, size: 1 };
  });
  const dropGeo = new three.SphereGeometry(0.035, 6, 4);
  const dropMat = new three.MeshStandardMaterial({ color: "#e0f2fe", roughness: 0.2, transparent: true, opacity: 0.9 });
  const drops = Array.from({ length: DROPS }, () => {
    const mesh = new three.Mesh(dropGeo, dropMat);
    mesh.visible = false;
    parent.add(mesh);
    return { mesh, live: false, vx: 0, vy: 0, vz: 0 };
  });
  let nextRing = 0;
  let nextDrop = 0;
  let idleArea: { minX: number; maxX: number; minZ: number; maxZ: number } | null = null;
  let idleEvery = 1.8;
  let idleIn = 1;

  const ripple = (x: number, z: number, size = 0.6, life = 1.2) => {
    if (!motion) return;
    const r = rings[nextRing];
    nextRing = (nextRing + 1) % RINGS;
    r.age = 0;
    r.life = life;
    r.size = size;
    r.mesh.position.set(x, surface + 0.01, z);
    r.mesh.scale.setScalar(0.2);
    r.mesh.visible = true;
  };

  return {
    ripple,
    splash(x, z, strength = 0.6) {
      if (!motion) return;
      ripple(x, z, 0.5 + strength * 0.5, 0.8);
      const count = 4 + Math.round(strength * 6);
      for (let i = 0; i < count; i++) {
        const d = drops[nextDrop];
        nextDrop = (nextDrop + 1) % DROPS;
        const a = Math.random() * Math.PI * 2;
        const out = 0.3 + Math.random() * 0.5 * strength;
        d.live = true;
        d.vx = Math.cos(a) * out;
        d.vz = Math.sin(a) * out;
        d.vy = 1.2 + Math.random() * 1.2 * strength;
        d.mesh.position.set(x, surface + 0.02, z);
        d.mesh.visible = true;
      }
    },
    idle(area, every = 1.8) {
      idleArea = area;
      idleEvery = every;
    },
    update(dt) {
      if (!motion) return;
      for (const r of rings) {
        if (r.age >= r.life) continue;
        r.age += dt;
        const k = Math.min(1, r.age / r.life);
        r.mesh.scale.setScalar(0.25 + k * r.size);
        r.material.opacity = 0.8 * (1 - k);
        if (k >= 1) r.mesh.visible = false;
      }
      for (const d of drops) {
        if (!d.live) continue;
        d.vy -= GRAVITY * dt;
        d.mesh.position.x += d.vx * dt;
        d.mesh.position.y += d.vy * dt;
        d.mesh.position.z += d.vz * dt;
        if (d.mesh.position.y <= surface && d.vy < 0) {
          d.live = false;
          d.mesh.visible = false;
          ripple(d.mesh.position.x, d.mesh.position.z, 0.15, 0.45);
        }
      }
      if (idleArea) {
        idleIn -= dt;
        if (idleIn <= 0) {
          idleIn = idleEvery * (0.7 + Math.random() * 0.6);
          const { minX, maxX, minZ, maxZ } = idleArea;
          ripple(minX + Math.random() * (maxX - minX), minZ + Math.random() * (maxZ - minZ), 0.6, 2.2);
        }
      }
    },
    dispose() {
      for (const r of rings) {
        parent.remove(r.mesh);
        r.material.dispose();
      }
      for (const d of drops) parent.remove(d.mesh);
      ringGeo.dispose();
      dropGeo.dispose();
      dropMat.dispose();
    },
  };
}
