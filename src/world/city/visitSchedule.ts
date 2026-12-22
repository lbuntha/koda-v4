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
  lesson: { skillId: string; lessonId: string; questions: 2 | 3 | 4 | 5 };
}

// Calendar dates avoid DST drift. Each cycle stands alone, even after a long absence.
export function visitWindows(visit: Visit, date: Date, settings: ChildSettings) {
  const day = localDayOf(date);
  const elapsed = (Date.parse(day) - Date.parse(visit.firstDay)) / 86400000;
  const { repeatDays, startMinute, endMinute, lesson } = visit;
  if (!Number.isInteger(repeatDays) || repeatDays < 1 || elapsed < 0 || elapsed % repeatDays !== 0 ||
      !Number.isInteger(startMinute) || !Number.isInteger(endMinute) || startMinute < 0 || endMinute > 1440 ||
      !lesson.skillId || !lesson.lessonId || ![2, 3, 4, 5].includes(lesson.questions)) return [];
  const { allowedHours } = studyDay(settings, date);
  const windows: { day: string; start: number; end: number }[] = [];
  const shift = settings.schoolShift;
  for (let start = startMinute; start < endMinute;) {
    const hour = Math.floor(start / 60);
    const end = Math.min(endMinute, (hour + 1) * 60);
    const school = date.getDay() !== 0 && shift !== "flexible" &&
      hour >= (shift === "afternoon" ? 12 : 7) && hour < (shift === "morning" ? 12 : 17);
    if (!school && hourAllowed(allowedHours, hour)) {
      const previous = windows.at(-1);
      if (previous?.end === start) previous.end = end;
      else windows.push({ day, start, end });
    }
    start = end;
  }
  return windows;
}
