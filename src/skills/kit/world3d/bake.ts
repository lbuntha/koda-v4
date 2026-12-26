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
    part.applyMatrix4(back.clone().multiply(mesh.matrixWorld));
    const material = mesh.material as MeshStandardMaterial;
    const { r, g, b } = material.color;
    const tint = material.vertexColors && from.getAttribute("color");
    const count = part.attributes.position.count;
    const paint = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      paint.set(tint ? [r * tint.getX(i), g * tint.getY(i), b * tint.getZ(i)] : [r, g, b], i * 3);
    }
    if (from !== mesh.geometry) from.dispose();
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

/**
 * A lighter copy of a baked shape, for when it is small on screen: corners of
 * one colour that lie within `cell` of each other become one corner. Numbers
 * only in the loop: this runs on the phone, tens of thousands of times a model.
 */
export function coarsen(from: BufferGeometry, cell: number): BufferGeometry {
  const at = from.getAttribute("position").array, up = from.getAttribute("normal").array, paint = from.getAttribute("color").array;
  const total = from.getAttribute("position").count;
  const ROOM = 2048; // cells each way: a Koda is under a hundred
  const colours = new Map<string, number>();
  let last = -1;
  const colourOf = (i: number) => {
    if (last >= 0 && paint[i] === paint[last] && paint[i + 1] === paint[last + 1] && paint[i + 2] === paint[last + 2]) return colour;
    last = i;
    const key = `${paint[i].toFixed(3)},${paint[i + 1].toFixed(3)},${paint[i + 2].toFixed(3)}`;
    if (!colours.has(key)) colours.set(key, colours.size);
    return colours.get(key)!;
  };
  let colour = 0;
  const corners = new Map<number, number>();
  /** Which joined corner each old corner became. */
  const became = new Uint32Array(total);
  const place: number[] = [], normal: number[] = [], paints: number[] = [], joined: number[] = [];
  for (let v = 0; v < total; v++) {
    const i = v * 3;
    colour = colourOf(i);
    const key = (((Math.round(at[i] / cell) + ROOM / 2) * ROOM + Math.round(at[i + 1] / cell) + ROOM / 2) * ROOM + Math.round(at[i + 2] / cell) + ROOM / 2) * 256 + colour;
    let n = corners.get(key);
    if (n === undefined) {
      n = joined.length;
      corners.set(key, n);
      joined.push(0);
      place.push(0, 0, 0);
      normal.push(0, 0, 0);
      paints.push(paint[i], paint[i + 1], paint[i + 2]);
    }
    became[v] = n;
    joined[n]++;
    for (let k = 0; k < 3; k++) {
      place[n * 3 + k] += at[i + k];
      normal[n * 3 + k] += up[i + k];
    }
  }
  for (let n = 0; n < joined.length; n++) {
    const i = n * 3;
    const long = Math.hypot(normal[i], normal[i + 1], normal[i + 2]) || 1;
    for (let k = 0; k < 3; k++) {
      place[i + k] /= joined[n];
      normal[i + k] /= long;
    }
  }
  const index: number[] = [];
  const seen = new Set<number>();
  const count = from.index?.count ?? total;
  for (let i = 0; i < count; i += 3) {
    let a = became[from.index?.getX(i) ?? i], b = became[from.index?.getX(i + 1) ?? i + 1], c = became[from.index?.getX(i + 2) ?? i + 2];
    if (a === b || b === c || c === a) continue;
    /* Two little faces that became one are drawn once. */
    while (a > b || a > c) [a, b, c] = [b, c, a];
    const face = (a * 65536 + b) * 65536 + c;
    if (seen.has(face)) continue;
    seen.add(face);
    index.push(a, b, c);
  }
  const to = new BufferGeometry();
  to.setAttribute("position", new BufferAttribute(new Float32Array(place), 3));
  to.setAttribute("normal", new BufferAttribute(new Float32Array(normal), 3));
  to.setAttribute("color", new BufferAttribute(new Float32Array(paints), 3));
  to.setIndex(index);
  return to;
}
