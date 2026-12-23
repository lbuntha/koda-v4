import { expect, it } from "vitest";
import { layoutLabels, type LabelBox, type Rect } from "./labelLayout";

const view = { w: 390, h: 700 };
const label = (over: Partial<LabelBox> = {}): LabelBox => ({ x: 195, y: 300, w: 100, h: 40, friend: false, distance: 10, shown: true, ...over });
const apart = (a: Rect, b: Rect) => a.x + a.w <= b.x || b.x + b.w <= a.x || a.y + a.h <= b.y || b.y + b.h <= a.y;

it("leaves a name at its place when there is room", () => {
  expect(layoutLabels([label()], [], view)).toEqual([{ x: 145, y: 280 }]);
});

it("slides a name clear of the online chip, and never far from its place", () => {
  const chip = { x: 12, y: 280, w: 100, h: 40 };
  const [spot] = layoutLabels([label({ x: 130 })], [chip], view);
  expect(spot).toEqual({ x: 116, y: 280 });
});

it("steps past a wide notice, and hides behind an open card", () => {
  const notice = { x: 12, y: 285, w: 366, h: 30 };
  const [spot] = layoutLabels([label()], [notice], view);
  expect(apart({ ...spot!, w: 100, h: 40 }, notice)).toBe(true);
  expect(layoutLabels([label()], [{ x: 12, y: 150, w: 366, h: 400 }], view)).toEqual([null]);
});

it("gives a friend the spot and keeps every shown name apart", () => {
  const all = [label(), label({ friend: true, distance: 30 }), label({ x: 220, y: 310, distance: 12 }), label({ x: 180, y: 330, distance: 14 })];
  const spots = layoutLabels(all, [], view);
  expect(spots[1]).toEqual({ x: 145, y: 280 });
  const boxes = spots.flatMap((s) => (s ? [{ ...s, w: 100, h: 40 }] : []));
  boxes.forEach((a, i) => boxes.slice(i + 1).forEach((b) => expect(apart(a, b)).toBe(true)));
});

it("asks for more room before a hidden name comes back, so it never flickers", () => {
  const tall = { x: 0, y: 0, w: 139, h: 700 };
  expect(layoutLabels([label({ shown: true })], [tall], view)[0]).toEqual({ x: 145, y: 280 });
  expect(layoutLabels([label({ shown: false })], [tall], view)[0]?.x).toBe(151);
  expect(layoutLabels([label({ shown: false, w: 236, x: 263 })], [tall], view)[0]).toBeNull();
});
