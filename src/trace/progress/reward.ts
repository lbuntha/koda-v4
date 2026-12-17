/**
 * What Trace pays, by the same rule as a skill round.
 *
 * One letter or picture is one lesson: it pays the collection's XP per item
 * (or the app's XP per lesson) once, spread over the steps that lead to "can
 * do" — so each passed step still feels rewarded, and a letter is worth what a
 * skill lesson is, not five of them. Colouring a traced picture is its last
 * step; a colour-only picture is quick, so it pays half a lesson. A check-up days later is a
 * quick review and pays a small share. Fewer stars pay the shared star shares.
 * Trying again on a step already passed pays nothing, which is what stops XP
 * being farmed on the easiest step.
 */

import { QUICK_ROUND_SHARE } from "../../lib/coins";
import type { ScoringConfig } from "../../lib/scoring";
import type { LadderEvent, StepPlan } from "./ladder";

/** Ladder events that pass a step on the way to "can do". */
const STEP: ReadonlySet<LadderEvent> = new Set<LadderEvent>(["up", "canDo"]);
/** Ladder events that pass a check-up (the first, then the one that makes it "learned"). */
const CHECKUP: ReadonlySet<LadderEvent> = new Set<LadderEvent>(["rechecked", "learned"]);

/** A check-up pays this share of the item's XP. */
export const CHECKUP_SHARE = 0.25;

const starShare = (stars: number, scoring: ScoringConfig) =>
  stars >= 3 ? 1 : stars === 2 ? scoring.twoStarShare : scoring.oneStarShare;

/** The steps that pay: every scored step up to "can do" (Watch pays nothing), and colouring when the picture is coloured after. */
export function paidSteps(plan: StepPlan, colours: boolean): number {
  const at = plan.steps.findIndex((s) => s.id === plan.canDoAt);
  const scored = plan.steps.slice(0, at + 1).filter((s) => s.id !== "watch").length;
  return Math.max(1, scored + (colours ? 1 : 0));
}

/** XP for one scored try. `steps` is `paidSteps` for this item. */
export function stepXp(event: LadderEvent | null, stars: number, itemXp: number | null | undefined, scoring: ScoringConfig, steps: number): number {
  if (!event || stars <= 0) return 0;
  const full = itemXp ?? scoring.xpPerLevel;
  const part = STEP.has(event) ? full / Math.max(1, steps) : CHECKUP.has(event) ? full * CHECKUP_SHARE : 0;
  return Math.round(part * starShare(stars, scoring));
}

/**
 * XP for finishing the colouring: one step of a traced picture (`steps` = its
 * `paidSteps`), or, with no steps, a colour-only picture: a quick activity, so
 * `QUICK_ROUND_SHARE` of a lesson, like any quick round.
 */
export function colourXp(stars: number, itemXp: number | null | undefined, scoring: ScoringConfig, steps: number | null): number {
  if (stars <= 0) return 0;
  const part = steps === null ? QUICK_ROUND_SHARE : 1 / Math.max(1, steps);
  return Math.round((itemXp ?? scoring.xpPerLevel) * part * starShare(stars, scoring));
}
