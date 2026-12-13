import { describe, expect, it } from "vitest";
import { pushOut } from "./solids";

describe("solids", () => {
  it("leaves a free spot alone", () => {
    expect(pushOut({ x: 5, z: 5 }, 0.3, [{ x: 0, z: 0, r: 1 }])).toEqual({ x: 5, z: 5, hit: false });
  });
  it("keeps a body out of a circle", () => {
    const p = pushOut({ x: 0.5, z: 0 }, 0.3, [{ x: 0, z: 0, r: 1 }]);
    expect(p.hit).toBe(true);
    expect(p.x).toBeCloseTo(1.3, 5);
  });
  it("keeps a body out of a box, sliding out of the nearest side", () => {
    const bed = { x: 0, z: 0, w: 1, d: 2 };
    const p = pushOut({ x: 0.4, z: 0.2 }, 0.25, [bed]);
    expect(p.x).toBeCloseTo(0.75, 5);
    expect(p.z).toBeCloseTo(0.2, 5);
    const corner = pushOut({ x: 0.6, z: 1.1 }, 0.25, [bed]);
    expect(Math.hypot(corner.x - 0.5, corner.z - 1)).toBeCloseTo(0.25, 5);
  });
  it("never pushes a body on through a box: out the side it came in by", () => {
    const lab = { x: 0, z: 0, w: 6, d: 4 };
    // Squeezed in from the back (z < 0) and now past the middle: still goes back out the back.
    const p = pushOut({ x: 0.5, z: 0.3 }, 0.3, [lab], undefined, { x: 0.5, z: -2.2 });
    expect(p.z).toBeCloseTo(-2.3, 5);
  });

  it("slides round a post walked into head-on, instead of stopping dead", () => {
    const post = { x: 0, z: 0, r: 0.1 };
    let at = { x: 0, z: -1 };
    for (let i = 0; i < 60; i++) {
      const next = { x: at.x, z: at.z + 0.05 }; // straight at it
      at = pushOut(next, 0.3, [post], undefined, at);
    }
    expect(at.z).toBeGreaterThan(0.3); // got past it
  });

  it("settles walls after trees: a tree cannot push a body into a wall", () => {
    const wall = { x: 0, z: 0, w: 4, d: 2 };
    const tree = { x: 0, z: -1.6, r: 0.3 };
    const p = pushOut({ x: 0, z: -1.2 }, 0.3, [wall, tree], undefined, { x: 0, z: -1.4 });
    expect(p.z).toBeLessThanOrEqual(-1.3 + 1e-9); // out of the wall, whatever the tree does
  });

  it("turns a box with its yaw, like a group's rotation.y", () => {
    // A 4 x 0.4 wall along x, turned a quarter: it now runs along z.
    const wall = { x: 0, z: 0, w: 4, d: 0.4, yaw: Math.PI / 2 };
    expect(pushOut({ x: 0, z: 1.5 }, 0.2, [wall]).hit).toBe(true);
    expect(pushOut({ x: 1.5, z: 0 }, 0.2, [wall]).hit).toBe(false);
  });
  it("keeps a body inside the room's walls", () => {
    expect(pushOut({ x: 3, z: -2 }, 0.25, [], { left: -2, right: 2, back: -1, front: 3 })).toEqual({ x: 1.75, z: -0.75, hit: true });
  });
});
