import { expect, it } from "vitest";
import { strokePolyline } from "../geometry/bezier";
import type { Point, TraceItem } from "../geometry/types";
import { writingSets } from "../writing/sets";
import { writtenInstead } from "./lookalikes";
import { scoreAttempt } from "./score";

const sets = writingSets("B", "en").slice(1).map((c) => c.items.map((e) => e.item));
const ink = (item: TraceItem, way = (p: Point, _i: number): Point => p) => item.strokes.map((s) => strokePolyline(s).map(way));

it("never calls a shaky or squashed letter by another letter's name", () => {
  for (const set of sets)
    for (const item of set) {
      expect(writtenInstead(ink(item, (p, i) => ({ x: p.x + 14 * Math.sin(i / 7), y: p.y + 14 * Math.cos(i / 9) })), item, set), item.title).toBeNull();
      expect(writtenInstead(ink(item, (p) => ({ x: p.x * 0.83, y: p.y })), item, set), item.title).toBeNull();
    }
});

it("says which letter was written when it is another one", () => {
  const capitals = sets[1];
  const of = (t: string) => capitals.find((i) => i.title === t)!;
  for (const [asked, wrote] of [["O", "Q"], ["P", "R"], ["E", "F"], ["V", "Y"]]) expect(writtenInstead(ink(of(wrote)), of(asked), capitals)?.title, `${wrote} for ${asked}`).toBe(wrote);
});

it("turns the attempt down with that letter's name", () => {
  // A set where the letter written is accepted by the generous check alone.
  const [asked] = sets[1];
  const twin: TraceItem = { ...asked, id: "twin", title: "twin", strokes: asked.strokes.map((s) => ({ ...s, nodes: s.nodes.map((n) => ({ ...n, x: 500 + (n.x - 500) * (n.y > 600 ? 1.35 : 1) })) })) };
  const opts = { step: "memory", sensitivity: "relaxed", ageBand: "A" } as const;
  expect(scoreAttempt(asked, ink(twin), opts).accepted).toBe(true);
  const r = scoreAttempt(asked, ink(twin), { ...opts, siblings: [asked, twin] });
  expect(r).toMatchObject({ accepted: false, stars: 0, feedback: { fault: "other", wrote: "twin" } });
});
