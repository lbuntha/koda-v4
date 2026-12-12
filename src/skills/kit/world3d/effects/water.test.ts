import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { createWater } from "./water";

const visible = (root: THREE.Object3D) => root.children.filter((c) => c.visible).length;

describe("createWater", () => {
  it("spreads a ring that fades and hides when its life is over", () => {
    const root = new THREE.Group();
    const water = createWater(THREE, root, 0.05, true);
    water.ripple(1, 2, 0.6, 1);
    expect(visible(root)).toBe(1);
    water.update(0.5);
    const ring = root.children.find((c) => c.visible)!;
    expect(ring.scale.x).toBeGreaterThan(0.25);
    water.update(0.6);
    expect(visible(root)).toBe(0);
  });

  it("throws droplets that fall back in with little rings, then all is still", () => {
    const root = new THREE.Group();
    const water = createWater(THREE, root, 0, true);
    water.splash(0, 0, 1);
    expect(visible(root)).toBeGreaterThan(5);
    for (let i = 0; i < 200; i++) water.update(0.016);
    expect(visible(root)).toBe(0);
  });

  it("never runs out: a pool that is reused", () => {
    const root = new THREE.Group();
    const water = createWater(THREE, root, 0, true);
    const before = root.children.length;
    for (let i = 0; i < 50; i++) water.splash(i * 0.1, 0, 1);
    expect(root.children.length).toBe(before);
  });

  it("draws nothing under reduced motion", () => {
    const root = new THREE.Group();
    const water = createWater(THREE, root, 0, false);
    water.splash(0, 0, 1);
    water.idle({ minX: -1, maxX: 1, minZ: -1, maxZ: 1 });
    for (let i = 0; i < 300; i++) water.update(0.016);
    expect(visible(root)).toBe(0);
  });
});
