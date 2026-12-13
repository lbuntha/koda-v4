import * as three from "three";
import { describe, expect, it } from "vitest";
import { createTouchRipple } from "./touch";

describe("touch ripple", () => {
  it("spreads a ring from the touch, fades it out, and frees it", () => {
    const parent = new three.Group();
    const touch = createTouchRipple(three, parent);
    touch.ripple({ x: 2, y: 0, z: -1 });
    touch.update(0.1);
    const shown = parent.children.filter((c) => c.visible);
    expect(shown.length).toBe(1);
    expect(shown[0].position.x).toBe(2);
    const small = shown[0].scale.x;
    touch.update(0.2);
    expect(shown[0].scale.x).toBeGreaterThan(small);
    expect(parent.children.filter((c) => c.visible).length).toBe(2); // the second ring, a beat later
    for (let i = 0; i < 20; i++) touch.update(0.05);
    expect(parent.children.some((c) => c.visible)).toBe(false);
    touch.dispose();
    expect(parent.children.length).toBe(0);
  });

  it("a weak tap (nothing happened) makes one smaller ring", () => {
    const parent = new three.Group();
    const touch = createTouchRipple(three, parent);
    touch.ripple({ x: 0, y: 0, z: 0 }, false);
    touch.update(0.3);
    expect(parent.children.filter((c) => c.visible).length).toBe(1);
  });
});
