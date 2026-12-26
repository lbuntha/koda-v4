import React, { useEffect, useState } from "react";
import { CheckCircle2, LineChart, Plus, SlidersHorizontal, Smartphone } from "lucide-react";
import { themeSystem } from "../../lib/themeSystem";
import { UIAvatar, UIBanner, UIButton, UIArtIcon } from "../ui";
import { getCourseLessons } from "../../curriculum";
import { latestPlacement, usePlacements } from "../../lib/learning/placement";
import { SessionAPI, usePermissions, useSession } from "../../lib/sync";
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
 * One card per child, with all a parent does about them: how the week is going,
 * one big button that hands this device over, and the report, the settings and
 * the child's own device a tap away. Above them at most one banner, for a child
 * away longer than the absence threshold, worded by the absence message an
 * admin can edit.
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

/** A level check is news to a parent for this long. */
const START_NEWS_MS = 14 * 24 * 60 * 60 * 1000;

/** Where the child's level check said to begin: "Starts at: Make 10". */
const startOf = (learnerId: string): string | null => {
  const start = latestPlacement(learnerId);
  if (!start || Date.now() - start.at > START_NEWS_MS) return null;
  const lesson = getCourseLessons({ age: 99, showAllSkills: true, isDeveloper: false }).find((l) => l.levelNumber === start.level);
  return lesson ? translate("overview.startsAt", { lesson: lesson.title }) : null;
};

export const ChildrenOverview: React.FC<{
  onOpenChild?: (learnerId: string) => void;
  /** Takes a parent to the Children page, where a profile is actually made. */
  onAddChild?: () => void;
  /** The child's name, grade, play time and hours. */
  onChildSettings?: (learnerId: string) => void;
  /** A code for the child's own phone or tablet. */
  onChildDevice?: (learnerId: string) => void;
}> = ({ onOpenChild, onAddChild, onChildSettings, onChildDevice }) => {
  const session = useSession();
  const { can } = usePermissions();
  const { t } = useT();
  const showStreak = useStreakOn();
  React.useSyncExternalStore(ChildSettingsAPI.subscribe, ChildSettingsAPI.version);
  const planMinutes = useFreePlanMinutes();
  usePlacements();
  const userId = session?.userId ?? null;
  const isParent = Boolean(session && !session.learnerId && can("learner:create"));
  const [data, setData] = useState<StoredOverview | null>(() => (userId ? cachedChildrenOverview(userId) : null));
  const [stale, setStale] = useState(false);
  const [handing, setHanding] = useState<string | null>(null);
  const [handError, setHandError] = useState<string | null>(null);
  const handOver = async (child: ChildOverview) => {
    setHanding(child.id);
    setHandError(null);
    try {
      await SessionAPI.switchToChild(child.id, child.displayName);
    } catch (error) {
      setHandError(error instanceof Error && error.message ? error.message : t("account.error.offlineShort"));
    }
    setHanding(null);
  };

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

  return (
    <section aria-labelledby="your-children" className="space-y-3">
      <div className="flex items-baseline justify-between gap-3">
        <h2
          id="your-children"
          className="text-xl font-black tracking-tight text-ink sm:text-2xl"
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

      <ul className={`grid gap-4 ${overview.children.length > 1 ? "md:grid-cols-2" : ""}`}>
        {overview.children.map((child) => {
          const rules = ChildSettingsAPI.for(child.id);
          const lines = [];
          if (rules.weekend || rules.allowedHours || rules.sessionMinutes || rules.reminderHour != null || planMinutes) {
            lines.push(scheduleLine(rules, planMinutes, t(rules.weekend ? "routine.weekdays" : "routine.everyDay")));
          }
          if (rules.weekend) lines.push(scheduleLine(rules.weekend, planMinutes, t("routine.weekend")));
          const start = startOf(child.id);
          const manage = [
            { key: "report", icon: <LineChart />, label: t("overview.report"), open: onOpenChild },
            { key: "settings", icon: <SlidersHorizontal />, label: t("overview.settings"), open: onChildSettings },
            { key: "device", icon: <Smartphone />, label: t("overview.device"), open: onChildDevice },
          ].filter((action) => action.open);
          return (
            <li key={child.id} aria-label={child.displayName} className={themeSystem.card("default", "flex flex-col gap-4 p-4 sm:p-5")}>
              <div className="flex items-center gap-3">
                <UIAvatar name={child.displayName} seed={child.avatarSeed} size="md" decorative />
                <div className="min-w-0 flex-1">
                  <h3 className="truncate text-xl font-black leading-tight text-ink">{child.displayName}</h3>
                  <p className="text-sm text-muted">{dayOf(child)}</p>
                </div>
                {child.today.goalMet && (
                  <span className="inline-flex shrink-0 items-center gap-1 text-xs font-semibold text-emerald-700 dark:text-emerald-400">
                    <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                    {t("praise.goal.tag")}
                  </span>
                )}
              </div>

              <div className="space-y-1 text-sm leading-relaxed text-body">
                {start && <p className="font-semibold text-violet-700 dark:text-violet-300">{start}</p>}
                {child.daysThisWeek > 0 && <p>{t("overview.week", { count: child.daysThisWeek })}</p>}
                {mixOf(child) && <p>{mixOf(child)}</p>}
                {newsOf(child) && <p className="font-semibold text-emerald-700 dark:text-emerald-400">{newsOf(child)}</p>}
                {showStreak && child.streak >= 2 && <p>{t("overview.streak", { count: child.streak })}</p>}
                {lines.map((line) => <p key={line} className="text-balance text-xs text-muted">{line}</p>)}
              </div>

              <div className="mt-auto space-y-2">
                {/* The device is in the parent's hand: one tap and it is the child's. */}
                <UIButton variant="primary" size="lg" className="w-full" isLoading={handing === child.id} onClick={() => void handOver(child)}>
                  {t("overview.play", { name: child.displayName })}
                </UIButton>
                {manage.length > 0 && (
                  <div className="grid gap-2" style={{ gridTemplateColumns: `repeat(${manage.length}, minmax(0, 1fr))` }}>
                    {manage.map(({ key, icon, label, open }) => (
                      <button
                        key={key}
                        type="button"
                        onClick={() => open?.(child.id)}
                        aria-label={`${child.displayName}: ${label}`}
                        className="flex min-h-16 cursor-pointer flex-col items-center justify-center gap-1 rounded-2xl bg-surface-muted px-1 py-2 text-center text-xs font-bold leading-tight text-ink transition hover:bg-violet-100 dark:hover:bg-violet-950/60 [&_svg]:size-5 [&_svg]:text-violet-700 dark:[&_svg]:text-violet-300"
                      >
                        {icon}
                        {label}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </li>
          );
        })}
      </ul>
      {onAddChild && (
        <UIButton variant="secondary" className="w-full" icon={<Plus />} onClick={onAddChild}>
          {t("children.add")}
        </UIButton>
      )}
      {handError && <p role="alert" className="text-sm font-semibold text-rose-700 dark:text-rose-300">{handError}</p>}
    </section>
  );
};
