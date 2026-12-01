/**
 * Two devices' copies of one learner's Today plan, joined.
 *
 * Kept apart from `todayPlan.ts`, with no imports, because the sync table
 * (`sync/kinds.ts`) calls it and `todayPlan.ts` calls the sync engine: one
 * module holding both would be a cycle. Mirrors `merge_today_plan` in
 * `server/app/services/sync.py`.
 *
 * - A later day wins whole: yesterday's plan has nothing to say about today.
 * - On the same day the plan made first wins, so a child who opens the phone
 *   after the tablet sees the tablet's plan, not a second one. A plan rebuilt
 *   because the review switch was flipped is the exception: the newer choice
 *   wins, as it does for the setting itself.
 * - Same start time: the one with more steps (a plan that gained its puzzle step).
 * - `done` is the union of both, the earlier time kept: a step either device
 *   finished is finished.
 */

type Body = Record<string, unknown>;

const isPlan = (v: Body | null | undefined): v is Body =>
  Boolean(v) && typeof v!.day === "string" && typeof v!.createdAt === "string" && Array.isArray(v!.steps);

const doneOf = (v: Body): Record<string, string> => {
  const raw = v.done;
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return {};
  const out: Record<string, string> = {};
  for (const [k, at] of Object.entries(raw as Record<string, unknown>)) if (typeof at === "string") out[k] = at;
  return out;
};

export function mergeTodayPlans(local: Body, pulled: Body): Body {
  if (!isPlan(pulled)) return isPlan(local) ? local : pulled;
  if (!isPlan(local)) return pulled;
  const [ld, pd] = [local.day as string, pulled.day as string];
  if (ld !== pd) return ld > pd ? local : pulled;

  const [la, pa] = [local.createdAt as string, pulled.createdAt as string];
  let base: Body;
  if (local.reviewOn !== pulled.reviewOn) base = la >= pa ? local : pulled;
  else if (la !== pa) base = la < pa ? local : pulled;
  else base = (local.steps as unknown[]).length >= (pulled.steps as unknown[]).length ? local : pulled;

  const done = doneOf(local);
  for (const [k, at] of Object.entries(doneOf(pulled))) if (!done[k] || at < done[k]) done[k] = at;
  return Object.keys(done).length ? { ...base, done } : { ...base };
}
