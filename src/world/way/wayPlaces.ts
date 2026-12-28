import type { PlanStep, TodayPlan } from "../../lib/todayPlan";
import type { CityPlaceId } from "../city/activities";
import { resolveDestinations } from "../city/learning/destinations";
import { visitablePlaces } from "../city/places";

/** Where the next step of today's plan is done, and how far the day has got. Null when there is no plan or it is finished. */
export function nextLesson(plan: Pick<TodayPlan, "steps"> | null, done: readonly boolean[]): { place: CityPlaceId; done: number; total: number } | null {
  const step = plan?.steps.find((_, i) => !done[i]);
  if (!plan || !step) return null;
  return { place: placeOf(step), done: plan.steps.filter((_, i) => done[i]).length, total: plan.steps.length };
}

/** A step with no building of its own is started from the plan at City Hall. */
const placeOf = (step: PlanStep): CityPlaceId => {
  const to = resolveDestinations({ step, contentAvailable: true, availablePlaces: visitablePlaces().map((p) => p.id) });
  return to.status === "mapped" ? to.places[0] : "cityhall";
};

/** The few places to offer: today's lesson first, then where the child was going before, then the nearest. Never where Koda already is. */
export function offerPlaces({ next, left, here, from, places, count }: {
  next?: CityPlaceId | null;
  left?: CityPlaceId | null;
  here?: CityPlaceId | null;
  from: { x: number; z: number };
  places: readonly { id: CityPlaceId; at: { x: number; z: number } }[];
  count: number;
}): CityPlaceId[] {
  const far = (p: { at: { x: number; z: number } }) => Math.hypot(p.at.x - from.x, p.at.z - from.z);
  const near = [...places].sort((a, b) => far(a) - far(b)).map((p) => p.id);
  const open = new Set(near);
  return [...new Set([next, left, ...near])].filter((id): id is CityPlaceId => Boolean(id) && id !== here && open.has(id!)).slice(0, count);
}
