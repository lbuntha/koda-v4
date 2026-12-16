import { DECLINE_MS, EVENING_HOUR, FINISH_SOON_MIN, REST_AFTER_MIN, type Need, type SuggestContext } from "./suggest";

/** Quiet activities never open a panel or count as a suggestion, break or lesson. */
export type Routine = "morning" | "desk" | "stretch" | "play" | "windDown";

export function routineFor(ctx: SuggestContext, seen: ReadonlySet<Routine>): Routine | null {
  if (ctx.timeUp || (ctx.minutesLeft !== null && ctx.minutesLeft <= FINISH_SOON_MIN)) return null;
  const declined = (need: Need) => {
    const at = ctx.memory.declined[need];
    return at !== undefined && ctx.nowMs - at < DECLINE_MS;
  };
  const once = (routine: Routine) => seen.has(routine) ? null : routine;
  // Use today's closing time, including weekend overrides. With no limit,
  // the evening gesture is only a change of pace, never an enforced bedtime.
  if (ctx.hour >= EVENING_HOUR && ctx.hour >= (ctx.closesAt ?? 21) - 1) {
    return declined("bedtime") ? null : once("windDown");
  }
  if (ctx.studiedSinceBreak >= REST_AFTER_MIN) return declined("rest") ? null : once("stretch");
  if (ctx.hour >= 5 && ctx.hour < 10 && !seen.has("morning")) return "morning";
  if (ctx.plan && ctx.plan.done < ctx.plan.total) {
    if (ctx.studyHour !== null && ctx.hour < ctx.studyHour) return null;
    if (declined("studyTime") || declined("fixMistakes") || declined("finishSoon")) return null;
    return once("desk");
  }
  return declined("fun") || ctx.hour < 5 ? null : once("play");
}

/** Driven by the room's existing quiet spells. No polling or background timers. */
export function createRoutineVisit() {
  let day: string | undefined;
  let nextAt = 0;
  const seen = new Set<Routine>();
  return {
    ready(now: number) { return now >= nextAt; },
    pause(now: number) { nextAt = Math.max(nextAt, now + 25_000); },
    take(ctx: SuggestContext) {
      if (ctx.day !== day) {
        day = ctx.day;
        seen.clear();
      }
      if (ctx.nowMs < nextAt) return null;
      const routine = routineFor(ctx, seen);
      if (routine) seen.add(routine);
      nextAt = ctx.nowMs + (routine ? 75_000 : 30_000);
      return routine;
    },
  };
}
