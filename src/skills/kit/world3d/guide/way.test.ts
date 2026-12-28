import * as three from "three";
import { describe, expect, it } from "vitest";
import { createWayEye, placePin, wayArrow, wayWord, type Seen } from "./way";

const BOX = { width: 390, height: 700 };
const middle: Seen = { x: 0.5, y: 0.5, ahead: true };
/** An eye at the south, looking north and a little down. */
const eye = () => {
  const camera = new three.PerspectiveCamera(40, BOX.width / BOX.height, 0.1, 100);
  camera.position.set(0, 10, 20);
  camera.lookAt(0, 0, 0);
  camera.updateMatrixWorld();
  return createWayEye(three, camera);
};
const at = (x: number, y: number, z: number) => ({ x, y, z });

describe("where the destination's picture stands", () => {
  it("is over the place while the place is in view", () => {
    expect(placePin({ x: 0.5, y: 0.4, ahead: true }, middle, BOX)).toEqual({ x: 195, y: 280, angle: null });
  });
  it("waits inside the edge, on the place's side, with an arrow out to it", () => {
    const right = placePin({ x: 2, y: 0.5, ahead: true }, middle, BOX);
    expect(right.x).toBeGreaterThan(300);
    expect(right.x).toBeLessThanOrEqual(BOX.width - 40);
    expect(right.angle).toBeCloseTo(0);
    expect(placePin({ x: -1, y: 0.5, ahead: true }, middle, BOX).x).toBeLessThan(90);
  });
  it("turns round for a place behind the eye, whose picture would be mirrored", () => {
    expect(placePin({ x: 2, y: 0.5, ahead: false }, middle, BOX).x).toBeLessThan(90);
  });
  it("stays above a card at the foot of the screen", () => {
    expect(placePin({ x: 0.5, y: 0.8, ahead: true }, middle, BOX, 0.4).y).toBeLessThan(BOX.height * 0.6);
  });
  it.each([[BOX], [{ width: 844, height: 390 }], [{ width: 1280, height: 800 }]])("never leaves the screen %o", (box) => {
    for (let a = 0; a < 12; a++) {
      const p = placePin({ x: 0.5 + 3 * Math.cos(a), y: 0.5 + 3 * Math.sin(a), ahead: a % 2 === 0 }, middle, box);
      expect(p.x).toBeGreaterThan(30);
      expect(p.x).toBeLessThan(box.width - 30);
      expect(p.y).toBeGreaterThan(30);
      expect(p.y).toBeLessThan(box.height - 30);
    }
  });
});

describe("the word at a turn", () => {
  const from = at(0, 0, 0);
  it("says the child's side of the screen", () => {
    expect(wayWord(eye(), from, at(1, 0, 0))).toBe("right");
    expect(wayWord(eye(), from, at(-1, 0, 0))).toBe("left");
    expect(wayWord(eye(), from, at(0, 0, -1))).toBe("straight");
  });
  it("says nothing for a shuffle, or for coming toward the child", () => {
    expect(wayWord(eye(), from, at(0.1, 0, 0))).toBeNull();
    expect(wayWord(eye(), from, at(0, 0, 1))).toBeNull();
  });
  it("knows the stairs, and only the stairs indoors", () => {
    expect(wayWord(eye(), from, at(0.3, 0.5, 0), false)).toBe("up");
    expect(wayWord(eye(), at(0, 3, 0), at(0.3, 2.5, 0), false)).toBe("down");
    expect(wayWord(eye(), from, at(1, 0, 0), false)).toBeNull();
  });
});

describe("the arrow on a picture", () => {
  const source = (to: ReturnType<typeof at> | null) => ({ koda: () => at(0, 0, 0), spot: () => to, turn: eye().turn });
  it("points where the place lies, as the child sees it", () => {
    expect(wayArrow(source(at(0, 5, -9)), "x")).toBe(0);
    expect(wayArrow(source(at(9, 5, 0)), "x")).toBe(90);
    expect(wayArrow(source(at(-9, 5, 0)), "x")).toBe(270);
    expect(wayArrow(source(at(9, 5, 9)), "x")).toBe(135);
  });
  it("points up to a room upstairs in a house seen from the front", () => {
    expect(wayArrow(source(at(0, 5.2, 0)), "x", true)).toBe(0);
    expect(wayArrow(source(at(4, 1.2, 0)), "x", true)).toBe(90);
  });
});
