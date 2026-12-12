import type { Mesh, MeshStandardMaterial } from "three";

/** A fat, shiny star standing up and facing +z, about 0.8 wide. Origin in its middle. Violet: Koda's stars are never yellow. */
export function buildStar(three: typeof import("three"), colors = { face: "#8b5cf6", glow: "#4c1d95" }): Mesh & { material: MeshStandardMaterial } {
  const shape = new three.Shape();
  for (let i = 0; i < 10; i++) {
    const r = i % 2 ? 0.2 : 0.4;
    const a = (i / 10) * Math.PI * 2 + Math.PI / 2;
    if (i === 0) shape.moveTo(Math.cos(a) * r, Math.sin(a) * r);
    else shape.lineTo(Math.cos(a) * r, Math.sin(a) * r);
  }
  shape.closePath();
  const geometry = new three.ExtrudeGeometry(shape, { depth: 0.12, bevelEnabled: true, bevelThickness: 0.04, bevelSize: 0.03, bevelSegments: 2 });
  geometry.translate(0, 0, -0.06);
  return new three.Mesh(geometry, new three.MeshStandardMaterial({ color: colors.face, emissive: colors.glow, emissiveIntensity: 0.35, roughness: 0.35, metalness: 0.25, transparent: true }));
}
