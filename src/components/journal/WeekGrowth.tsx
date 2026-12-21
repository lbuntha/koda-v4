import { useEffect, useReducer } from "react";
import { Brain, CalendarCheck, CircleCheck } from "lucide-react";
import { useT } from "../../lib/i18n";
import { readReview } from "../../lib/learning/review";
import { themeSystem } from "../../lib/themeSystem";
import { growthFor } from "../../world/city/learning/growth";
import { UIStatTile } from "../ui";

/** At most this many lesson names on a line, so the card stays short. */
const NAMES = 3;

/**
 * SC9-03 · A parent's week: days practised, mistakes fixed and reviews
 * remembered, counted apart (practice, correction, retention), with the
 * lessons named. Fixed and remembered come from SC9-00's growth fold over the
 * child's synced review record, the same fold the child's own card draws, so a
 * parent's phone and the child's tablet cannot disagree. Days come from the
 * journal the page already holds. Nothing is ranked or scored against others,
 * and an empty week says so plainly instead of showing failing zeros.
 */
export function WeekGrowth({ learnerId, daysPractised, lessonName }: {
  learnerId: string;
  /** Days with learning in the last seven, from the journal. */
  daysPractised: number;
  lessonName(skillId: string, lessonId: string): string | null;
}) {
  const { t } = useT();
  const [, refresh] = useReducer((n: number) => n + 1, 0);
  useEffect(() => {
    /* A pulled copy of the child's review record lands as a storage nudge. */
    const onStorage = (e: StorageEvent) => {
      if (!e.key || e.key.endsWith(`__${learnerId}`)) refresh();
    };
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, [learnerId]);

  const growth = growthFor({ learner: learnerId, events: [], review: readReview(learnerId), days: 7 });
  const names = (refs: readonly { skillId: string; lessonId: string }[]) =>
    [...new Set(refs.map((r) => lessonName(r.skillId, r.lessonId)).filter((n): n is string => Boolean(n)))].slice(0, NAMES);
  const fixed = names(growth.fixed.map((f) => {
    const cut = f.key.indexOf("/");
    return { skillId: f.key.slice(0, cut), lessonId: f.key.slice(cut + 1) };
  }));
  const remembered = names(growth.remembered);
  const lines = [
    { label: t("journal.growth.fixedLine"), tone: "bg-emerald-600", names: fixed },
    { label: t("journal.growth.rememberedLine"), tone: "bg-violet-600", names: remembered },
  ].filter((line) => line.names.length > 0);

  return (
    <section aria-label={t("journal.growth.title")} className={themeSystem.card("default", "space-y-3 p-4")}>
      <div>
        <h2 className="text-base font-black text-ink">{t("journal.growth.title")}</h2>
        <p className="text-sm text-muted">{t("journal.growth.intro")}</p>
      </div>
      <div className="grid gap-2 sm:grid-cols-3">
        <UIStatTile icon={<CalendarCheck />} value={daysPractised} label={t("journal.growth.days", { count: daysPractised })} />
        <UIStatTile icon={<CircleCheck />} tone="success" value={growth.fixed.length} label={t("journal.growth.fixed", { count: growth.fixed.length })} />
        <UIStatTile icon={<Brain />} value={growth.remembered.length} label={t("journal.growth.remembered", { count: growth.remembered.length })} />
      </div>
      {lines.length > 0 ? (
        <ul className="space-y-1.5">
          {lines.map((line) => (
            <li key={line.label} className="flex items-baseline gap-2 text-sm">
              <span className={`shrink-0 rounded-full px-2.5 py-0.5 text-xs font-bold text-white ${line.tone}`}>{line.label}</span>
              <span className="min-w-0 text-ink">{line.names.join(", ")}</span>
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-sm text-muted">{t("journal.growth.empty")}</p>
      )}
    </section>
  );
}
