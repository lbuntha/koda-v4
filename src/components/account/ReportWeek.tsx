import { Minus, TrendingDown, TrendingUp } from "lucide-react";
import { GOOD_WEEK_DAYS, WEEK_DAYS, lastWeek, type ChildReport, type Glance } from "../../lib/childReport";
import { formatNumber, useT } from "../../lib/i18n";
import { shiftDay, type JournalDay } from "../../lib/learning/journal";
import { localDayOf } from "../../lib/learning/learningLog";
import { comparePerformance } from "../../lib/learning/performance";
import { themeSystem } from "../../lib/themeSystem";
import { UIWeekDots } from "../ui";
import { ReportSection } from "./ReportCard";

/** Percentage points either way that count as "about the same": a week holds too few answers to say less. */
const SAME_WITHIN = 5;

/** This week against the one before, as a word. Null when either week has too few answers to compare. */
export function weekTrend(days: readonly JournalDay[], today: string): "up" | "same" | "down" | null {
  const skills = new Set(days.flatMap((day) => day.lessons.map((lesson) => lesson.skillId)));
  const { points } = comparePerformance(days, today, WEEK_DAYS, skills);
  if (points === null) return null;
  return Math.abs(points) <= SAME_WITHIN ? "same" : points > 0 ? "up" : "down";
}

const TREND = {
  up: { icon: TrendingUp, tone: "success" },
  same: { icon: Minus, tone: "primary" },
  down: { icon: TrendingDown, tone: "danger" },
} as const;

/** How the week went, in one sentence, seven days and three numbers. */
export function ReportWeek({ report, summary, days, learnerName, lastSeen }: {
  report: ChildReport;
  summary: Glance;
  days: readonly JournalDay[];
  learnerName: string;
  /** "yesterday", "3 days ago". */
  lastSeen: string;
}) {
  const { t, language } = useT();
  const today = localDayOf(new Date());
  const thisWeek = days.filter((day) => day.day > shiftDay(today, -WEEK_DAYS) && day.day <= today);
  const practised = new Set(report.rhythm.weekDays);
  const trend = weekTrend(days, today);
  const Trend = trend && TREND[trend].icon;
  const numbers = [
    { id: "minutes", value: thisWeek.reduce((sum, day) => sum + day.minutes, 0) },
    { id: "lessons", value: thisWeek.reduce((sum, day) => sum + day.lessons.reduce((n, lesson) => n + lesson.rounds, 0), 0) },
    { id: "books", value: new Set(thisWeek.flatMap((day) => day.books.filter((book) => book.finished).map((book) => book.bookId))).size },
  ];

  return (
    <ReportSection
      id="report-week"
      title={t(`report.glance.tone.${summary.tone}.title`, { name: learnerName })}
      note={t(`report.glance.tone.${summary.tone}.why`, {
        name: learnerName, when: lastSeen, count: summary.counts.struggling, target: GOOD_WEEK_DAYS,
      })}
    >
      <UIWeekDots week={lastWeek().map((day) => practised.has(day))} label={t("journal.thisWeek", { count: report.rhythm.daysThisWeek })} />
      <dl className="grid grid-cols-3 gap-2 text-center">
        {numbers.map(({ id, value }) => (
          <div key={id} className="flex flex-col-reverse justify-end rounded-2xl bg-surface-muted px-2 py-3">
            <dt className="text-xs font-semibold text-muted">{t(`report.week.${id}`)}</dt>
            <dd className="text-2xl font-black tabular-nums text-ink">{formatNumber(value, language)}</dd>
          </div>
        ))}
      </dl>
      {trend && Trend && (
        <p className="flex items-center gap-2 text-sm font-semibold text-ink">
          <Trend aria-hidden className={`h-5 w-5 shrink-0 ${themeSystem.statTile.tone(TREND[trend].tone)}`} />
          {t(`report.week.${trend}`)}
        </p>
      )}
    </ReportSection>
  );
}
