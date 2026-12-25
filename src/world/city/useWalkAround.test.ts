import { act, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { cityObjects } from "./cityObjects";
import { citySpots, visitSpot, type CityNow } from "./citySpots";
import { CITY } from "./places";
import { useWalkAround, type WalkAround } from "./useWalkAround";

beforeEach(() => vi.useFakeTimers());
afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

const spots = ["a", "b", "c", "d", "e", "f"].map((id, i) => ({ id, at: { x: i * 5, z: 0 }, pull: 1 }));
function walk(more: Partial<WalkAround<(typeof spots)[number]>> = {}) {
  const visit = vi.fn(async (_: (typeof spots)[number]) => {});
  const base = { pose: () => ({ x: 0, z: 0 }), spots: () => spots, visit, busy: false, atDoor: false, ...more };
  const hook = renderHook((props: typeof base) => useWalkAround(props), { initialProps: base });
  return { visit, base, ...hook };
}
const pass = (seconds: number) => act(() => vi.advanceTimersByTimeAsync(seconds * 1000));

it("sets off once the child has left Koda alone, says where, and rests after a few spots", async () => {
  const { visit, result } = walk();
  await pass(14);
  expect(visit).not.toHaveBeenCalled();
  await pass(12);
  expect(visit).toHaveBeenCalled();
  await pass(200);
  expect(visit).toHaveBeenCalledTimes(8);
  expect(result.current.heading).toBeNull();
});

it("gives Koda back at any touch, and starts at once when asked", async () => {
  /* Long waits: left alone 24 s, a rest just under 5 s, so only one visit fits below. */
  vi.spyOn(Math, "random").mockReturnValue(0.9);
  const { visit, result } = walk();
  await pass(12);
  act(() => void window.dispatchEvent(new Event("pointerdown")));
  await pass(13);
  expect(visit).not.toHaveBeenCalled();
  act(() => result.current.start());
  await pass(6);
  expect(visit).toHaveBeenCalledTimes(1);
  expect(result.current.heading?.id).toBe(visit.mock.calls[0][0].id);
  act(() => void window.dispatchEvent(new Event("pointerdown")));
  expect(result.current.heading).toBeNull();
  await pass(13);
  expect(visit).toHaveBeenCalledTimes(1);
});

it("waits while something else goes on, while Koda moves, and at a door the child chose", async () => {
  const busy = walk({ busy: true }), door = walk({ atDoor: true });
  let x = 0;
  const moving = walk({ pose: () => ({ x: (x += 1), z: 0 }) });
  const flat = walk({ pose: () => null });
  await pass(60);
  for (const { visit } of [busy, door, moving, flat]) expect(visit).not.toHaveBeenCalled();
  /* At a door Koda walked to by itself, it goes on after giving the child time to read. */
  act(() => door.result.current.start());
  await pass(14);
  expect(door.visit).not.toHaveBeenCalled();
  await pass(8);
  expect(door.visit).toHaveBeenCalledTimes(1);
});

const quiet: CityNow = { isOpen: () => true, thirsty: [], friends: [] };
it("is drawn to friends, visitors and places that miss the child, never to one that is shut", () => {
  const all = citySpots(cityObjects(CITY), { ...quiet, isOpen: (p) => p.id !== "shop", friends: ["library"], thirsty: ["science"] });
  const pull = (id: string) => all.find((s) => s.id === id)?.pull;
  expect(pull("library")).toBeGreaterThan(pull("science")!);
  expect(pull("science")).toBeGreaterThan(pull("school")!);
  for (const id of ["shop", "home", "cafe", "ai"]) expect(pull(id)).toBeUndefined();
  expect(new Set(all.map((s) => s.kind))).toEqual(new Set(["place", "bench", "sign", "garden", "playground"]));
});

it("rests on a bench and gets up, but not once the child has taken over", async () => {
  const scene = { sit: vi.fn(async () => true), getUp: vi.fn(), lookAt: vi.fn(async () => true), play: vi.fn(async () => true) };
  const bench = { kind: "bench", id: "object:bench-0", at: { x: 0, z: 0 }, pull: 1 } as const;
  void visitSpot(scene, bench, () => true);
  await pass(7);
  expect(scene.getUp).toHaveBeenCalledTimes(1);
  let mine = true;
  void visitSpot(scene, bench, () => mine);
  await pass(1);
  mine = false;
  await pass(7);
  expect(scene.getUp).toHaveBeenCalledTimes(1);
  await visitSpot(scene, { ...bench, kind: "playground", id: "object:playground-0" }, () => true, () => 0);
  expect(scene.play).toHaveBeenCalledWith("object:playground-0", "hop");
});
