import { describe, expect, it } from "vitest";
import { GOLDEN_ITEMS } from "../fixtures/items";
import type { TraceItem } from "../geometry/types";
import { writingSets } from "../writing/sets";
import { autoTest, looked, looksRight, needsAutoTest, needsLook } from "./autoTest";
import { runChecks } from "./checks";
import { newDraft, strokesPrint } from "./drafts";

const failed = (d: Parameters<typeof runChecks>[0]) => runChecks(d).filter((c) => !c.ok).map((c) => c.id);
const tested = async (item: TraceItem, siblings: TraceItem[] = []) => {
  const d = newDraft(item);
  return { ...d, tests: (await autoTest(d, siblings))! };
};

describe("the Studio test-writes a letter by itself", () => {
  it("passes every step of a sound letter, and then only asks for a person's look", async () => {
    const item = GOLDEN_ITEMS.find((i) => i.strokes.length > 0 && i.activity !== "color" && i.flow !== "guided")!;
    expect(needsAutoTest(newDraft(item))).toBe(true);
    const d = await tested(item);
    expect(needsAutoTest(d)).toBe(false);
    expect(needsLook(d)).toBe(true);
    expect(failed(d)).toEqual(["looked"]);
    expect(failed(looksRight(d))).toEqual([]);
  });

  it("asks again, for both, when a stroke is changed", async () => {
    const d = looksRight(await tested(GOLDEN_ITEMS[0]));
    const moved = { ...d.item, strokes: d.item.strokes.map((s, i) => (i ? s : { ...s, nodes: s.nodes.map((n) => ({ ...n, x: n.x + 5 })) })) };
    const changed = { ...d, item: moved };
    expect(strokesPrint(moved)).not.toBe(strokesPrint(d.item));
    expect(needsAutoTest(changed)).toBe(true);
    expect(looked(changed)).toBe(false);
  });

  it("does not test again what the author wrote by hand", async () => {
    const d = newDraft(GOLDEN_ITEMS[0]);
    const print = strokesPrint(d.item);
    const byHand = { ...d, tests: Object.fromEntries(d.plan.steps.map((s) => [s.id, { score: 100, accepted: true, strokes: print }])) };
    expect(needsAutoTest(byHand)).toBe(false);
    expect(needsLook(byHand)).toBe(false);
  });

  it("is not put off by the other letters of its set", async () => {
    const set = writingSets("C", "en")[1].items.map((e) => e.item);
    const three = set[3];
    const twin = { ...structuredClone(set[8]), id: "twin", title: "twin" };
    const d = await tested(three, [three, twin]);
    expect(d.plan.steps.every((s) => d.tests[s.id]?.accepted)).toBe(true);
  });

  it("stops when it is no longer wanted", async () => {
    expect(await autoTest(newDraft(GOLDEN_ITEMS[0]), [], () => true)).toBeNull();
  });
});
