import React, { useState } from "react";

import { GOOD_WEEK_DAYS, WEEK_DAYS } from "../../lib/childReport";
import { useT } from "../../lib/i18n";
import { themeSystem } from "../../lib/themeSystem";

/* The chart sits in the theme's stat-tile frame, standing as a block. */
const FRAME = themeSystem.statTile.tile("default", "!block");

/**
 * Is the habit growing? Days practised per week against the goal, oldest on the
 * left, this week on the right. Weeks, not days: one bad Tuesday is noise, a
 * falling month is a conversation. Plain HTML, because one small chart does not
 * justify a library on a slow phone connection.
 */
export const PracticeTrend: React.FC<{ weeks: number[] }> = ({ weeks }) => {
  const { t } = useT();
  const last = weeks.length - 1;
  const [active, setActive] = useState(last);
  const label = (i: number) =>
    i === last ? t("report.glance.thisWeek") : t("report.glance.weeksAgo", { count: last - i });
  const goal = (GOOD_WEEK_DAYS / WEEK_DAYS) * 100;

  return (
    <figure className={FRAME}>
      <figcaption className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-0.5">
        <span className="text-sm font-bold text-ink">{t("report.glance.trendTitle")}</span>
        {/* The readout: the hovered or tapped week, this week until then. */}
        <span className="text-xs tabular-nums text-muted" aria-live="polite">
          {label(active)} · <b className="text-ink">{t("report.glance.daysIn", { count: weeks[active] ?? 0 })}</b>
        </span>
      </figcaption>
      <p className="mt-0.5 text-[11px] leading-snug text-muted">
        {t("report.glance.trendNote", { target: GOOD_WEEK_DAYS })}
      </p>

      <div className="relative mt-3 h-28" onMouseLeave={() => setActive(last)}>
        {/* Recessive baseline and the goal line. */}
        <div className="pointer-events-none absolute inset-x-0 bottom-0 border-t border-line" />
        <div
          className="pointer-events-none absolute inset-x-0 border-t-2 border-dashed border-emerald-500"
          style={{ bottom: `${goal}%` }}
        >
          <span className={`absolute bottom-full left-0 mb-0.5 rounded bg-surface px-1 text-[10px] font-bold leading-tight ${themeSystem.statTile.tone("success")}`}>
            {t("report.glance.trendGoal")} {GOOD_WEEK_DAYS}
          </span>
        </div>
        <ol className="absolute inset-0 flex items-end gap-[2px]">
          {weeks.map((days, i) => (
            <li key={i} className="flex h-full flex-1 items-end justify-center">
              {/* The hit target is the whole column, not the bar: a week with
                  no practice still has to be tappable. */}
              <button
                type="button"
                onMouseEnter={() => setActive(i)}
                onFocus={() => setActive(i)}
                onClick={() => setActive(i)}
                aria-label={`${label(i)}: ${t("report.glance.daysIn", { count: days })}`}
                className="flex h-full w-full cursor-pointer items-end justify-center rounded-md transition hover:bg-surface-muted focus-visible:outline-2 focus-visible:outline-indigo-500"
              >
                <span
                  className={`block w-3/5 max-w-8 rounded-t-[4px] transition-colors ${
                    i === active ? "bg-indigo-500" : "bg-indigo-200 dark:bg-indigo-500/40"
                  }`}
                  style={{ height: days > 0 ? `${(Math.min(days, WEEK_DAYS) / WEEK_DAYS) * 100}%` : "2px" }}
                />
              </button>
            </li>
          ))}
        </ol>
      </div>
      <div className="mt-1 flex justify-between text-[10px] font-semibold text-muted">
        <span>{label(0)}</span>
        <span>{label(last)}</span>
      </div>
    </figure>
  );
};
