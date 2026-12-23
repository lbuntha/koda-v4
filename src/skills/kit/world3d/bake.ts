import { BufferAttribute, BufferGeometry, Mesh, MeshStandardMaterial, type Object3D } from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { disposeTree } from "./avatar/loadAvatar";

/**
 * Many small shapes → one mesh with its colours painted on, so a full shop is a
 * few dozen draws and not a thousand. The shapes given are used up.
 */
export function bake(root: Object3D, keep: (mesh: Mesh) => boolean = () => true): Mesh {
  root.updateMatrixWorld(true);
  const back = root.matrixWorld.clone().invert();
  const parts: BufferGeometry[] = [];
  root.traverseVisible((node) => {
    const mesh = node as Mesh;
    if (!mesh.isMesh || !keep(mesh)) return;
    const from = mesh.geometry.index ? mesh.geometry.toNonIndexed() : mesh.geometry;
    /* Plain numbers whatever the model was packed as; no textures, no face shapes. */
    const part = new BufferGeometry();
    for (const name of ["position", "normal"]) {
      const a = from.getAttribute(name);
      const flat = new Float32Array(a.count * 3);
      for (let i = 0; i < a.count; i++) flat.set([a.getX(i), a.getY(i), a.getZ(i)], i * 3);
      part.setAttribute(name, new BufferAttribute(flat, 3));
    }
    if (from !== mesh.geometry) from.dispose();
    part.applyMatrix4(back.clone().multiply(mesh.matrixWorld));
    const { r, g, b } = (mesh.material as MeshStandardMaterial).color;
    const count = part.attributes.position.count;
    const paint = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) paint.set([r, g, b], i * 3);
    part.setAttribute("color", new BufferAttribute(paint, 3));
    parts.push(part);
  });
  const geometry = mergeGeometries(parts);
  for (const part of parts) part.dispose();
  root.removeFromParent();
  disposeTree(root);
  const mesh = new Mesh(geometry, new MeshStandardMaterial({ vertexColors: true, roughness: 0.74 }));
  mesh.castShadow = true;
  return mesh;
}
