import catalog from "../../server/app/city_growth.json";
import type { LearningEvent } from "./learning/events";

export const growthCatalog = catalog;
export type GrowingPlace = keyof typeof catalog;
export const growingPlaces = Object.keys(catalog) as GrowingPlace[];
export const maxStage = (place: GrowingPlace) => catalog[place].stages.length - 1;
export type GrowthDays = Partial<Record<GrowingPlace, string[]>>;
const maths = new Set(["addition", "subtraction", "multiplication", "division", "counting", "fractions", "measurement"]);

export function earnedDays(e: LearningEvent): GrowthDays {
  if (!e.learnerId || e.entry === "preview" || !e.lessonId || !e.localDay) return {};
  const lesson = e.type === "lesson_completed";
  const matches: Record<string, boolean> = {
    reading: e.skillId === "koda-library" && e.lessonId.includes("@") && (e.type === "reading_finished" || lesson),
    maths: lesson && maths.has(e.skillId),
    money: lesson && e.skillId === "market-day",
    science: lesson && e.skillId === "science",
    tracing: lesson && e.skillId === "koda-trace" && e.activityId !== "color",
  };
  const earned: GrowthDays = {};
  for (const place of growingPlaces) {
    if (catalog[place].learning.some(key => matches[key])) earned[place] = [e.localDay];
  }
  return earned;
}

function validDay(day: unknown): day is string {
  return typeof day === "string" && /^\d{4}-\d\d-\d\d$/.test(day) &&
    Number.isFinite(Date.parse(day)) && new Date(day).toISOString().startsWith(day);
}

// Keep the first date for each unlock. Two offline devices can earn the same night.
export function mergeGrowth(a: Record<string, unknown>, b: Record<string, unknown>): GrowthDays {
  const result: GrowthDays = {};
  for (const place of growingPlaces) {
    const dates = [a?.[place], b?.[place]].flatMap(v => Array.isArray(v) ? v.filter(validDay) : []);
    if (dates.length) result[place] = [...new Set(dates)].sort().slice(0, maxStage(place));
  }
  return result;
}

export function growthAt(record: GrowthDays, place: GrowingPlace, today: string) {
  const days = record[place] ?? [];
  const nights = days.filter(day => day < today);
  return { stage: nights.length, lastNight: nights.at(-1) ?? null, growingTonight: days.includes(today) };
}

/** Whole days from one local day to another ("2026-12-20" → "2026-12-22" is 2). */
export function daysBetween(from: string, to: string) {
  return Math.round((Date.parse(to) - Date.parse(from)) / 86400000);
}

/** SC13-06: the last day the child learned at a place, from its unlock days and
 *  this device's own note (unlock days stop once the place is fully grown). */
export function lastLearned(record: GrowthDays, local: Partial<Record<GrowingPlace, string>>, place: GrowingPlace) {
  const days = [...(record[place] ?? []), local[place]].filter((d): d is string => typeof d === "string");
  return days.sort().at(-1) ?? null;
}

/** Thirsty after `afterDays` days with no learning there. A place never learned at is new, not thirsty. */
export function isThirsty(last: string | null, today: string, afterDays: number) {
  return last !== null && last < today && daysBetween(last, today) >= afterDays;
}

/** How grown a place is, 0–100: stage ÷ final stage. */
export function percentGrown(stage: number, place: GrowingPlace) {
  return Math.round(100 * Math.min(stage, maxStage(place)) / maxStage(place));
}

/** The Koda World setting `world.city.thirstyDays`, 2–30, default 3. */
export function thirstyDays(value: unknown) {
  const n = Number(value);
  return Number.isFinite(n) && n >= 2 ? Math.min(30, Math.round(n)) : 3;
}
