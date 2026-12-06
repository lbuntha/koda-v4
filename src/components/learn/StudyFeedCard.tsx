import React, { useEffect, useState } from "react";
import { BookOpen, Heart, Sparkles, TrendingUp } from "lucide-react";

import { useT } from "../../lib/i18n";
import { cachedFeed, StudyFeedAPI, type PopularItem, type StudyFeed, type StudyItem } from "../../lib/studyFeedApi";
import { themeSystem } from "../../lib/themeSystem";
import { UIArtIcon, UIAvatar, UIButton, UISkillThumbnail } from "../ui";
import type { SkillCatalogEntry } from "../../lib/skillCatalog";

/**
 * "Learning with others": what students of the same age finished this week.
 *
 * Two parts, both light. First the most popular lesson or book for this age
 * group, as an anonymous count with a Try button. Then a few shares from
 * students whose families turned sharing on, each with a Cheer. Nicknames
 * only, no scores, no comments.
 *
 * Draws nothing when there is nothing to show, so a new or quiet group never
 * sees an empty box.
 */

export interface StudyFeedCardProps {
  /** The spotlight's picture: the skill's art or the book's. Falls back to an icon. */
  picture?(item: PopularItem): React.ReactNode;
  learnerId: string;
  /** The lesson's name from the local catalog, or null when this device does not have it. */
  lessonTitle: (skillId: string, lessonId: string) => string | null;
  /** The skill a finished lesson belongs to ("Counting"), said under the share. */
  skillName?: (skillId: string) => string | null;
  onTry: (item: { kind: "lesson" | "book"; skillId: string; lessonId: string }) => void;
  className?: string;
}

const soft =
  "inline-flex min-h-11 items-center justify-center gap-1.5 rounded-xl border border-indigo-200 bg-indigo-50 px-3 text-sm font-bold text-indigo-700 transition-colors hover:bg-indigo-100 dark:border-indigo-800/60 dark:bg-indigo-950/60 dark:text-indigo-300 dark:hover:bg-indigo-900/60";

function useStudyFeed(learnerId: string): [StudyFeed | null, (next: StudyFeed) => void] {
  const [feed, setFeed] = useState<StudyFeed | null>(() => cachedFeed(learnerId));
  useEffect(() => {
    setFeed(cachedFeed(learnerId));
    let live = true;
    StudyFeedAPI.get(learnerId)
      .then((next) => live && setFeed(next))
      .catch(() => undefined); // offline: the cached copy stays
    return () => {
      live = false;
    };
  }, [learnerId]);
  return [feed, setFeed];
}

/** The spotlight's picture, the same on Home and Friends: the skill's own art, or a book. */
export const feedPicture =
  (skillById: ReadonlyMap<string, Pick<SkillCatalogEntry, "thumbnail" | "iconName" | "category">>) =>
  (item: PopularItem): React.ReactNode => {
    const skill = item.kind === "lesson" ? skillById.get(item.skillId) : undefined;
    return skill ? (
      <UISkillThumbnail thumbnail={skill.thumbnail} fallbackIconName={skill.iconName} category={skill.category} fill cover />
    ) : (
      <UIArtIcon id="subject-reading" className="size-14" />
    );
  };

/** "2 hours ago", "yesterday" — when a friend finished it, in the language on screen. */
export function whenAgo(at: string, language: string, nowMs = Date.now()): string {
  const seconds = Math.round((new Date(at).getTime() - nowMs) / 1000);
  if (!Number.isFinite(seconds)) return "";
  const format = new Intl.RelativeTimeFormat(language, { numeric: "auto" });
  const steps: [Intl.RelativeTimeFormatUnit, number][] = [["day", 86400], ["hour", 3600], ["minute", 60]];
  for (const [unit, size] of steps) if (Math.abs(seconds) >= size) return format.format(Math.round(seconds / size), unit);
  return format.format(0, "minute");
}

/** A handful of hearts flying out of the button: the cheer, seen. */
const CheerBurst: React.FC = () => (
  <span className="pointer-events-none absolute inset-0" aria-hidden="true">
    {[0, 1, 2, 3, 4, 5].map((i) => (
      <Heart key={i} className="cheer-heart absolute left-1/2 top-1/2 size-3 text-pink-500" fill="currentColor" style={{ "--cheer-angle": `${i * 60 - 90}deg` } as React.CSSProperties} />
    ))}
  </span>
);

export const StudyFeedCard: React.FC<StudyFeedCardProps> = ({ learnerId, lessonTitle, skillName, onTry, picture, className = "" }) => {
  const { t, language } = useT();
  const [feed, setFeed] = useStudyFeed(learnerId);
  const [busy, setBusy] = useState<string | null>(null);
  /** The share just cheered: its button pops and hearts fly, once. */
  const [burst, setBurst] = useState<string | null>(null);
  useEffect(() => {
    if (!burst) return;
    const id = window.setTimeout(() => setBurst(null), 900);
    return () => window.clearTimeout(id);
  }, [burst]);
  if (!feed) return null;

  const titleOf = (item: { kind: string; skillId: string; lessonId: string; title: string | null }) =>
    item.kind === "book" ? item.title : lessonTitle(item.skillId, item.lessonId);

  const popular = feed.popular.find((item) => titleOf(item));
  const items = feed.items.filter((item) => titleOf(item)).slice(0, 3);
  if (!popular && items.length === 0) return null;

  const cheer = async (item: StudyItem) => {
    if (item.cheeredByMe || item.canCheer === false || busy) return;
    setBusy(item.id);
    setBurst(item.id);
    const patch = (cheers: number, cheeredByMe: boolean) =>
      setFeed({ ...feed, items: feed.items.map((row) => (row.id === item.id ? { ...row, cheers, cheeredByMe } : row)) });
    patch(item.cheers + 1, true);
    try {
      const result = await StudyFeedAPI.cheer(learnerId, item.id);
      patch(result.cheers, result.cheeredByMe);
    } catch {
      patch(item.cheers, false);
    } finally {
      setBusy(null);
    }
  };

  const band = feed.band;
  return (
    <section
      aria-label={t("home.studyFeed.title")}
      className={themeSystem.card("default", `${themeSystem.spacing.card} space-y-3 ${className}`)}
    >
      <h2 className="text-lg font-bold leading-tight text-ink">{t("home.studyFeed.title")}</h2>
      {popular && <Popular item={popular} title={titleOf(popular) ?? ""} band={band} picture={picture?.(popular)} onTry={() => onTry(popular)} />}

      {items.length > 0 && (
        <div className={popular ? "border-t border-line pt-3" : ""}>
          <h3 className="mb-1 text-sm font-bold text-ink">{t("home.studyFeed.friends")}</h3>
          <ul className="space-y-1">
            {items.map((item) => (
              <li key={item.id} className="flex items-center gap-3 py-1">
                <UIAvatar name={item.nickname} seed={item.avatarSeed ?? undefined} size="md" decorative />
                <p className="min-w-0 flex-1 text-sm leading-snug text-body">
                  {t(item.kind === "book" ? "home.studyFeed.read" : "home.studyFeed.finished", {
                    name: item.nickname,
                    title: titleOf(item) ?? "",
                  })}
                  <span className="block text-xs text-muted">
                    {[
                      item.kind === "lesson" ? skillName?.(item.skillId) : null,
                      whenAgo(item.at, language),
                      item.cheers > 0 ? t("home.studyFeed.cheers", { count: item.cheers }) : null,
                    ]
                      .filter(Boolean)
                      .join(" · ")}
                  </span>
                </p>
                {/* Shown only where the friend's family allows cheers (buddies, everyone or nobody). */}
                {item.canCheer !== false && (
                  <button
                    type="button"
                    className={`${soft} relative w-11 px-0 ${item.cheeredByMe ? "!border-pink-500 !bg-pink-500 !text-white" : ""} ${burst === item.id ? "cheer-pop" : ""}`}
                    aria-label={t("home.studyFeed.cheerFor", { name: item.nickname })}
                    aria-pressed={item.cheeredByMe}
                    disabled={busy === item.id}
                    onClick={() => void cheer(item)}
                  >
                    <Heart className="h-5 w-5" fill={item.cheeredByMe ? "currentColor" : "none"} aria-hidden="true" />
                    {burst === item.id && <CheerBurst />}
                  </button>
                )}
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
};

/**
 * The spotlight: what students this age are playing this week, big enough to
 * be the reason to try something new — its own picture, how many finished it,
 * and one clear button.
 */
const Popular: React.FC<{
  item: PopularItem;
  title: string;
  band: [number, number] | null;
  picture?: React.ReactNode;
  onTry: () => void;
}> = ({ item, title, band, picture, onTry }) => {
  const { t } = useT();
  const Icon = item.kind === "book" ? BookOpen : Sparkles;
  return (
    <div className="rounded-2xl bg-gradient-to-br from-violet-50 to-pink-50 p-3 sm:p-4 dark:from-violet-950/50 dark:to-pink-950/30">
      <p className="flex w-fit items-center gap-1.5 rounded-full bg-surface px-2.5 py-1 text-xs font-bold text-violet-700 shadow-sm dark:text-violet-300">
        <TrendingUp className="h-4 w-4" aria-hidden="true" />
        {band ? t("home.studyFeed.popularAges", { low: band[0], high: band[1] }) : t("home.studyFeed.popular")}
      </p>
      <div className="mt-3 flex items-center gap-3 sm:gap-4">
        <span className="relative grid size-20 shrink-0 place-items-center overflow-hidden rounded-2xl bg-surface text-violet-600 shadow-sm sm:size-24 dark:text-violet-300">
          {picture ?? <Icon className="h-9 w-9" aria-hidden="true" />}
        </span>
        <div className="min-w-0 flex-1">
          <p className="line-clamp-2 text-base font-bold leading-snug text-ink sm:text-lg">{title}</p>
          <p className="mt-0.5 text-xs text-muted sm:text-sm">{t("home.studyFeed.learners", { count: item.learners })}</p>
          <UIButton size="sm" className="mt-2" onClick={onTry}>
            {t("home.studyFeed.try")}
          </UIButton>
        </div>
      </div>
    </div>
  );
};
