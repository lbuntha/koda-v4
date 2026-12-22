import { schoolHours, type SchoolHours } from "./schoolHours";
import { studyDay, type ChildSettings } from "../../lib/childSettings";
import { localDayOf } from "../../lib/learning/learningLog";
import { hourAllowed } from "../../lib/sessionTime";
import type { CityPlaceId } from "./places";

export interface Visit {
  id: string;
  kind: "visitor" | "event";
  place: CityPlaceId;
  firstDay: string;
  repeatDays: number;
  startMinute: number;
  endMinute: number;
}

// Calendar dates avoid DST drift. Each cycle stands alone, even after a long absence.
export function visitWindows(visit: Visit, date: Date, settings: ChildSettings, school: SchoolHours = schoolHours()) {
  const day = localDayOf(date);
  const elapsed = (Date.parse(day) - Date.parse(visit.firstDay)) / 86400000;
  const { repeatDays, startMinute, endMinute } = visit;
  if (!Number.isInteger(repeatDays) || repeatDays < 1 || elapsed < 0 || elapsed % repeatDays !== 0 ||
      !Number.isInteger(startMinute) || !Number.isInteger(endMinute) || startMinute < 0 || endMinute > 1440) return [];
  const { allowedHours } = studyDay(settings, date);
  const windows: { day: string; start: number; end: number }[] = [];
  const shift = settings.schoolShift;
  const inSession = school.days[date.getDay()] && shift !== "flexible";
  const schoolStart = shift === "afternoon" ? school.split : school.start;
  const schoolEnd = shift === "morning" ? school.split : school.end;
  for (let start = startMinute; start < endMinute;) {
    const hour = Math.floor(start / 60);
    const end = Math.min(endMinute, (hour + 1) * 60,
      ...[schoolStart, schoolEnd].filter(boundary => boundary > start));
    const blocked = inSession && start >= schoolStart && start < schoolEnd;
    if (!blocked && hourAllowed(allowedHours, hour)) {
      const previous = windows.at(-1);
      if (previous?.end === start) previous.end = end;
      else windows.push({ day, start, end });
    }
    start = end;
  }
  return windows;
}
