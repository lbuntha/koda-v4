/**
 * "What's left" for a whole course, at the top of its page in the Language
 * Studio: how many stops are live, ready to publish, not checked, missing a
 * picture or missing a voice. Each count opens its stops; a stop opens in its
 * unit, as from the unit's own list.
 *
 * Counted with the unit page's own filters (`stopFacts`, `passesFilter`) over
 * every unit, so the numbers always agree with what a unit shows. One request
 * (the course's stops and their problems); the last copy shows at once.
 */

import React, { useEffect, useMemo, useState } from "react";
import { CheckCircle2, CircleDashed, ImageOff, ListChecks, Radio, Send, VolumeX } from "lucide-react";
import { useT } from "../../lib/i18n";
import { themeSystem } from "../../lib/themeSystem";
import { messageOf } from "../../rebus/studio/useStudioAction";
import { isCheck } from "./aiFill";
import { useCourseSettings } from "./ClipControls";
import { passesFilter, stopFacts, stopName, symbolOf, type StopFilter } from "./stopFilters";
import { PathStudioAPI, type StudioStop, type StudioUnit } from "./studioApi";
import { cacheKeys, StudioCache } from "./studioCache";

type Count = Exclude<StopFilter, "all">;
/** What is done, then what is waiting. */
const COUNTS: { key: Count; icon: React.ReactNode }[] = [
  { key: "live", icon: <Radio className="h-4 w-4" aria-hidden /> },
  { key: "ready", icon: <Send className="h-4 w-4" aria-hidden /> },
  { key: "notChecked", icon: <CircleDashed className="h-4 w-4" aria-hidden /> },
  { key: "missingPictures", icon: <ImageOff className="h-4 w-4" aria-hidden /> },
  { key: "missingVoices", icon: <VolumeX className="h-4 w-4" aria-hidden /> },
];
/** For these, 0 is done; for "ready" and "live", a count is good news, never a tick. */
const TO_DO = new Set<Count>(["notChecked", "missingPictures", "missingVoices"]);

interface Checked {
  stops: StudioStop[];
  problems: Record<string, string[]>;
}

export interface ChecklistStop {
  id: string;
  unit: StudioUnit;
}

/** Each count's stops, in teaching order (unit by unit, each unit's own order). */
export function checklistOf(
  units: readonly StudioUnit[],
  data: Checked,
  facts: (row: StudioStop | undefined, problems: string[] | undefined) => ReturnType<typeof stopFacts>,
): Record<Count, ChecklistStop[]> {
  const rows = new Map(data.stops.map((s) => [s.id, s]));
  const out: Record<Count, ChecklistStop[]> = { live: [], ready: [], notChecked: [], missingPictures: [], missingVoices: [] };
  for (const unit of units) {
    for (const id of unit.stops) {
      const f = facts(rows.get(id), data.problems[id]);
      for (const { key } of COUNTS) if (passesFilter(f, key)) out[key].push({ id, unit });
    }
  }
  return out;
}

export const CourseChecklist: React.FC<{
  course: string;
  units: readonly StudioUnit[];
  unitTitle(unit: StudioUnit): string;
  onOpenStop(unitId: string, stopId: string): void;
}> = ({ course, units, unitTitle, onOpenStop }) => {
  const { t, language: lang } = useT();
  const settings = useCourseSettings();
  const [data, setData] = useState<Checked | null>(() => StudioCache.get<Checked>(cacheKeys.checklist(course)) ?? null);
  const [open, setOpen] = useState<Count | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    let live = true;
    PathStudioAPI.courseStops(course)
      .then((r) => {
        const next = { stops: r.stops, problems: r.problems ?? {} };
        StudioCache.set(cacheKeys.checklist(course), next, false);
        if (live) setData(next);
      })
      .catch((e) => live && setError(messageOf(e)));
    return () => {
      live = false;
    };
  }, [course]);

  const lists = useMemo(() => (data ? checklistOf(units, data, (row, problems) => stopFacts(row, problems, settings)) : null), [units, data, settings]);
  const rows = useMemo(() => new Map((data?.stops ?? []).map((s) => [s.id, s])), [data]);
  const total = units.reduce((n, u) => n + u.stops.length, 0);
  const liveUnits = units.filter((u) => u.published).length;
  if (!units.length) return null;

  return (
    <section aria-labelledby="checklist-title" className={themeSystem.card("default", "space-y-3 p-4")}>
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h3 id="checklist-title" className="font-black text-ink">
          {t("khmerPathStudio.checklist.title")}
        </h3>
        <span className="text-sm text-muted">
          {t("khmerPathStudio.checklist.stops", { n: String(total) })} · {t("khmerPathStudio.checklist.units", { live: String(liveUnits), total: String(units.length) })}
        </span>
      </div>
      {error && !lists ? (
        <p role="alert" className={themeSystem.flash("error")}>
          {error}
        </p>
      ) : null}
      {!lists ? (
        <p className="text-sm text-muted">{t("khmerPathStudio.checklist.loading")}</p>
      ) : (
        <>
          <div className="flex flex-wrap gap-2" role="group" aria-label={t("khmerPathStudio.checklist.title")}>
            {COUNTS.map(({ key, icon }) => {
              const n = lists[key].length;
              const done = TO_DO.has(key) && n === 0;
              const on = open === key;
              return (
                <button
                  key={key}
                  type="button"
                  aria-pressed={on}
                  disabled={n === 0}
                  onClick={() => setOpen(on ? null : key)}
                  className={`inline-flex min-h-11 items-center gap-2 rounded-full border px-4 text-sm font-bold transition-colors ${
                    on
                      ? "border-indigo-600 bg-indigo-50 text-indigo-900 dark:bg-indigo-950 dark:text-indigo-100"
                      : done
                        ? "border-emerald-300 bg-emerald-50 text-emerald-900 dark:border-emerald-800 dark:bg-emerald-950 dark:text-emerald-100"
                        : "border-line bg-surface text-ink hover:border-indigo-400"
                  } disabled:cursor-default`}
                >
                  {done ? <CheckCircle2 className="h-4 w-4" aria-hidden /> : icon}
                  {t(`khmerPathStudio.filter.${key}`)} <span className="tabular-nums">{n}</span>
                </button>
              );
            })}
          </div>
          {open ? (
            <ul className="max-h-80 space-y-1 overflow-y-auto" aria-label={t(`khmerPathStudio.filter.${open}`)}>
              {lists[open].map(({ id, unit }) => (
                <li key={id}>
                  <button
                    type="button"
                    onClick={() => onOpenStop(unit.id, id)}
                    className="flex w-full min-h-11 items-center gap-3 rounded-xl px-3 text-left hover:bg-indigo-50 dark:hover:bg-indigo-950"
                  >
                    <span lang={settings.language} className="grid w-10 shrink-0 place-items-center truncate text-xl font-black text-ink">
                      {/* A unit's check has no letter of its own: its mark, not its id. */}
                      {isCheck(id) ? <ListChecks className="h-5 w-5 text-indigo-600 dark:text-indigo-400" aria-hidden /> : symbolOf(id, rows.get(id))}
                    </span>
                    <span className="min-w-0 flex-1 truncate font-bold text-ink">{stopName(id, rows.get(id), lang, settings.language, t)}</span>
                    <span className="shrink-0 truncate text-xs text-muted">{unitTitle(unit)}</span>
                  </button>
                </li>
              ))}
            </ul>
          ) : null}
        </>
      )}
    </section>
  );
};
