import { expect, it } from "vitest";
import { createOutings, type Outing } from "./outings";

const spot = (id: string, x: number, pull = 1): Outing => ({ id, at: { x, z: 0 }, pull });
const HERE = { x: 0, z: 0 };
/** An even spread of draws, so shares can be counted. */
const even = () => {
  let i = 0;
  return () => ((i += 1) * 0.618034) % 1;
};
const share = (spots: Outing[], id: string) => {
  const random = even();
  return Array.from({ length: 500 }, () => createOutings(random).next(spots, HERE)?.id).filter((x) => x === id).length / 500;
};

it("goes more often to what is near and to what has something to do, but not only there", () => {
  const near = share([spot("near", 5), spot("far", 90)], "near");
  expect(near).toBeGreaterThan(0.65);
  expect(near).toBeLessThan(1);
  expect(share([spot("plain", 10), spot("visitor", 10, 4)], "visitor")).toBeCloseTo(0.8, 1);
});

it("does not come back to the last few spots", () => {
  const spots = ["a", "b", "c", "d", "e", "f"].map((id) => spot(id, 5));
  const outings = createOutings(even());
  const walk = Array.from({ length: 40 }, () => outings.next(spots, HERE)!.id);
  walk.forEach((id, i) => expect(walk.slice(Math.max(0, i - 4), i)).not.toContain(id));
  expect(new Set(walk).size).toBe(6);
});

it("still finds a way with few spots, and stays put with none", () => {
  const outings = createOutings(() => 0);
  const two = [spot("a", 5), spot("b", 5)];
  expect([1, 2, 3].map(() => outings.next(two, HERE)!.id)).toEqual(["a", "b", "a"]);
  expect(createOutings().next([spot("shut", 5, 0)], HERE)).toBeNull();
  expect(createOutings().next([], HERE)).toBeNull();
});
