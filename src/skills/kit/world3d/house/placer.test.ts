import * as three from "three";
import { describe, expect, it } from "vitest";
import { createPlacer } from "./placer";

const places = [{ id: "a", at: { x: -2, z: 0 } }, { id: "b", at: { x: 2, z: 0 } }, { id: "home", at: { x: 0, z: 3 } }];

describe("dragging a thing to a place (small hands)", () => {
  it("follows the finger, is pulled over a place it nears, and lands in the nearest place wherever it is let go", () => {
    const scene = new three.Group();
    const placer = createPlacer(three, scene, { motion: true });
    const thing = new three.Group();
    thing.position.set(0, 0, 3);
    placer.begin(thing, places);
    expect(placer.active()).toBe(true);
    expect(placer.target()).toBe("home");

    placer.drag({ x: 1.4, z: 0.4 });
    for (let i = 0; i < 60; i++) placer.update(1 / 60);
    /* Within reach of b: pulled right over it, lifted. */
    expect(thing.position.x).toBeCloseTo(2, 1);
    expect(thing.position.z).toBeCloseTo(0, 1);
    expect(thing.position.y).toBeGreaterThan(0.3);
    expect(placer.target()).toBe("b");

    /* Let go far from everything, nearer a than the others: a, never "missed". */
    placer.drag({ x: -0.9, z: -1.5 });
    expect(placer.end()).toBe("a");
    expect(placer.active()).toBe(false);
  });

  it("a thing picked up and never dragged goes back where it was", () => {
    const placer = createPlacer(three, new three.Group(), { motion: false });
    const thing = new three.Group();
    thing.position.set(2, 0, 0);
    placer.begin(thing, places);
    expect(placer.end()).toBe("b");
  });
});
