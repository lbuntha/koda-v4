import { ArrowRight, CheckCircle2, Lightbulb, Target } from "lucide-react";
import { ERROR_COPY, evidenceGap, nextStep, rightFirstTime, type ChildReport, type Glance, type NextMove } from "../../lib/childReport";
import { useT } from "../../lib/i18n";
import type { ConceptMastery, MasteryStatus } from "../../lib/learning/mastery";
import { themeSystem } from "../../lib/themeSystem";
import type { TeachingBand } from "../../skills/kit/teaching";

export const BAND_FILL: Record<MasteryStatus, string> = {
  mastered: "bg-emerald-500",
  practising: "bg-indigo-500",
  learning: "bg-sky-400",
  struggling: "bg-rose-500",
  "not-started": "bg-line",
};

const bands = ["mastered", "practising", "learning", "struggling"] as const;

interface Props {
  report: ChildReport;
  summary: Glance;
  learnerName: string;
  band?: TeachingBand;
  move: NextMove | null;
  lessonOf(key: string): string;
  onJump(status: MasteryStatus): void;
}

/** The overview names one strength and the same focus as the weekly action.
 * These are cumulative results. The comparison below uses dated rounds. */
export function ReportGlance({ report, summary, learnerName, band, move, lessonOf, onJump }: Props) {
  const { t } = useT();
  const strength = report.concepts
    .filter(c => c.status === "mastered" && !evidenceGap(c))
    .sort((a, b) => (b.lastSeenTs ?? "").localeCompare(a.lastSeenTs ?? "") || b.questionsAnswered - a.questionsAnswered)[0];
  const focus = report.concepts.find(c => c.conceptKey === move?.conceptKey);
  const early = summary.judgedAnswers === 0;
  const recurring = focus && !evidenceGap(focus)
    ? focus.topErrors.find(error => error.kind !== "unknown" && error.count >= 2)
    : undefined;
  const homeTip = recurring ? ERROR_COPY[recurring.kind]?.fix : undefined;
  const highlight = (concept: ConceptMastery, positive: boolean) => {
    const gap = evidenceGap(concept);
    return (
      <button type="button" onClick={() => onJump(concept.status)}
        className="min-w-0 space-y-1 rounded-2xl border border-line p-3 text-left transition hover:bg-surface-muted">
        <span className="koda-admin-label flex items-center gap-2 text-body">
          {positive
            ? <CheckCircle2 aria-hidden className="koda-admin-icon-success h-5 w-5 shrink-0" />
            : <Target aria-hidden className="koda-admin-icon-primary h-5 w-5 shrink-0" />}
          {t(positive ? "report.parent.strength" : gap ? "report.parent.exploring" : "report.parent.focus")}
          <ArrowRight aria-hidden className="ml-auto h-4 w-4 shrink-0" />
        </span>
        <span className="koda-admin-card-title block break-words text-ink">{lessonOf(concept.conceptKey)}</span>
        <span className="koda-admin-label block text-body">
          {gap ? nextStep(concept) : t("report.performance.evidence", {
            right: rightFirstTime(concept), total: concept.questionsAnswered, count: concept.daysPractised,
          })}
        </span>
      </button>
    );
  };

  return (
    <section className={themeSystem.card("default", "space-y-4 p-4 sm:p-5")}>
      <h2 className="koda-admin-section-title text-ink">
        {early ? t("report.glance.tone.early.title", { name: learnerName }) : t("report.parent.overall")}
      </h2>
      <div className={strength && focus ? "grid gap-3 sm:grid-cols-2" : "grid gap-3"}>
        {strength && highlight(strength, true)}
        {focus && highlight(focus, false)}
      </div>
      {move && (
        <div className="flex items-start gap-3 rounded-2xl bg-surface-muted p-4">
          <Lightbulb className="koda-admin-icon-primary h-5 w-5 shrink-0" aria-hidden />
          <div className="min-w-0 space-y-1">
            <h3 className="koda-admin-card-title text-ink">{t("report.glance.toDo")}</h3>
            <p className="text-sm text-ink">{move.action}</p>
            <p className="koda-admin-label text-body">{homeTip ?? (band ? t(`report.parent.${band}`) : move.why)}</p>
          </div>
        </div>
      )}
      <div className="flex flex-wrap gap-2">
        {bands.map(status => summary.counts[status] > 0 && (
          <button type="button" key={status} onClick={() => onJump(status)}
            className="koda-admin-chip flex min-h-10 items-center gap-2 rounded-full border border-line px-3 text-body hover:bg-surface-muted">
            <span className={`h-2 w-2 rounded-full ${BAND_FILL[status]}`} aria-hidden />
            {t(`report.status.${status}.label`)}
            <span className="font-semibold tabular-nums text-ink">{summary.counts[status]}</span>
          </button>
        ))}
      </div>
    </section>
  );
}
