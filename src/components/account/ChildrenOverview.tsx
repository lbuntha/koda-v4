import React, { useEffect, useState } from "react";
import { CheckCircle2, Flame, Plus } from "lucide-react";
import { themeSystem } from "../../lib/themeSystem";
import { UIAvatar, UIBanner, UIButton, UIArtIcon } from "../ui";
import { usePermissions, useSession } from "../../lib/sync";
import {
  cachedChildrenOverview,
  refreshChildrenOverview,
  subscribeFamilyChanged,
  isChildrenOverview,
  type ChildOverview,
  type StoredOverview,
} from "../../lib/childrenOverview";
import { translate, useT } from "../../lib/i18n";
import { ChildSettingsAPI, type StudyDay } from "../../lib/childSettings";
import { effectiveCap, hourLabel, useFreePlanMinutes } from "../../lib/sessionTime";
import { useStreakOn } from "../../lib/streak";

/**
 * "Your children" — the first thing a parent sees on Home.
 *
 * One row per child: today's time, a met goal and a streak worth naming, or how
 * long it has been. Above them at most one banner, for a child away longer than
 * the absence threshold, worded by the absence message an admin can edit. A
 * tap opens that child's report.
 *
 * Parents only (`learner:create`). A family with no children gets an invitation
 * rather than a heading with nothing under it — this is the first thing a
 * parent sees on their first day, and the one action they need to take.
 *
 * Only once the answer is actually known. `data` is null while the first fetch
 * is in flight, and drawing "add your first child" then would greet a parent who
 * has three of them with an invitation to make one.
 */

/** What a child's row says under their name. */
export const dayOf = (child: ChildOverview): string => {
  if (child.today.rounds > 0) {
    return child.today.minutes < 1
      ? translate("overview.practisedToday")
      : translate("overview.minToday", { count: child.today.minutes });
  }
  if (child.daysAway === null) return translate("overview.notStarted");
  if (child.daysAway <= 1) return translate("overview.yesterday");
  return translate("overview.daysAgo", { count: child.daysAway });
};

/**
 * Today across Learn's three, when it was more than lessons — "3 lessons · 1 book
 * · 2 writing". Nothing for a lessons-only day: the line above already says it.
 */
export const mixOf = (child: ChildOverview): string | null => {
  const mix = child.today.mix;
  if (!mix || (!mix.read && !mix.write)) return null;
  return [
    mix.think ? translate("overview.mixLessons", { count: mix.think }) : "",
    mix.read ? translate("overview.mixBooks", { count: mix.read }) : "",
    mix.write ? translate("overview.mixWriting", { count: mix.write }) : "",
  ]
    .filter(Boolean)
    .join(" · ");
};

/** This week's news from Read and Write: the letters they can now write, the books they finished. */
export const newsOf = (child: ChildOverview): string | null => {
  const week = child.week;
  if (!week) return null;
  const parts = [
    week.canWrite.length ? translate("overview.canWrite", { items: week.canWrite.join(" ") }) : "",
    week.booksRead.length ? translate("overview.booksRead", { books: week.booksRead.join(", ") }) : "",
  ].filter(Boolean);
  return parts.length ? parts.join(" · ") : null;
};

function scheduleLine(day: StudyDay, planMinutes: number | null, label: string) {
  const { cap } = effectiveCap(day.sessionMinutes, planMinutes);
  const parts = [label, cap === null
    ? translate("childSettings.playTime.noLimit")
    : translate("childSettings.playTime.minutes", { count: cap })];
  if (day.allowedHours) {
    parts.push(`${hourLabel(day.allowedHours.from)}–${hourLabel(day.allowedHours.to)}`);
  }
  if (day.reminderHour != null) {
    parts.push(translate("routine.reminderAt", { time: hourLabel(day.reminderHour) }));
  }
  // Keep a clock reading together, even when the schedule wraps on a phone.
  return parts.join(" · ").replace(/(\d) (AM|PM)\b/g, "$1\u00a0$2");
}

const ago = (savedAt: number, now: number): string => {
  const minutes = Math.round((now - savedAt) / 60_000);
  if (minutes < 1) return translate("overview.justNow");
  if (minutes < 60) return translate("overview.minAgo", { count: minutes });
  const hours = Math.round(minutes / 60);
  return hours < 24
    ? translate("overview.hoursAgo", { count: hours })
    : translate("overview.dAgo", { count: Math.round(hours / 24) });
};

export const ChildrenOverview: React.FC<{
  onOpenChild?: (learnerId: string) => void;
  /** Takes a parent to the Children page, where a profile is actually made. */
  onAddChild?: () => void;
}> = ({ onOpenChild, onAddChild }) => {
  const session = useSession();
  const { can } = usePermissions();
  const { t } = useT();
  const showStreak = useStreakOn();
  React.useSyncExternalStore(ChildSettingsAPI.subscribe, ChildSettingsAPI.version);
  const planMinutes = useFreePlanMinutes();
  const userId = session?.userId ?? null;
  const isParent = Boolean(session && !session.learnerId && can("learner:create"));
  const [data, setData] = useState<StoredOverview | null>(() => (userId ? cachedChildrenOverview(userId) : null));
  const [stale, setStale] = useState(false);

  useEffect(() => {
    if (!isParent || !userId) return;
    let cancelled = false;
    setData(cachedChildrenOverview(userId));
    const refresh = () => refreshChildrenOverview(userId)
      .then((fresh) => {
        if (cancelled) return;
        setData(fresh);
        setStale(false);
      })
      .catch(() => {
        if (!cancelled) setStale(true);
      });
    void refresh();
    const stop = subscribeFamilyChanged(() => void refresh());
    return () => {
      cancelled = true;
      stop();
    };
  }, [isParent, userId]);

  if (!isParent || !data || !isChildrenOverview(data.overview)) return null;

  /*
   * A family of nobody yet.
   *
   * Koda is for the children, so an account with none has nothing to show and
   * exactly one thing to do. Saying so here beats the alternative this replaced:
   * Home fell through to its learner's empty state and told a parent to build
   * *their* learning list, which is not what they came for and not what the
   * button under it did.
   */
  if (data.overview.children.length === 0) {
    return (
      <section aria-labelledby="your-children" className={themeSystem.card("default", "p-6 text-center")}>
        <UIArtIcon id="menu-children" className="mx-auto block h-14 w-14" />
        <h2 id="your-children" className="mt-3 text-lg font-semibold text-ink">
          {t("overview.addFirst")}
        </h2>
        <p className="mx-auto mt-1 max-w-md text-sm text-muted">{t("overview.addFirstNote")}</p>
        {onAddChild && (
          <UIButton className="mt-4" icon={<Plus />} onClick={onAddChild}>
            {t("children.add")}
          </UIButton>
        )}
      </section>
    );
  }

  const { overview, savedAt } = data;
  const attention = overview.attention;
  const l = themeSystem.list;

  return (
    <section aria-labelledby="your-children" className="space-y-3">
      <div className="flex items-baseline justify-between gap-3">
        <h2
          id="your-children"
          className="text-xs font-black uppercase tracking-[0.18em] text-indigo-600 dark:text-indigo-400"
        >
          {t("overview.title")}
        </h2>
        {stale && <span className="text-[11px] text-muted">{t("overview.updated", { when: ago(savedAt, Date.now()) })}</span>}
      </div>

      {attention && (
        <UIBanner
          tone="primary"
          icon={<UIArtIcon id="kit-hand" className="h-6 w-6" />}
          title={attention.title}
          action={
            onOpenChild ? { label: t("overview.openReport"), onClick: () => onOpenChild(attention.learnerId) } : undefined
          }
        >
          {attention.body}
        </UIBanner>
      )}

      <div className={l.group}>
        {overview.children.map((child) => {
          const rules = ChildSettingsAPI.for(child.id);
          const lines = [];
          if (rules.weekend || rules.allowedHours || rules.sessionMinutes || rules.reminderHour != null || planMinutes) {
            lines.push(scheduleLine(rules, planMinutes, t(rules.weekend ? "routine.weekdays" : "routine.everyDay")));
          }
          if (rules.weekend) lines.push(scheduleLine(rules.weekend, planMinutes, t("routine.weekend")));
          return (
            <button
              key={child.id}
              type="button"
              onClick={() => onOpenChild?.(child.id)}
              aria-describedby={lines.length ? `schedule-${child.id}` : undefined}
              aria-label={`${child.displayName}: ${dayOf(child)}. ${t("overview.openReport")}`}
              className={`${l.row} w-full cursor-pointer flex-wrap text-left`}
            >
              <div className="flex min-w-0 items-center gap-3">
                <UIAvatar name={child.displayName} seed={child.avatarSeed} size="sm" decorative />
                <div className="min-w-0">
                  <p className={l.rowTitle}>{child.displayName}</p>
                  <p className={l.rowNote}>{dayOf(child)}</p>
                  {mixOf(child) && <p className={`${l.rowNote} truncate`}>{mixOf(child)}</p>}
                  {newsOf(child) && <p className="truncate text-xs font-semibold text-emerald-700 dark:text-emerald-400">{newsOf(child)}</p>}
                </div>
              </div>
              <div className="flex shrink-0 flex-wrap items-center justify-end gap-x-3 gap-y-1 text-xs font-semibold">
                {child.today.goalMet && (
                  <span className="inline-flex items-center gap-1 text-emerald-700 dark:text-emerald-400">
                    <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                    {t("praise.goal.tag")}
                  </span>
                )}
                {showStreak && child.streak >= 2 && (
                  <span className="inline-flex items-center gap-1 text-orange-600 dark:text-orange-400">
                    <Flame className="h-4 w-4 fill-current" aria-hidden="true" />
                    {t("overview.streak", { count: child.streak })}
                  </span>
                )}
              </div>
              {lines.length > 0 && (
                <div id={`schedule-${child.id}`} className="w-full space-y-1 text-xs leading-relaxed text-body">
                  {lines.map((line) => <p key={line} className="text-balance">{line}</p>)}
                </div>
              )}
            </button>
          );
        })}
      </div>
    </section>
  );
};
