import * as three from "three";
import { describe, expect, it } from "vitest";
import { buildCritter } from "./critter";
import { buildSeesaw, tipAngle } from "./seesaw";

const add = (parent: three.Object3D, geometry: three.BufferGeometry, color: string, x = 0, y = 0, z = 0) => {
  const mesh = new three.Mesh(geometry, new three.MeshStandardMaterial({ color }));
  mesh.position.set(x, y, z);
  parent.add(mesh);
  return mesh;
};

describe("the seesaw", () => {
  it("goes down on the side with more, and stays level when they are the same", () => {
    const seesaw = buildSeesaw(three, add);
    const height = (box: three.Object3D) => {
      seesaw.root.updateMatrixWorld(true);
      return box.getWorldPosition(new three.Vector3()).y;
    };
    for (const [left, right, down] of [[6, 4, "left"], [3, 7, "right"], [5, 5, null]] as const) {
      seesaw.plank.rotation.z = tipAngle(left, right);
      const gap = height(seesaw.left) - height(seesaw.right);
      if (down === null) expect(gap).toBeCloseTo(0);
      else expect(gap < -0.5 ? "left" : gap > 0.5 ? "right" : "unclear").toBe(down);
      expect(Math.min(height(seesaw.left), height(seesaw.right))).toBeGreaterThan(0.1);
    }
  });

  it("seats up to eight in a box without two in one place", () => {
    const { seats } = buildSeesaw(three, add);
    for (let n = 1; n <= 8; n++) {
      const spots = seats(n);
      expect(spots).toHaveLength(n);
      for (const s of spots) expect(Math.abs(s.x)).toBeLessThan(0.7);
      for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) expect(Math.hypot(spots[i].x - spots[j].x, spots[i].z - spots[j].z)).toBeGreaterThan(0.38);
    }
  });
});

describe("critters", () => {
  it("are all the same size, whatever their team's colour, and stand on the ground", () => {
    const box = (scarf: string) => new three.Box3().setFromObject(buildCritter(three, add, { scarf }).root);
    const a = box("#e0567f");
    const b = box("#2f9bd0");
    expect(a.max.y).toBeCloseTo(b.max.y);
    expect(a.min.y).toBeGreaterThan(-0.05);
    expect(a.min.y).toBeLessThan(0.05);
  });
});
