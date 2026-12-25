import * as three from "three";
import { expect, it } from "vitest";
import { gardenTrees, plantTrees, treeFor, treeShape, TREE_KINDS } from "./trees";

it.each(TREE_KINDS)("%s stands on the ground, about three tall, light enough for a phone", (kind) => {
  const shape = treeShape(three, kind);
  shape.computeBoundingBox();
  const { min, max } = shape.boundingBox!;
  expect(min.y).toBeGreaterThan(-0.12);
  expect(max.y).toBeGreaterThan(2.4);
  expect(max.y).toBeLessThan(3.7);
  expect(shape.getAttribute("position").count / 3).toBeLessThan(800);
  for (const name of ["position", "normal", "color"]) expect([...shape.getAttribute(name).array].every(Number.isFinite)).toBe(true);
});

it("draws all trees of a kind in one go", () => {
  const wood = new three.Group();
  const meshes = plantTrees(three, wood, [{ x: 0, z: 0, s: 1, kind: "pine" }, { x: 3, z: 0, s: 1, kind: "pine" }, { x: 6, z: 0, s: 1, kind: "flower" }]);
  expect(meshes.map((m) => [m.name, m.count])).toEqual([["trees:pine", 2], ["trees:flower", 1]]);
  expect(wood.children).toHaveLength(2);
});

it("draws a garden's few trees as one shape, each on its own spot", () => {
  const garden = new three.Group();
  const { geometry } = gardenTrees(three, garden, [{ x: -4, z: 0, s: 1, kind: "birch" }, { x: 5, z: 2, s: 1.2, kind: "autumn" }]);
  geometry.computeBoundingBox();
  expect(garden.children).toHaveLength(1);
  expect(geometry.boundingBox!.min.x).toBeLessThan(-4);
  expect(geometry.boundingBox!.max.x).toBeGreaterThan(5);
});

it("mixes every kind near the child, and mostly pines far off", () => {
  const many = (far: boolean) => Array.from({ length: 100 }, (_, i) => treeFor(i / 100, far));
  expect(new Set(many(false))).toEqual(new Set(TREE_KINDS));
  expect(many(true).filter((k) => k === "pine").length).toBeGreaterThan(60);
});
