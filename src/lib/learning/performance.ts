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

export interface TeachingDay {
  day: string;
  skillId: string;
  shown: number;
  helpedCorrect: number;
  checks: number;
  independent: number;
  reviews: number;
  retained: number;
}

/** Each follow-up belongs to the day of the original aid. Keep the three denominators separate. */
export function teachingProgress(rows: readonly TeachingDay[], period: { start: string; end: string }, skills: ReadonlySet<string>) {
  const totals = { shown: 0, helpedCorrect: 0, checks: 0, independent: 0, reviews: 0, retained: 0 };
  for (const row of rows) {
    if (row.day < period.start || row.day > period.end || !skills.has(row.skillId)) continue;
    totals.shown += row.shown;
    totals.helpedCorrect += row.helpedCorrect;
    totals.checks += row.checks;
    totals.independent += row.independent;
    totals.reviews += row.reviews;
    totals.retained += row.retained;
  }
  if (!totals.shown) return null;
  // Suggest a next step without interpreting an unobserved follow-up as a missed answer.
  const tip = !totals.helpedCorrect ? "together"
    : totals.reviews ? (totals.retained === totals.reviews ? "explain" : "revisit")
    : totals.checks && totals.independent === totals.checks ? "tomorrow" : "try";
  return { ...totals, tip };
}
