import { gradeName } from "../../lib/grades";
import React, { useEffect, useMemo, useState } from "react";
import { ArrowLeft } from "lucide-react";

import {
  ERROR_COPY,
  evidenceGap,
  fetchChildReport,
  glance,
  whatNext,
  withLearningDays,
  type ChildReport,
} from "../../lib/childReport";
import { hasRead } from "../../lib/childKnowledge";
import { formatDate, translate, useT } from "../../lib/i18n";
import { AskAtHome } from "../../library/AskAtHome";
import { lastStory } from "../../library/homeQuestion";
import { useShelf } from "../../library/bookStore";
import { ChildSettingsAPI } from "../../lib/childSettings";
import { useLearningGrade } from "../../lib/learningGrade";
import { useLearningJournal } from "../../lib/learningJournal";
import { ApiError, usePermissions } from "../../lib/sync";
import { themeSystem } from "../../lib/themeSystem";
import { teachingBandFor } from "../../skills/kit/teaching";
import { ageFromBirthYear } from "../../skills/viewer";
import { fetchChildTrace, type ChildTraceItem } from "../../trace/data/api";
import { PaintingsReport } from "../../trace/report/PaintingsReport";
import { CityWeek } from "../../world/city/program/CityWeek";
import { LearningJournal } from "../journal/LearningJournal";
import { UIArtIcon, UIButton, UITabs } from "../ui";
import { ChildRewardsCard } from "./ChildRewardsCard";
import { NoAccess } from "./NoAccess";
import { readingTip } from "./ReadingReport";
import { ReportKnowledge } from "./ReportKnowledge";
import { ReportMore } from "./ReportMore";
import { ReportCard, ReportNote } from "./ReportCard";
import { ReportWeek } from "./ReportWeek";
import { ShareWeekButton } from "./ShareWeekCard";
import { VoiceNotesCard } from "./VoiceNotesCard";
import { conceptNames } from "./reportNames";

/**
 * One child's learning, for the adult who looks after them.
 *
 * The first screen is a study report card: how the week is going, a mark for
 * each subject, and one thing a parent can do. Lesson names open from a
 * subject; figures and comparisons stay shut under "More details".
 *
 * Two rules shape it. The child never sees a score, only the parent does. And
 * nothing is claimed that the record cannot support: where there are too few
 * answers, the page says "just started" rather than rounding them into a
 * verdict.
 */

const reportViews = ["overview", "work", "rewards"] as const;
type ReportView = typeof reportViews[number];

export interface ChildReportPageProps {
  birthYear?: number | null;
  learnerId: string;
  learnerName: string;
  avatarSeed?: string;
  /** Back to wherever the reader came from. Omitted when the page stands alone. */
  onBack?: () => void;
}

/** "3 days ago", and "today" rather than "0 days ago". */
const sinceWords = (iso?: string, now: Date = new Date()): string => {
  if (!iso) return translate("report.since.never");
  const then = new Date(iso);
  if (Number.isNaN(then.getTime())) return translate("report.since.never");
  const days = Math.floor((now.getTime() - then.getTime()) / 86_400_000);
  if (days <= 0) return translate("report.since.today");
  if (days === 1) return translate("report.since.yesterday");
  if (days < 7) return translate("report.since.daysAgo", { count: days });
  if (days < 14) return translate("report.since.lastWeek");
  return formatDate(then, { day: "numeric", month: "short" });
};

/** The child's letters and drawings. Empty when they cannot be reached: the rest of the report still stands. */
function useChildTrace(learnerId: string, enabled: boolean): ChildTraceItem[] {
  const [items, setItems] = useState<ChildTraceItem[]>([]);
  useEffect(() => {
    if (!enabled) return;
    const controller = new AbortController();
    setItems([]);
    fetchChildTrace(learnerId, controller.signal)
      .then((next) => !controller.signal.aborted && setItems(next))
      .catch(() => undefined);
    return () => controller.abort();
  }, [learnerId, enabled]);
  return items;
}

export const ChildReportPage: React.FC<ChildReportPageProps> = ({ learnerId, learnerName, birthYear, avatarSeed, onBack }) => {
  const { can } = usePermissions();
  const { t, language } = useT();
  const canRead = can("learner_data:read");
  const [fetched, setFetched] = useState<ChildReport | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [view, setView] = useState<ReportView>("overview");
  const grade = useLearningGrade(learnerId) ?? ChildSettingsAPI.for(learnerId).schoolGrade;
  const gradeLabel = grade == null ? undefined : gradeName(t, grade);
  const trace = useChildTrace(learnerId, canRead);
  const { journal, settled } = useLearningJournal(canRead ? learnerId : null);
  const shelf = useShelf();
  const story = useMemo(() => lastStory(journal.days, shelf), [journal, shelf]);
  const names = useMemo(conceptNames, [language]);
  const lessonOf = (key: string) => names.get(key)?.lesson ?? key;

  useEffect(() => {
    if (!canRead) return;
    const controller = new AbortController();
    setFetched(null);
    setError(null);
    fetchChildReport(learnerId, controller.signal)
      .then((next) => {
        if (!controller.signal.aborted) setFetched(next);
      })
      .catch((err) => {
        if (controller.signal.aborted) return;
        const problem = err as ApiError;
        setError(problem.isOffline ? t("report.offline") : problem.message);
      });
    return () => controller.abort();
  }, [canRead, learnerId]);

  /* Waits for the journal as well: "hasn't played lately" must not flash up and then be taken back. */
  const report = useMemo(
    () => (fetched?.learnerId === learnerId && settled
      ? withLearningDays(fetched, [...(fetched.reading?.readingDates ?? []), ...journal.days.map((day) => day.day)])
      : null),
    [fetched, learnerId, settled, journal],
  );

  if (!canRead) {
    return <NoAccess title={t("report.progressOf", { name: learnerName })} permission="learner_data:read" what={t("report.noAccess")} />;
  }

  const started = report !== null && (report.rhythm.days.length > 0 || report.rhythm.questionsEver > 0 || trace.length > 0 || hasRead(report.reading));
  const move = report ? whatNext(report, learnerName, lessonOf) : null;
  const focus = report?.concepts.find((concept) => concept.conceptKey === move?.conceptKey);
  const recurring = focus && evidenceGap(focus) === 0
    ? focus.topErrors.find((mistake) => mistake.kind !== "unknown" && mistake.count >= 2)
    : undefined;
  const band = teachingBandFor(birthYear ? ageFromBirthYear(birthYear) : undefined);
  const help = move
    ? { action: move.action, tip: recurring ? ERROR_COPY[recurring.kind].fix : band ? t(`report.parent.${band}`) : move.why }
    : report?.reading ? { action: readingTip(report.reading, t) } : null;

  return (
    <div className="min-h-full bg-canvas p-4 md:p-8">
      <div className="mx-auto max-w-5xl space-y-4">
        {onBack && (
          <UIButton variant="secondary" size="sm" icon={<ArrowLeft />} onClick={onBack}>
            {t("reader.back")}
          </UIButton>
        )}

        <UITabs<ReportView>
          label={t("report.parent.title")}
          items={reportViews.map((id) => ({ id, label: t(`report.parent.${id}`) }))}
          value={view}
          onChange={setView}
        />

        {view === "overview" && (
          <>
            {error && <p className={themeSystem.flash("error")}>{error}</p>}
            {!report && !error && (
              <p role="status" className={themeSystem.card("default", "p-8 text-center text-sm text-muted")}>
                {t("report.loading", { name: learnerName })}
              </p>
            )}
            {report && (
              <ReportCard learnerName={learnerName} avatarSeed={avatarSeed} grade={gradeLabel}>
                {started ? (
                  <>
                    <ReportWeek report={report} summary={glance(report)} days={journal.days} learnerName={learnerName} lastSeen={sinceWords(report.rhythm.lastSeenTs)} />
                    <ReportKnowledge report={report} trace={trace} learnerName={learnerName} lessonOf={lessonOf} />
                    {help && <ReportNote {...help} />}
                    {story && <div className="p-4 sm:p-6"><AskAtHome book={story} learnerName={learnerName} /></div>}
                    {report.rhythm.daysThisWeek > 0 && (
                      <div className="flex justify-end p-4 sm:px-6"><ShareWeekButton report={report} /></div>
                    )}
                  </>
                ) : (
                  <div className="p-8 text-center">
                    <UIArtIcon id="kit-report" className="mx-auto block h-14 w-14" />
                    <h2 className="mt-3 text-lg font-semibold text-ink">{t("common.nothingYet")}</h2>
                    <p className="mx-auto mt-1 max-w-md text-sm text-muted">{t("report.emptyNote", { name: learnerName })}</p>
                  </div>
                )}
              </ReportCard>
            )}
            {report && started && <ReportMore report={report} learnerId={learnerId} learnerName={learnerName} />}
            {report && <CityWeek learnerId={learnerId} />}
          </>
        )}

        {view === "work" && (
          <>
            <LearningJournal learnerId={learnerId} learnerName={learnerName} />
            <VoiceNotesCard learnerId={learnerId} learnerName={learnerName} />
            <PaintingsReport learnerId={learnerId} learnerName={learnerName} />
          </>
        )}
        {view === "rewards" && <ChildRewardsCard learnerId={learnerId} learnerName={learnerName} />}
      </div>
    </div>
  );
};
