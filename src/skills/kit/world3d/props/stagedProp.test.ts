import * as three from "three";
import { expect, it } from "vitest";
import { stagedProp } from "./stagedProp";

function build() {
  const root = new three.Group();
  const leaf = new three.MeshStandardMaterial({ color: "#22c55e" });
  const mesh = new three.Mesh(new three.BoxGeometry(1, 1, 1), leaf);
  root.add(mesh);
  const dots = { next: new three.MeshBasicMaterial(), pending: new three.MeshBasicMaterial() };
  const prop = stagedProp(three, root, [{ contour: [[0, 0], [1, 0], [1, 1]], z: 0 }], dots);
  return { root, mesh, leaf, prop };
}

it("a thirsty prop droops and fades, on its own material copy", () => {
  const { root, mesh, leaf, prop } = build();
  prop.thirst(true, false);
  expect(root.scale.y).toBeLessThan(1);
  expect(mesh.material).not.toBe(leaf);
  expect((mesh.material as three.MeshStandardMaterial).color.getHexString()).not.toBe(leaf.color.getHexString());
  expect(leaf.color.getHexString()).toBe("22c55e");
});

it("perks up with one bounce and ends exactly as it was", () => {
  const { root, mesh, leaf, prop } = build();
  prop.thirst(true, false);
  prop.thirst(false, true);
  let peak = 0;
  for (let i = 0; i < 120; i++) { prop.update(1 / 60); peak = Math.max(peak, root.scale.y); }
  expect(peak).toBeGreaterThan(1);
  expect(root.scale.y).toBeCloseTo(1, 5);
  expect(root.rotation.z).toBeCloseTo(0, 5);
  expect((mesh.material as three.MeshStandardMaterial).color.getHexString()).toBe(leaf.color.getHexString());
});

it("reduced motion jumps straight back with no bounce", () => {
  const { root, prop } = build();
  prop.thirst(true, false);
  prop.thirst(false, false);
  expect(root.scale.y).toBe(1);
  prop.update(1 / 60);
  expect(root.scale.y).toBe(1);
});
