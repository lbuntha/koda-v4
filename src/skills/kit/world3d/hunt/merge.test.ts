import * as three from "three";
import { describe, expect, it } from "vitest";
import { buildAnimal } from "./animals";
import { mergeStill } from "./merge";
import { THING_KINDS } from "./types";

const meshes = (root: three.Object3D) => {
  const list: three.Mesh[] = [];
  root.traverse((node) => void ((node as three.Mesh).isMesh && list.push(node as three.Mesh)));
  return list;
};

describe("mergeStill", () => {
  it.each(THING_KINDS)("draws a %s in a few steps, the same size", (kind) => {
    const node = buildAnimal(three, { kind });
    const before = new three.Box3().setFromObject(node, true);
    const many = meshes(node).length;
    mergeStill(three, node);
    const after = new three.Box3().setFromObject(node, true);
    expect(meshes(node).length).toBeLessThan(Math.min(5, many));
    expect(after.min.distanceTo(before.min)).toBeLessThan(1e-4);
    expect(after.max.distanceTo(before.max)).toBeLessThan(1e-4);
  });

  it("leaves what moves, and what is see-through, alone", () => {
    const root = new three.Group();
    const paint = new three.MeshStandardMaterial();
    const shape = () => new three.Mesh(new three.BoxGeometry(), paint);
    const moving = new three.Group().add(shape(), shape());
    const glass = new three.Mesh(new three.BoxGeometry(), new three.MeshStandardMaterial({ transparent: true }));
    root.add(shape(), shape(), moving, glass);
    mergeStill(three, root, new Set([moving]));
    expect(root.children).toContain(moving);
    expect(moving.children).toHaveLength(2);
    expect(root.children).toContain(glass);
    expect(root.children).toHaveLength(3);
  });
});
