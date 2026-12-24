import * as three from "three";
import { expect, it, vi } from "vitest";
import type { WalkerMold } from "../../skills/kit/world3d/avatar/walker";
import { CITY_LOOKS, cityPeople, looksFor } from "./cityPeople";

const mold = () => ({ make: vi.fn(() => ({ root: new three.Group(), draw: vi.fn(), detail: vi.fn() })), dispose: vi.fn() });

it("keeps a small phone to four models", () => {
  expect(new Set(looksFor(true).map((l) => l.avatar)).size).toBeLessThanOrEqual(4);
  expect(looksFor(false)).toEqual(CITY_LOOKS);
});

it("loads each look once, one after the other, and frees them on leaving", async () => {
  const done: ((m: WalkerMold | null) => void)[] = [];
  const load = vi.fn(() => new Promise<WalkerMold | null>((r) => done.push(r)));
  const people = cityPeople(three, load);
  const [first, again, second] = [people.dress(CITY_LOOKS[0]), people.dress(CITY_LOOKS[0]), people.dress(CITY_LOOKS[1])];
  await vi.waitFor(() => expect(load).toHaveBeenCalledTimes(1));
  const a = mold();
  done[0](a);
  expect(await first).not.toBe(await again);
  await vi.waitFor(() => expect(load).toHaveBeenCalledTimes(2));
  people.dispose();
  const late = mold();
  done[1](late);
  expect(await second).toBeNull();
  expect(late.make).not.toHaveBeenCalled();
  await vi.waitFor(() => expect(late.dispose).toHaveBeenCalledOnce());
  expect(a.dispose).toHaveBeenCalledOnce();
});

it("keeps the plain figure when a model cannot load, and still tries the next one", async () => {
  const load = vi.fn().mockRejectedValueOnce(new Error("offline")).mockResolvedValueOnce(mold());
  const people = cityPeople(three, load);
  expect(await people.dress(CITY_LOOKS[0])).toBeNull();
  expect(await people.dress(CITY_LOOKS[1])).not.toBeNull();
});
