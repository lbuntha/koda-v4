import { useMemo } from "react";
import { ERROR_COPY, type ChildReport } from "../../lib/childReport";
import { useT } from "../../lib/i18n";
import type { ErrorKind } from "../../lib/learning/events";
import { UIDisclosure } from "../ui";
import { PracticeTrend } from "./ReportCharts";
import { ReportPerformance } from "./ReportPerformance";
import { ReviewReport } from "./ReviewReport";
import { lessonNameOf } from "./reportNames";

/** Mistakes named on the page: more than three is a list nobody works through. */
const MISTAKES = 3;

/**
 * What is going wrong, gathered from the lessons that are not settled. Every
 * child makes mistakes on the way to learning something, so a finished lesson's
 * are left out.
 */
function commonMistakes(report: ChildReport): { kind: ErrorKind; count: number }[] {
  const counts = new Map<ErrorKind, number>();
  for (const concept of report.concepts) {
    if (concept.status === "mastered") continue;
    for (const { kind, count } of concept.topErrors) {
      if (kind !== "unknown") counts.set(kind, (counts.get(kind) ?? 0) + count);
    }
  }
  return [...counts].map(([kind, count]) => ({ kind, count })).sort((a, b) => b.count - a.count).slice(0, MISTAKES);
}

/** The figures behind the summary, for the parent who wants them: shut, and not loaded until opened. */
export function ReportMore({ report, learnerId, learnerName }: { report: ChildReport; learnerId: string; learnerName: string }) {
  const { t } = useT();
  const mistakes = useMemo(() => commonMistakes(report), [report]);
  return (
    <UIDisclosure
      lazy
      heading={
        <>
          <span className="block font-bold text-ink">{t("report.more.title")}</span>
          <span className="block text-sm text-muted">{t("report.more.note")}</span>
        </>
      }
    >
      <div className="space-y-4 border-t border-line p-3 sm:p-4">
        {report.rhythm.weeks && <PracticeTrend weeks={report.rhythm.weeks} />}
        {mistakes.length > 0 && (
          <section aria-labelledby="report-mistakes" className="space-y-2">
            <h2 id="report-mistakes" className="font-bold text-ink">{t("report.mistakes")}</h2>
            <ul className="grid gap-2 sm:grid-cols-2">
              {mistakes.map(({ kind }) => (
                <li key={kind} className="rounded-2xl border border-line p-3">
                  <p className="text-sm font-bold text-ink">{ERROR_COPY[kind].label}</p>
                  <p className="mt-1 text-sm text-body">{ERROR_COPY[kind].detail}</p>
                  <p className="mt-1.5 text-sm font-semibold text-ink">{t("report.try", { fix: ERROR_COPY[kind].fix })}</p>
                </li>
              ))}
            </ul>
          </section>
        )}
        <ReviewReport learnerId={learnerId} learnerName={learnerName} lessonName={lessonNameOf} />
        <ReportPerformance learnerId={learnerId} />
      </div>
    </UIDisclosure>
  );
}
