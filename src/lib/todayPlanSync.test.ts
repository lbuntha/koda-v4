import { describe, expect, it } from "vitest";
import { mergeTodayPlans } from "./todayPlanMerge";
import { healPlan, stepKey, type TodayPlan } from "./todayPlan";

const plan = (over: Partial<TodayPlan> = {}): TodayPlan => ({
  day: "2026-12-02",
  createdAt: "2026-12-02T01:00:00.000Z",
  reviewOn: true,
  steps: [{ kind: "new", ref: "s/l1" }, { kind: "read", bookId: "starter-market", title: "Market" }, { kind: "puzzle" }],
  ...over,
});
const asBody = (p: TodayPlan) => p as unknown as Record<string, unknown>;

describe("Today plan across devices", () => {
  it("keeps the first plan of the day and joins what each device finished", () => {
    const tablet = plan({ done: { "lesson:s/l1": "2026-12-02T02:00:00.000Z" } });
    const phone = plan({ createdAt: "2026-12-02T04:00:00.000Z", steps: [{ kind: "puzzle" }], done: { puzzle: "2026-12-02T05:00:00.000Z" } });
    const merged = mergeTodayPlans(asBody(phone), asBody(tablet)) as unknown as TodayPlan;
    expect(merged.createdAt).toBe(tablet.createdAt);
    expect(merged.steps).toHaveLength(3);
    expect(merged.done).toEqual({ "lesson:s/l1": "2026-12-02T02:00:00.000Z", puzzle: "2026-12-02T05:00:00.000Z" });
  });

  it("lets a new day replace yesterday's plan", () => {
    const old = plan({ day: "2026-12-01", done: { puzzle: "x" } });
    const today = plan();
    expect(mergeTodayPlans(asBody(old), asBody(today))).toEqual(today);
    expect(mergeTodayPlans(asBody(today), asBody(old))).toEqual(today);
  });

  it("keys lesson steps by lesson, books by book, the rest by kind", () => {
    expect(stepKey({ kind: "fix", ref: "s/l1" })).toBe("lesson:s/l1");
    expect(stepKey({ kind: "read", bookId: "b1" })).toBe("read:b1");
    expect(stepKey({ kind: "color", collectionId: "c" })).toBe("color");
  });
});

describe("healPlan", () => {
  const shelves = {
    hasBook: (id: string) => id === "real-book",
    hasCollection: () => true,
    read: { bookId: "real-book", title: "Real" },
  };

  it("swaps a book that is not on the shelf for today's pick", () => {
    const healed = healPlan(plan(), shelves);
    expect(healed.steps[1]).toEqual({ kind: "read", bookId: "real-book", title: "Real" });
    expect(healed.steps).toHaveLength(3);
  });

  it("drops the step when there is no pick, and leaves a good plan alone", () => {
    expect(healPlan(plan(), { ...shelves, read: null }).steps.map((s) => s.kind)).toEqual(["new", "puzzle"]);
    const good = plan({ steps: [{ kind: "read", bookId: "real-book", title: "Real" }] });
    expect(healPlan(good, shelves)).toBe(good);
  });
});
