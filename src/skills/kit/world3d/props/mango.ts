import type { Group } from "three";

/**
 * A ripe mango hanging from its stem: longer than wide, with the curved tip
 * that tells it from an apple, orange below and a pink blush on its shoulder.
 * Its origin is the middle of the fruit; `radius` is half its width.
 */
export function buildMango(three: typeof import("three"), radius: number, colors = { flesh: "#f98f4e", blush: "#ea5578", leaf: "#7cc35e", stem: "#6b4a2d" }): Group {
  const root = new three.Group();
  const skin = new three.SphereGeometry(radius, 22, 16);
  const at = skin.attributes.position;
  const paint = new Float32Array(at.count * 3);
  const flesh = new three.Color(colors.flesh);
  const blush = new three.Color(colors.blush);
  const mix = new three.Color();
  for (let i = 0; i < at.count; i++) {
    const x = at.getX(i) / radius;
    const y = at.getY(i) / radius;
    const low = Math.max(0, -y);
    // Taper to the tip and bend it to one side.
    at.setXYZ(i, radius * (x * (1 - low * 0.28) + low * low * 0.34), radius * y * 1.3, (at.getZ(i) * (1 - low * 0.28)) * 0.88);
    mix.copy(flesh).lerp(blush, three.MathUtils.smoothstep(y * 0.8 - x * 0.55, -0.15, 0.85));
    mix.toArray(paint, i * 3);
  }
  skin.setAttribute("color", new three.BufferAttribute(paint, 3));
  skin.computeVertexNormals();
  const add = (geometry: import("three").BufferGeometry, material: import("three").MeshStandardMaterial, x = 0, y = 0) => {
    const mesh = new three.Mesh(geometry, material);
    mesh.position.set(x, y, 0);
    mesh.castShadow = true;
    root.add(mesh);
    return mesh;
  };
  add(skin, new three.MeshStandardMaterial({ vertexColors: true, roughness: 0.5 }));
  add(new three.CylinderGeometry(radius * 0.07, radius * 0.07, radius * 0.6, 5), new three.MeshStandardMaterial({ color: colors.stem }), 0, radius * 1.5);
  const leaf = add(new three.ConeGeometry(radius * 0.28, radius * 1.1, 6), new three.MeshStandardMaterial({ color: colors.leaf, roughness: 0.8 }), radius * 0.5, radius * 1.55);
  leaf.rotation.z = -1.25;
  leaf.scale.z = 0.35;
  return root;
}
