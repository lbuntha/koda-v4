import { expect, it } from "vitest";
import type { StudioCollection } from "../data/api";
import { GOLDEN_ITEMS } from "../fixtures/items";
import { looksRight, looksWrong } from "./autoTest";
import { runChecks } from "./checks";
import { newDraft, strokesPrint, type TraceDraft } from "./drafts";
import { issuesOf } from "./issues";
import { isChanged, nextStep, standingOf } from "./standing";

const fresh = (id = "a") => newDraft({ ...structuredClone(GOLDEN_ITEMS[0]), id, title: id });
const tested = (d: TraceDraft, over: object = {}): TraceDraft => {
  const strokes = strokesPrint(d.item);
  return { ...d, tests: Object.fromEntries(d.plan.steps.map((s) => [s.id, { score: 95, accepted: true, strokes, auto: true as const, ...over }])) };
};
const stand = (d: TraceDraft) => standingOf(d, issuesOf(d));
const set = (over: Partial<StudioCollection> = {}): StudioCollection => ({
  id: "c", title: "Set", description: "", language: "km", itemIds: ["a"], order: 1, cover: null, ages: [6, 7],
  rev: 1, publishedRev: null, publishedAt: null, updatedAt: "2027-01-01T00:00:00Z", changed: false, ...over,
});

it("a letter goes from no strokes, to look at, to ready", () => {
  expect(stand(newDraft({ ...fresh().item, strokes: [] }))).toBe("draw");
  expect(stand(fresh())).toBe("look"); // Koda has not tested it yet: nothing is wrong
  expect(stand(tested(fresh()))).toBe("look");
  expect(stand(looksRight(tested(fresh())))).toBe("ready");
});

it("a failed writing test, or someone's no, means fix; a changed stroke asks again", () => {
  expect(stand(tested(fresh(), { accepted: false, why: "loose" }))).toBe("fix");
  const wrong = looksWrong(tested(fresh()));
  expect(stand(wrong)).toBe("fix");
  expect(runChecks(wrong).find((c) => c.id === "looked")?.ok).toBe(false); // and it cannot be published
  const strokes = wrong.item.strokes.map((s, i) => (i ? s : { ...s, width: s.width + 1 }));
  expect(stand({ ...wrong, item: { ...wrong.item, strokes } })).toBe("look");
});

it("a set says its one next step, and nothing when it is live", () => {
  const at = (c: StudioCollection, ...ds: TraceDraft[]) => nextStep({ ...c, itemIds: c.itemIds.length ? ds.map((d) => d.item.id) : [] }, ds, stand);
  expect(at(set({ itemIds: [] }))).toEqual({ do: "add" });
  expect(at(set(), fresh("a"), looksWrong(tested(fresh("b"))))).toEqual({ do: "look", count: 1 });
  const done = looksRight(tested(fresh()));
  expect(at(set({ ages: null }), done)).toEqual({ do: "ages" });
  expect(at(set(), done)).toEqual({ do: "publish" });
  expect(nextStep(set({ itemIds: ["a", "gone"] }), [done], stand)).toEqual({ do: "checking" });
  expect(at(set({ reviewState: "pending" }), done)).toBeNull();
  const live = set({ publishedRev: 1, publishedAt: "2027-01-02T00:00:00Z" });
  const old = { ...done, updatedAt: Date.parse("2027-01-01T00:00:00Z") };
  expect(at(live, old)).toBeNull();
  // A letter edited after publishing: children still have the old one.
  expect(isChanged(live, [{ ...old, updatedAt: Date.parse("2027-01-03T00:00:00Z") }])).toBe(true);
});
