import { describe, expect, it } from "vitest";
import type { Box, Stroke } from "../geometry/types";
import { orderKhmerMark, partOf } from "./khmerMarks";

/* The base letter ក as the Studio places it beside the mark: 458 wide, 720 high. */
const BOX: Box = { x: 374, y: 204, w: 458, h: 720 };

/** An open stroke through x,y pairs given flat: open("a", x1, y1, x2, y2, …). */
const open = (id: string, ...xy: number[]): Stroke => {
  const nodes = [];
  for (let i = 0; i < xy.length; i += 2) nodes.push({ x: xy[i], y: xy[i + 1], type: "corner" });
  return { id, order: 0, shape: "free", join: "lift", closed: false, width: 56, nodes } as unknown as Stroke;
};
const ring = (id: string, cx: number, cy: number, r: number, clockwise: boolean): Stroke => {
  const pts: [number, number][] = [[cx + r, cy], [cx, cy + r], [cx - r, cy], [cx, cy - r]];
  if (!clockwise) pts.reverse();
  return { ...open(id, ...pts.flat()), closed: true };
};

describe("Khmer marks: the order and direction children are taught", () => {
  it("writes the left part (េ) first, from its bottom loop up", () => {
    const above = open("above", 700, 250, 780, 170);
    const left = open("left", 291, 381, 330, 756); // drawn top-down by Auto strokes
    const [first, second] = orderKhmerMark([above, left], BOX, "កើ");
    expect(first.id).toBe("left");
    expect(first.nodes[0].y).toBe(756);
    expect(second.id).toBe("above");
    expect([first.order, second.order]).toEqual([1, 2]);
  });

  it("writes ា and ុ from the top down, and ូ from its left end", () => {
    const [aa] = orderKhmerMark([open("aa", 900, 744, 860, 381)], BOX, "កា");
    expect(aa.nodes[0].y).toBe(381);
    const [u] = orderKhmerMark([open("u", 560, 936, 520, 842)], BOX, "កុ");
    expect(u.nodes[0].y).toBe(842);
    const [uu] = orderKhmerMark([open("uu", 700, 900, 480, 900)], BOX, "កូ");
    expect(uu.nodes[0].x).toBe(480);
  });

  it("starts a circle on its left and goes clockwise, ំ last and ះ top first", () => {
    const am = ring("am", 600, 150, 40, false);
    const aa = open("aa", 860, 381, 900, 744);
    const [first, last] = orderKhmerMark([am, aa], BOX, "កាំ");
    expect(first.id).toBe("aa");
    expect(last.id).toBe("am");
    expect(last.nodes[0].x).toBe(560);
    const bottom = ring("bottom", 900, 640, 30, true);
    const top = ring("top", 900, 380, 30, true);
    expect(orderKhmerMark([bottom, top], BOX, "កះ").map((s) => s.id)).toEqual(["top", "bottom"]);
  });

  it("knows a part by where it sits around the letter", () => {
    expect(partOf(open("l", 291, 381, 330, 756), BOX)).toBe("left");
    expect(partOf(open("a", 600, 250, 700, 200), BOX)).toBe("above");
    expect(partOf(open("b", 600, 850, 650, 930), BOX)).toBe("below");
  });
});
