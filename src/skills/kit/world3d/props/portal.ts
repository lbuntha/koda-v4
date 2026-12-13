import type { Group, Mesh, MeshStandardMaterial, Object3D } from "three";
import type { Vec3 } from "../physics";
import type { Motions } from "../motion/motions";

export interface PortalSpec {
  /** The glow colour. Never yellow. */
  tone: string;
  /** Ring radius. */
  radius?: number;
}

/**
 * A portal to another world: a standing ring on a round base, glowing in the
 * middle with a slow swirl and sparks around it. It faces +z. `charge()` brightens
 * it as Koda comes near; `swallow()` is the flash of light that takes Koda in.
 * Put a world's sign in `portal.icon` (it floats in the ring and turns).
 */
export interface Portal {
  root: Group;
  /** Hang the world's sign here (a plus for Math, an atom for Science). */
  icon: Group;
  /** Glow up: Koda is about to go in. */
  charge(): void;
  /** The burst of light that takes Koda in; resolves when it is at its brightest. */
  swallow(): Promise<void>;
  /** Back to its quiet glow. */
  rest(): void;
  /** Where to stand `distance` in front of the ring, in `space` (default the portal's parent). */
  front(distance: number, space?: Object3D): Vec3;
  update(dt: number): void;
}

export function buildPortal(three: typeof import("three"), motions: Motions, spec: PortalSpec, motion = true): Portal {
  const { tone, radius = 0.72 } = spec;
  const glow = (color: string, opacity = 1): MeshStandardMaterial =>
    new three.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: 0.85, transparent: opacity < 1, opacity, roughness: 0.4 });
  const solid = (color: string) => new three.MeshStandardMaterial({ color, roughness: 0.7 });
  const mesh = (parent: Object3D, geometry: import("three").BufferGeometry, material: MeshStandardMaterial, x = 0, y = 0, z = 0): Mesh => {
    const m = new three.Mesh(geometry, material);
    m.position.set(x, y, z);
    m.castShadow = true;
    m.receiveShadow = true;
    parent.add(m);
    return m;
  };

  const root = new three.Group();
  root.name = "portal";
  mesh(root, new three.CylinderGeometry(radius * 1.18, radius * 1.3, 0.2, 28), solid("#e0e7ff"), 0, 0.1);
  mesh(root, new three.CylinderGeometry(radius, radius, 0.04, 28), solid(tone), 0, 0.21);
  const ring = new three.Group();
  ring.position.y = radius + 0.43;
  root.add(ring);
  const rim = mesh(ring, new three.TorusGeometry(radius, 0.09, 12, 40), glow(tone));
  const innerMaterial = glow(tone, 0.55);
  const inner = mesh(ring, new three.CircleGeometry(radius * 0.89, 40), innerMaterial);
  inner.castShadow = false;
  const swirl = mesh(ring, new three.TorusGeometry(radius * 0.58, 0.03, 6, 32, Math.PI * 1.4), glow("#ffffff", 0.85), 0, 0, 0.02);
  const flashMaterial = glow("#ffffff", 0);
  const flash = mesh(ring, new three.TorusGeometry(radius * 0.5, 0.06, 8, 40), flashMaterial, 0, 0, 0.05);
  flash.castShadow = false;
  const icon = new three.Group();
  icon.position.set(0, ring.position.y, 0.12);
  root.add(icon);
  if (motion) {
    motions.add(inner, { motion: "breathe", amount: 0.05, speed: 1.1 });
    motions.add(icon, { motion: "spin", speed: 0.7, axis: "y" });
  }
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    const spark = mesh(root, new three.SphereGeometry(0.045, 8, 6), glow(i % 2 ? "#ffffff" : tone), Math.cos(a) * radius * 1.3, 0.4 + (i % 3) * 0.45, Math.sin(a) * radius * 0.5);
    if (motion) motions.add(spark, { motion: "bob", amount: 0.12, speed: 1 + i * 0.15 }, { phase: i });
  }

  /* Energy: 0 quiet, 1 charged; the burst runs 0 → 1 once. */
  let energy = 0;
  let want = 0;
  let burst = -1;
  let burstDone: (() => void) | null = null;
  const draw = () => {
    innerMaterial.opacity = 0.55 + energy * 0.35;
    innerMaterial.emissiveIntensity = 0.85 + energy * 1.2;
    (rim.material as MeshStandardMaterial).emissiveIntensity = 0.85 + energy * 0.9;
    if (burst >= 0) {
      const k = Math.min(1, burst);
      flash.scale.setScalar(1 + k * 3.2);
      flashMaterial.opacity = 1 - k;
    } else flashMaterial.opacity = 0;
  };

  const spot = (distance: number, space?: Object3D): Vec3 => {
    const v = new three.Vector3(0, 0, distance);
    root.updateWorldMatrix(true, false);
    root.localToWorld(v);
    const into = space ?? root.parent;
    if (into) {
      into.updateWorldMatrix(true, false);
      into.worldToLocal(v);
    }
    return { x: v.x, y: 0, z: v.z };
  };

  return {
    root,
    icon,
    charge: () => void (want = 1),
    rest: () => {
      want = 0;
      burst = -1;
    },
    swallow() {
      want = 1;
      if (!motion) return Promise.resolve();
      burst = 0;
      return new Promise<void>((done) => (burstDone = done));
    },
    front: spot,
    update(dt) {
      if (!motion) return;
      energy += (want - energy) * Math.min(1, dt * 4);
      swirl.rotation.z -= dt * (1.4 + energy * 6);
      if (burst >= 0) {
        burst += dt / 0.55;
        if (burst >= 0.45 && burstDone) {
          const done = burstDone;
          burstDone = null;
          done();
        }
        if (burst >= 1) burst = -1;
      }
      draw();
    },
  };
}
