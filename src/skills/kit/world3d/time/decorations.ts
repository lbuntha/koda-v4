import type * as THREE from "three";

/**
 * SC10-03 · Holiday decorations for a 3D place. A kit tool: an event's `look`
 * names a recipe here, and any place hangs it round a spot it chooses (the
 * City's plaza first). New looks are one more recipe line, no place changes.
 * Colours follow the house palette (no yellow).
 */

type Recipe =
  | { kind: "bunting"; colors: string[] }
  | { kind: "lights"; colors: string[] }
  | { kind: "balloons"; colors: string[] }
  | { kind: "tree"; colors: string[] }
  | { kind: "props"; colors: string[] };

export const DECORATIONS: Record<string, Recipe> = {
  flags: { kind: "bunting", colors: ["#7c3aed", "#e11d48", "#0ea5e9", "#10b981"] },
  lanterns: { kind: "lights", colors: ["#f472b6", "#a78bfa", "#fb7185"] },
  candles: { kind: "lights", colors: ["#f5f3ff", "#e0e7ff"] },
  boats: { kind: "props", colors: ["#7c3aed", "#0ea5e9", "#e11d48"] },
  balloons: { kind: "balloons", colors: ["#e11d48", "#8b5cf6", "#0ea5e9", "#10b981"] },
  fireworks: { kind: "lights", colors: ["#f472b6", "#38bdf8", "#a78bfa", "#34d399"] },
  tree: { kind: "tree", colors: ["#15803d", "#e11d48", "#38bdf8", "#f5f3ff"] },
  pumpkins: { kind: "props", colors: ["#ea580c", "#c2410c"] },
  eggs: { kind: "props", colors: ["#f9a8d4", "#a5b4fc", "#86efac", "#7dd3fc"] },
  harvest: { kind: "props", colors: ["#9a3412", "#dc2626", "#65a30d"] },
};

/** Builds one look round a spot (x, z, radius r); null for a look with no recipe. */
export function buildDecoration(three: typeof THREE, look: string, around: { x: number; z: number; r: number }): THREE.Group | null {
  const recipe = DECORATIONS[look];
  if (!recipe) return null;
  const group = new three.Group();
  group.name = `decor-${look}`;
  const mat = (color: string, glow = false) =>
    new three.MeshStandardMaterial({ color, roughness: 0.7, flatShading: true, ...(glow ? { emissive: color, emissiveIntensity: 0.8 } : {}) });
  const ring = (count: number, radius: number) =>
    Array.from({ length: count }, (_, i) => {
      const a = (i / count) * Math.PI * 2;
      return { x: around.x + Math.cos(a) * radius, z: around.z + Math.sin(a) * radius, a };
    });
  const add = (geometry: THREE.BufferGeometry, color: string, x: number, y: number, z: number, glow = false) => {
    const mesh = new three.Mesh(geometry, mat(color, glow));
    mesh.position.set(x, y, z);
    group.add(mesh);
    return mesh;
  };
  const c = (i: number) => recipe.colors[i % recipe.colors.length];
  const r = around.r + 1.5;

  switch (recipe.kind) {
    case "bunting": {
      /* Little triangle flags in a ring over the spot. */
      ring(28, r).forEach(({ x, z, a }, i) => {
        const flag = add(new three.ConeGeometry(0.22, 0.45, 3), c(i), x, 3.1, z);
        flag.rotation.set(Math.PI, a, 0);
      });
      break;
    }
    case "lights":
      ring(20, r).forEach(({ x, z }, i) => add(new three.SphereGeometry(0.18, 8, 6), c(i), x, 2.9 + (i % 2) * 0.25, z, true));
      break;
    case "balloons":
      ring(10, r).forEach(({ x, z }, i) => {
        add(new three.SphereGeometry(0.35, 10, 8), c(i), x, 2.6 + (i % 3) * 0.3, z);
        add(new three.CylinderGeometry(0.01, 0.01, 1.6, 4), "#64748b", x, 1.6 + (i % 3) * 0.3, z);
      });
      break;
    case "tree": {
      add(new three.CylinderGeometry(0.2, 0.25, 1, 8), "#7c2d12", around.x, 0.5, around.z + r);
      add(new three.ConeGeometry(1.3, 2.6, 8), c(0), around.x, 2.2, around.z + r);
      ring(12, 0.9).forEach(({ x, z }, i) => add(new three.SphereGeometry(0.1, 6, 4), c(1 + (i % 3)), x, 1.6 + (i % 4) * 0.35, z + r, true));
      break;
    }
    case "props":
      ring(8, r).forEach(({ x, z }, i) => add(new three.SphereGeometry(0.3, 8, 6), c(i), x, 0.3, z));
      break;
  }
  return group;
}
