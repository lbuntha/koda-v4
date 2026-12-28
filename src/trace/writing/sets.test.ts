import { describe, expect, it } from "vitest";
import { strokePolyline } from "../geometry/bezier";
import type { Point, TraceItem } from "../geometry/types";
import { scoreAttempt } from "../score/score";
import { runChecks } from "../studio/checks";
import { newDraft } from "../studio/drafts";
import { writingSets } from "./sets";

/** A child's careful line: the stroke itself with a small, steady wobble. */
const write = (item: TraceItem, wobble = 9): Point[][] =>
  item.strokes.map((s) => {
    const pts = strokePolyline(s);
    return pts.map((p, i) => ({ x: p.x + wobble * Math.sin(i / 5), y: p.y + wobble * Math.cos(i / 6) }));
  });

describe.each(["A", "B"] as const)("writing sets for band %s", (band) => {
  const items = writingSets(band, "en").flatMap((c) => c.items);

  it("has every capital, small letter and number once, and the first lines", () => {
    const titles = items.filter((e) => e.item.kind !== "line").map((e) => e.item.title);
    expect(titles.slice().sort().join("")).toBe("0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz");
    expect(new Set(items.map((e) => e.item.id)).size).toBe(items.length);
    expect(items.filter((e) => e.item.kind === "line")).toHaveLength(9);
  });

  it("passes the Studio's checks, and careful writing passes every step", () => {
    for (const { item, plan } of items) {
      expect(runChecks(newDraft(item)).filter((r) => !r.ok && r.id !== "tested"), item.title).toEqual([]);
      // One step with a guide and one without: the others are scored the same way.
      for (const step of plan.steps.filter((s) => s.id === "guided" || s.id === "memory")) {
        const r = scoreAttempt(item, write(item), { step: step.id, sensitivity: item.sensitivity, ageBand: band });
        expect(r.accepted && r.score >= step.pass, `${item.title} at ${step.id}: ${r.score}`).toBe(true);
      }
    }
  }, 60_000);

  it("does not take another letter, or half of one, for the right one", () => {
    const of = (title: string) => items.find((e) => e.item.title === title)!.item;
    const from = (title: string, ink: Point[][]) => scoreAttempt(of(title), ink, { step: "memory", sensitivity: of(title).sensitivity, ageBand: band }).accepted;
    for (const [asked, wrote] of [["A", "H"], ["B", "D"], ["E", "F"], ["O", "C"], ["b", "l"], ["m", "n"], ["7", "1"], ["8", "0"]]) {
      expect(from(asked, write(of(wrote))), `${wrote} for ${asked}`).toBe(false);
    }
    expect(from("H", write(of("H")).slice(0, 2))).toBe(false);
  });
});

it("names the sets in the child's language", () => {
  expect(writingSets("A", "km")[0].title).not.toBe(writingSets("A", "en")[0].title);
});
