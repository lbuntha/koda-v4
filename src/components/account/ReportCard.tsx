import type { ReactNode } from "react";
import { lastWeek } from "../../lib/childReport";
import { formatDate, useT } from "../../lib/i18n";
import { themeSystem } from "../../lib/themeSystem";
import { KodaWordmark } from "../ui/KodaWordmark";
import { UIArtIcon, UIAvatar } from "../ui";

/** One part of the card, under its own heading. */
export function ReportSection({ id, title, note, children }: { id: string; title: string; note?: string; children: ReactNode }) {
  return (
    <section aria-labelledby={id} className="space-y-3 p-4 sm:p-6">
      <div>
        <h2 id={id} className="text-lg font-black text-ink">{title}</h2>
        {note && <p className="text-sm text-muted">{note}</p>}
      </div>
      {children}
    </section>
  );
}

/** What Koda has to say to the grown-up: one thing to do, and how. */
export function ReportNote({ action, tip }: { action: string; tip?: string }) {
  const { t } = useT();
  return (
    <section aria-labelledby="report-help" className="p-4 sm:p-6">
      <div className="flex items-start gap-3 rounded-2xl bg-indigo-50 p-4 dark:bg-indigo-500/10">
        <UIArtIcon id="kit-hint" className="h-10 w-10" />
        <div className="min-w-0 space-y-1.5">
          <h2 id="report-help" className="text-lg font-black text-ink">{t("report.help.title")}</h2>
          <p className="break-words font-semibold text-ink">{action}</p>
          {tip && <p className="text-sm text-body">{tip}</p>}
        </div>
      </div>
    </section>
  );
}

/**
 * The study report card, laid out as the one a school sends home: whose it is
 * and which week on top, then the week, the subjects and a note to parents.
 */
export function ReportCard({ learnerName, avatarSeed, grade, children }: {
  learnerName: string;
  avatarSeed?: string;
  /** "Grade 2", when the family has said. */
  grade?: string;
  children: ReactNode;
}) {
  const { t, language } = useT();
  const week = lastWeek();
  const day = (key: string) => formatDate(`${key}T12:00:00`, { day: "numeric", month: "short" }, language);
  return (
    <article aria-label={t("report.parent.title")} className={themeSystem.card("default", "overflow-hidden !p-0")}>
      <header className="bg-indigo-700 p-4 text-white sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
          <KodaWordmark onDark className="!h-7" />
          <p className="text-sm font-bold">{t("report.parent.title")}</p>
        </div>
        <div className="mt-4 flex items-center gap-4">
          <UIAvatar name={learnerName} seed={avatarSeed} size="lg" decorative className="!h-20 !w-20 ring-4 ring-white/30" />
          <div className="min-w-0">
            <h1 className="break-words text-2xl font-black leading-tight !text-white">{learnerName}</h1>
            <p className="mt-1 text-sm text-indigo-100">
              {[grade, t("report.card.week", { from: day(week[0]), to: day(week[week.length - 1]) })].filter(Boolean).join(" · ")}
            </p>
          </div>
        </div>
      </header>
      <div className="divide-y divide-line">{children}</div>
    </article>
  );
}
