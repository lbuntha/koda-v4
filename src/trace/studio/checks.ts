/**
 * Publish checks, run live in the Studio (and on the server from Phase 3).
 * Each check names what is wrong and, where it can, which stroke.
 * See docs/TRACE_STUDIO_BUILD_PLAN.md §5.
 */

import { strokePolyline } from "../geometry/bezier";
import { polylineLength } from "../geometry/polyline";
import type { TraceItem } from "../geometry/types";
import { activityOf, hasArt } from "../geometry/types";
import { labelAreas, stepAreas, type Areas } from "../paint/areas";
import { dist } from "../geometry/vec";
import { isGuided } from "../art/pictures";
import { prepareItem } from "../score/score";
import { leavesPage } from "../geometry/trim";
import type { TraceDraft } from "./drafts";
import { strokesPrint } from "./drafts";
import { looked, needsLook } from "./autoTest";

export type CheckId =
  | "hasTitle"
  | "hasStrokes"
  | "strokeNodes"
  | "strokeLength"
  | "orders"
  | "insideCanvas"
  | "continueTouches"
  | "planEndsAtCanDo"
  | "tested"
  | "looked"
  | "hasLineArt"
  | "paintSteps"
  | "paintAreas"
  | "paintShared";

export interface CheckResult {
  id: CheckId;
  ok: boolean;
  /** Strokes (by order) that fail it — or, for a paint check, colour steps (1, 2, 3…). */
  strokes?: number[];
  /** Steps still to test. */
  steps?: string[];
}

const MIN_LENGTH = 40;
const TOUCH = 18;

export function runChecks(draft: TraceDraft): CheckResult[] {
  const item: TraceItem = draft.item;
  const sorted = [...item.strokes].sort((a, b) => a.order - b.order);
  const bad = (pred: (i: number) => boolean) => sorted.flatMap((s, i) => (pred(i) ? [s.order] : []));

  const fewNodes = bad((i) => {
    const s = sorted[i];
    return s.shape === "dot" ? s.nodes.length !== 1 : s.nodes.length < 2;
  });
  const short = bad((i) => sorted[i].shape !== "dot" && polylineLength(strokePolyline(sorted[i])) < MIN_LENGTH);
  // The line itself, not only its points: a curve can bulge past the edge between two points on the page.
  const outside = bad((i) => leavesPage(sorted[i]));
  const prepared = prepareItem(item);
  const loose = bad((i) => i > 0 && sorted[i].join === "continue" && dist(prepared[i - 1].end, prepared[i].start) > TOUCH);

  if (activityOf(item) === "color") {
    // A colouring item: line art and colour steps, no writing steps to test.
    return [
      { id: "hasTitle", ok: item.title.trim().length > 0 },
      { id: "hasLineArt", ok: hasArt(item) },
      { id: "strokeNodes", ok: fewNodes.length === 0, strokes: fewNodes },
      { id: "insideCanvas", ok: outside.length === 0, strokes: outside },
      ...paintChecks(item),
    ];
  }

  if (isGuided(item)) {
    // A drawing lesson is checked by measuring it, not by drawing each step: collections of them run to hundreds.
    return [
      { id: "hasTitle", ok: item.title.trim().length > 0 },
      { id: "hasStrokes", ok: sorted.length > 0 },
      { id: "strokeNodes", ok: fewNodes.length === 0, strokes: fewNodes },
      { id: "strokeLength", ok: short.length === 0, strokes: short },
      { id: "orders", ok: sorted.every((s, i) => s.order === i + 1) },
      { id: "insideCanvas", ok: outside.length === 0, strokes: outside },
      ...paintChecks(item),
    ];
  }

  const print = strokesPrint(item);
  const untested = draft.plan.steps
    .map((s) => s.id)
    .filter((step) => {
      const test = draft.tests[step];
      const rule = draft.plan.steps.find((s) => s.id === step)!;
      return !test || test.strokes !== print || !test.accepted || test.score < rule.pass;
    });

  return [
    { id: "hasTitle", ok: item.title.trim().length > 0 },
    { id: "hasStrokes", ok: sorted.length > 0 },
    { id: "strokeNodes", ok: fewNodes.length === 0, strokes: fewNodes },
    { id: "strokeLength", ok: short.length === 0, strokes: short },
    { id: "orders", ok: sorted.every((s, i) => s.order === i + 1) },
    { id: "insideCanvas", ok: outside.length === 0, strokes: outside },
    { id: "continueTouches", ok: loose.length === 0, strokes: loose },
    { id: "planEndsAtCanDo", ok: draft.plan.steps.some((s) => s.id === draft.plan.canDoAt) && draft.plan.steps[draft.plan.steps.length - 1]?.id === draft.plan.canDoAt },
    { id: "tested", ok: untested.length === 0, steps: untested },
    // The Studio can write a letter as it is drawn, but only a person knows if that is how it is taught.
    ...(needsLook(draft) ? [{ id: "looked" as const, ok: looked(draft, print) }] : []),
    // Traced, then coloured: the colour steps must be as sound as a colouring item's.
    ...(item.colorAfter ? paintChecks(item) : []),
  ];
}

/** Finding a picture's areas is the slow part (about a million cells): kept for the picture being worked on, so typing its title costs nothing. */
let last: { strokes: TraceItem["strokes"]; picture: unknown; areas: Areas } | null = null;
function areasOf(item: TraceItem): Areas {
  const picture = item.paint?.picture;
  if (!last || last.strokes !== item.strokes || last.picture !== picture) last = { strokes: item.strokes, picture, areas: labelAreas(item) };
  return last.areas;
}

/** Whether checking this item means finding its areas. */
export const slowToCheck = (item: TraceItem) => activityOf(item) === "color" || isGuided(item) || Boolean(item.colorAfter);

/** Colour steps: there are some, each colours a part, and no two colour the same part. */
function paintChecks(item: TraceItem): CheckResult[] {
  const steps = item.paint?.steps ?? [];
  const areas = areasOf(item);
  const sets = steps.map((st) => stepAreas(areas, st));
  const empty = sets.flatMap((a, k) => (a.size === 0 ? [k + 1] : []));
  const seen = new Map<number, number>();
  const shared = new Set<number>();
  sets.forEach((a, k) =>
    a.forEach((l) => {
      if (seen.has(l)) {
        shared.add(seen.get(l)! + 1);
        shared.add(k + 1);
      } else seen.set(l, k);
    }),
  );
  return [
    { id: "paintSteps", ok: steps.length > 0 },
    { id: "paintAreas", ok: empty.length === 0, strokes: empty },
    { id: "paintShared", ok: shared.size === 0, strokes: [...shared].sort((a, b) => a - b) },
  ];
}

export const allPass = (checks: CheckResult[]) => checks.every((c) => c.ok);
