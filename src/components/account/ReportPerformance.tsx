import { useState } from "react";
import { formatDate, formatNumber, useT } from "../../lib/i18n";
import { useLearningJournal } from "../../lib/learningJournal";
import { localDayOf } from "../../lib/learning/learningLog";
import { MIN_EVIDENCE } from "../../lib/learning/mastery";
import { comparePerformance, teachingProgress, type PerformanceWindow } from "../../lib/learning/performance";
import { themeSystem } from "../../lib/themeSystem";
import { SKILLS } from "../../skills/registry";
import { skillTitle, useInstalledSkills } from "../../lib/skillStore";
import { UISelect, UITabs } from "../ui";

const windows = ["7", "14"] as const;

export function ReportPerformance({ learnerId }: { learnerId: string }) {
  const { t, language } = useT();
  const { journal, settled, offline, teaching } = useLearningJournal(learnerId, { teaching: true });
  const installed = useInstalledSkills();
  const [length, setLength] = useState<PerformanceWindow>(7);
  const [filter, setFilter] = useState("");
  const played = new Set(journal.days.flatMap(day => day.lessons.filter(l => l.answered > 0).map(l => l.skillId)));
  const skills = SKILLS.filter(skill => played.has(skill.manifest.id));
  const selected = skills.some(s => s.manifest.id === filter) ? filter : "";
  const ids = new Set(selected ? [selected] : skills.map(s => s.manifest.id));
  const { current, previous, points } = comparePerformance(journal.days, localDayOf(new Date()), length, ids);
  const outcomes = teachingProgress(teaching ?? [], current, ids);
  const date = (day: string) => formatDate(new Date(day + "T12:00:00"), { month: "short", day: "numeric" }, language);
  const description = points == null
    ? t("report.performance.minimum", { count: MIN_EVIDENCE })
    : points === 0 ? t("report.performance.steady")
    : t(points > 0 ? "report.performance.higher" : "report.performance.lower", { count: Math.abs(points) });

  return (
    <section aria-labelledby="performance-title" className={themeSystem.card("default", "space-y-4 p-4 sm:p-5")}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 id="performance-title" className="koda-admin-section-title text-ink">{t("report.performance.title")}</h2>
        {settled && !offline && skills.length > 0 && (
          <div className="flex flex-wrap items-center gap-2">
            {skills.length > 1 && (
              <UISelect aria-label={t("report.performance.skill")} value={selected}
                onChange={e => setFilter(e.target.value)} className="min-w-0 sm:!w-52">
                <option value="">{t("report.performance.all")}</option>
                {skills.map(({ manifest }) => (
                  <option key={manifest.id} value={manifest.id}>
                    {skillTitle(manifest.name, installed.find(entry => entry.id === manifest.id))}
                  </option>
                ))}
              </UISelect>
            )}
            <UITabs label={t("report.performance.period")} value={String(length) as typeof windows[number]}
              items={windows.map(id => ({ id, label: t("report.performance.days", { count: Number(id) }) }))}
              onChange={id => setLength(id === "7" ? 7 : 14)} />
          </div>
        )}
      </div>
      {!settled || offline || !skills.length ? (
        <p role="status" className="koda-admin-label text-body">
          {t(!settled ? "report.performance.loading" : offline ? "report.performance.offline" : "report.performance.empty")}
        </p>
      ) : (
        <div aria-live="polite" className="space-y-3">
          <p className="koda-admin-label text-body">{t("report.performance.basis")}</p>
          {[current, previous].map((period, i) => (
            <div key={period.start} className="space-y-1.5">
              <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
                <div className="koda-admin-label text-ink">
                  {t(i === 0 ? "report.performance.current" : "report.performance.previous")}
                  <span className="ml-2 text-body">{date(period.start)} – {date(period.end)}</span>
                </div>
                <strong className="koda-admin-metric tabular-nums text-ink">
                  {period.accuracy === null ? "—" : `${formatNumber(period.accuracy)}%`}
                </strong>
              </div>
              <div aria-hidden="true" className="h-2.5 overflow-hidden rounded-full bg-surface-muted">
                {period.accuracy !== null && <div className={`h-full rounded-full ${i === 0 ? "bg-indigo-600" : "bg-indigo-300"}`}
                  style={{ width: `${period.accuracy}%` }} />}
              </div>
              <p className="koda-admin-label text-body">
                {period.answered
                  ? t("report.performance.evidence", { right: period.correct, total: period.answered, count: period.activeDays })
                  : t("report.performance.noRounds")}
              </p>
            </div>
          ))}
          <p className="koda-admin-label rounded-xl bg-surface-muted px-3 py-2 text-ink">{description}</p>
          {outcomes && <TeachingProgress outcomes={outcomes} days={length} />}
        </div>
      )}
    </section>
  );
}

function TeachingProgress({ outcomes, days }: {
  outcomes: NonNullable<ReturnType<typeof teachingProgress>>;
  days: PerformanceWindow;
}) {
  const { t, language } = useT();
  const rows = [
    ["assisted", outcomes.helpedCorrect, outcomes.shown],
    ["independent", outcomes.independent, outcomes.checks],
    ["retained", outcomes.retained, outcomes.reviews],
  ] as const;
  return (
    <section aria-labelledby="teaching-title" className="space-y-2 border-t border-line pt-4">
      <h3 id="teaching-title" className="font-bold text-ink">{t("report.teaching.title", { count: days })}</h3>
      <p className="koda-admin-label text-body">{t("report.teaching.basis")}</p>
      <dl className="divide-y divide-line">
        {rows.map(([key, correct, total]) => (
          <div key={key} className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1 py-2">
            <dt className="koda-admin-label text-body">{t(`report.teaching.${key}`)}</dt>
            <dd className="text-sm font-bold tabular-nums text-ink">
              {total ? t("report.teaching.ratio", {
                right: formatNumber(correct, language), total: formatNumber(total, language),
              }) : t("report.teaching.waiting")}
            </dd>
          </div>
        ))}
      </dl>
      <p className="koda-admin-label rounded-xl bg-surface-muted px-3 py-2 text-ink">
        {t(`report.teaching.tip.${outcomes.tip}`)}
      </p>
    </section>
  );
}
