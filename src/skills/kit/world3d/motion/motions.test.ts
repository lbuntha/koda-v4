import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { createMotions } from "./motions";

const run = (m: ReturnType<typeof createMotions>, seconds: number) => {
  for (let i = 0; i < Math.round(seconds / 0.02); i++) m.update(0.02);
};

describe("createMotions", () => {
  it("moves an object around where it stood, and remove puts it back", () => {
    const m = createMotions(true);
    const reed = new THREE.Object3D();
    reed.position.set(2, 0, -1);
    m.add(reed, { motion: "bob", amount: 0.1 }, { phase: 0 });
    run(m, 0.4);
    expect(reed.position.y).not.toBe(0);
    expect(reed.position.x).toBe(2);
    m.remove(reed);
    expect(reed.position.y).toBe(0);
    expect(m.size).toBe(0);
  });

  it("can stop a motion and leave the object where it is", () => {
    const m = createMotions(true);
    const duck = new THREE.Object3D();
    m.add(duck, { motion: "bob", amount: 0.1 }, { phase: 0 });
    run(m, 0.4);
    const y = duck.position.y;
    m.remove(duck, true);
    run(m, 0.4);
    expect(duck.position.y).toBe(y);
  });

  it("stands still under reduced motion", () => {
    const m = createMotions(false);
    const duck = new THREE.Object3D();
    m.add(duck, { motion: "paddle" });
    run(m, 1);
    expect(duck.position.x).toBe(0);
    expect(duck.rotation.y).toBe(0);
  });

  it("pauses while held and carries on from the new spot without a jump", () => {
    const m = createMotions(true);
    const fish = new THREE.Object3D();
    m.add(fish, { motion: "wander", radius: 0.8 }, { phase: 1 });
    run(m, 0.7);
    const release = m.hold(fish);
    fish.position.set(5, 0, 5); // a reaction carried it off
    run(m, 0.5);
    expect(fish.position.x).toBe(5);
    release();
    m.update(0.0001);
    expect(fish.position.x).toBeCloseTo(5, 3);
    expect(fish.position.z).toBeCloseTo(5, 3);
    // …and it keeps wandering round the new place, not the old one.
    run(m, 20);
    expect(Math.hypot(fish.position.x - 5, fish.position.z - 5)).toBeLessThan(1.7);
  });

  it("counts holds: the motion waits for the last release", () => {
    const m = createMotions(true);
    const o = new THREE.Object3D();
    m.add(o, { motion: "bob", amount: 0.1 }, { phase: 0 });
    const a = m.hold(o);
    const b = m.hold(o);
    a();
    a(); // releasing twice is harmless
    run(m, 0.3);
    expect(o.position.y).toBe(0);
    b();
    run(m, 0.3);
    expect(o.position.y).not.toBe(0);
  });

  it("gives twinkling things their own material, so stars do not twinkle in step", () => {
    const m = createMotions(true);
    const shared = new THREE.MeshStandardMaterial({ emissive: "#ffffff", emissiveIntensity: 1 });
    const geo = new THREE.SphereGeometry(0.1);
    const a = new THREE.Mesh(geo, shared);
    const b = new THREE.Mesh(geo, shared);
    m.add(a, { motion: "twinkle" }, { phase: 0 });
    m.add(b, { motion: "twinkle" }, { phase: 2 });
    run(m, 0.5);
    const ia = (a.material as THREE.MeshStandardMaterial).emissiveIntensity;
    const ib = (b.material as THREE.MeshStandardMaterial).emissiveIntensity;
    expect(a.material).not.toBe(shared);
    expect(ia).not.toBeCloseTo(ib, 3);
    expect(shared.emissiveIntensity).toBe(1);
  });
});
