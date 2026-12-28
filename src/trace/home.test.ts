import { describe, expect, it } from "vitest";
import type { ItemProgress } from "./progress/ladder";
import { stateOf, uniqueById } from "./home";

const p = (over: Partial<ItemProgress>): ItemProgress => ({ step: "watch", status: "learning", updatedAt: 0, ...over }) as ItemProgress;

describe("Trace home", () => {
  it("shows each item once, keeping the first (published) entry", () => {
    const got = uniqueById([{ item: { id: "a" }, from: "c1" }, { item: { id: "b" }, from: "c1" }, { item: { id: "a" }, from: "draft" }]);
    expect(got.map((e) => `${e.item.id}:${e.from}`)).toEqual(["a:c1", "b:c1"]);
  });

  it("says how far a child is with a collection", () => {
    const progress: Record<string, ItemProgress> = { a: p({ status: "canDo", step: "memory", updatedAt: 5 }), b: p({ step: "guided", updatedAt: 9 }) };
    const of = (...itemIds: string[]) => stateOf({ id: "c", itemIds }, (id) => progress[id] ?? p({}));
    expect(of("a", "b", "x")).toEqual({ done: 1, total: 3, started: true, lastAt: 9 });
    expect(of("x")).toEqual({ done: 0, total: 1, started: false, lastAt: 0 });
  });
});
