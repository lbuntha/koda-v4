import defaults from "../../../server/app/school_hours.json";
import { parseClock } from "../../skills/kit/world3d/time/clock";
import type { SystemSettings } from "../../lib/sync/system";

const weekdays = ["sunday","monday","tuesday","wednesday","thursday","friday","saturday"];
export function schoolHours(settings: SystemSettings = {}) {
  const values: SystemSettings = { ...defaults, ...settings };
  const clock = (key: string) => Math.round((parseClock(values["world.school." + key]) ?? NaN) * 60);
  const start = clock("start"), split = clock("split"), end = clock("end");
  if (!(start < split && split < end)) return schoolHoursFallback;
  return { start, split, end, days: weekdays.map(day => values["world.school." + day] === true) };
}
export interface SchoolHours { start: number; split: number; end: number; days: boolean[] }
const schoolHoursFallback: SchoolHours = schoolHours();
