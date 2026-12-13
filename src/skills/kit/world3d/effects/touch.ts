import type { Object3D } from "three";

export interface TouchRipple {
  /** A ring on the ground where the child touched: it spreads out and fades. `strong` for a tap that did something. */
  ripple(at: { x: number; y: number; z: number }, strong?: boolean): void;
  update(dt: number): void;
  dispose(): void;
}

const POOL = 6;
const LIFE = 0.55;

/**
 * Touch feedback on the ground: two soft rings that spread from the finger and
 * fade, the second a beat later, so every tap answers "I felt that". A fixed
 * pool, flat on the ground, drawn over it (no z-fighting with floors or roads).
 */
export function createTouchRipple(three: typeof import("three"), parent: Object3D, color = "#c4b5fd"): TouchRipple {
  const geometry = new three.RingGeometry(0.62, 1, 40);
  geometry.rotateX(-Math.PI / 2);
  const rings = Array.from({ length: POOL }, () => {
    const material = new three.MeshBasicMaterial({ color, transparent: true, opacity: 0, depthWrite: false });
    const mesh = new three.Mesh(geometry, material);
    mesh.visible = false;
    mesh.renderOrder = 5;
    parent.add(mesh);
    return { mesh, material, age: LIFE, delay: 0, size: 1 };
  });
  let next = 0;
  const start = (at: { x: number; y: number; z: number }, delay: number, size: number) => {
    const r = rings[next];
    next = (next + 1) % POOL;
    r.age = -delay;
    r.size = size;
    r.mesh.position.set(at.x, at.y + 0.03, at.z);
    r.mesh.scale.setScalar(0.01);
    r.mesh.visible = false;
  };
  return {
    ripple(at, strong = true) {
      start(at, 0, strong ? 0.7 : 0.45);
      if (strong) start(at, 0.12, 0.45);
    },
    update(dt) {
      for (const r of rings) {
        if (r.age >= LIFE) continue;
        r.age += dt;
        if (r.age < 0) continue;
        const k = Math.min(1, r.age / LIFE);
        const ease = 1 - (1 - k) * (1 - k) * (1 - k);
        r.mesh.visible = k < 1;
        r.mesh.scale.setScalar(0.08 + ease * r.size);
        r.material.opacity = 0.85 * (1 - k);
      }
    },
    dispose() {
      geometry.dispose();
      for (const r of rings) {
        r.material.dispose();
        r.mesh.removeFromParent();
      }
    },
  };
}
