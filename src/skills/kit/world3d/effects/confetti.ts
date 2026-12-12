import type { Object3D } from "three";
import type { Vec3 } from "../physics";
import { burstConfetti, CONFETTI_COLORS, stepConfetti, type ConfettiBit } from "./verdictMath";

export interface Confetti {
  /** Throw a burst up and out from a point. */
  burst(at: Vec3): void;
  update(dt: number): void;
  dispose(): void;
}

/** Paper confetti that flutters down under gravity. A fixed pool: a new burst reuses the oldest pieces. */
export function createConfetti(three: typeof import("three"), parent: Object3D, perBurst = 44, bursts = 1): Confetti {
  const paper = new three.PlaneGeometry(0.07, 0.11);
  const pieces = Array.from({ length: perBurst * bursts }, () => {
    const material = new three.MeshBasicMaterial({ side: three.DoubleSide, transparent: true });
    const mesh = new three.Mesh(paper, material);
    mesh.visible = false;
    parent.add(mesh);
    return { mesh, material };
  });
  const flying: ConfettiBit[][] = Array.from({ length: bursts }, () => []);
  let next = 0;
  return {
    burst(at) {
      const slot = next;
      next = (next + 1) % bursts;
      flying[slot] = burstConfetti(at, perBurst);
      flying[slot].forEach((b, i) => pieces[slot * perBurst + i].material.color.set(CONFETTI_COLORS[b.color]));
    },
    update(dt) {
      flying.forEach((bits, slot) => {
        if (!bits.length) return;
        stepConfetti(bits, dt);
        let alive = false;
        bits.forEach((b, i) => {
          const { mesh, material } = pieces[slot * perBurst + i];
          mesh.position.set(b.x, b.y, b.z);
          mesh.rotation.set(b.angle, b.angle * 0.7, b.angle * 0.3);
          material.opacity = b.opacity;
          mesh.visible = b.opacity > 0;
          alive ||= b.opacity > 0;
        });
        if (!alive) flying[slot] = [];
      });
    },
    dispose() {
      for (const p of pieces) {
        parent.remove(p.mesh);
        p.material.dispose();
      }
      paper.dispose();
    },
  };
}
