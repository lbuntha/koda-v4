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
