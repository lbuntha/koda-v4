import { shiftDay, type JournalDay } from "./journal";
import { MIN_EVIDENCE } from "./mastery";

export type PerformanceWindow = 7 | 14;

function measure(days: readonly JournalDay[], start: string, end: string, skills: ReadonlySet<string>) {
  let answered = 0;
  let correct = 0;
  let activeDays = 0;
  for (const day of days) {
    if (day.day < start || day.day > end) continue;
    const before = answered;
    for (const lesson of day.lessons) {
      if (!skills.has(lesson.skillId) || lesson.answered <= 0) continue;
      answered += lesson.answered;
      correct += lesson.correctFirstTry;
    }
    if (answered > before) activeDays++;
  }
  const accuracy = answered >= MIN_EVIDENCE ? Math.round(correct * 100 / answered) : null;
  return { start, end, answered, correct, activeDays, accuracy };
}

/** Compare adjacent calendar windows using individual answers as the denominator.
 * Each journal day is already deduplicated across the device and server. */
export function comparePerformance(
  days: readonly JournalDay[], today: string, length: PerformanceWindow, skills: ReadonlySet<string>,
) {
  const current = measure(days, shiftDay(today, 1 - length), today, skills);
  const previous = measure(days, shiftDay(today, 1 - 2 * length), shiftDay(today, -length), skills);
  const points = current.accuracy == null || previous.accuracy == null
    ? null
    : current.accuracy - previous.accuracy;
  return { current, previous, points };
}
