import React, { useEffect, useSyncExternalStore } from "react";
import { Award } from "lucide-react";

import { achievementBadges } from "../../assets/achievementBadges";
import { SvgAsset, SvgMarkup, useArtCategory } from "../../assets/svg";
import { achievementBadgeImage } from "../../lib/achievementBadgeImage";
import { BADGE_METRICS, type BadgeMetric, type BadgeRule } from "../../lib/badges";
import { useT } from "../../lib/i18n";
import { SharedArtStore } from "../../lib/sharedArtStore";
import { ArtStore } from "../../lib/sync/artStore";
import { sidebarIcons } from "../ui/sidebarIcons";
import { UITabs } from "../ui/UITabs";

/**
 * How a badge looks, shared by the page that defines one and the pages that
 * print it.
 *
 * Its own file so a child opening their profile does not load the editor — the
 * modal, the picker and the delete confirmations are for the one adult who sets
 * these, not for everyone who has earned one.
 */

/**
 * The built-in pictures, for a family that has drawn none of their own.
 *
 * Six rather than the whole lucide set: these are the ones that read as an
 * award at twenty pixels, and a picker with fifteen hundred entries is a
 * decision nobody wants to make about a badge called "First Steps".
 */
export const BADGE_ICONS = ["award", "star", "flame", "trophy", "zap", "sparkles"] as const;

/** The collection a family's own badge artwork lives in on the Art page. */
export const BADGE_ART_CATEGORY = "badges";

/**
 * Marks an icon as artwork rather than one of the six built-ins.
 *
 * Stored in the rule, so `art:gold-medal` says what it is wherever the document
 * is read. The alternative — looking every icon up in the art library first and
 * falling back to lucide — would let a family's asset named `star` silently
 * shadow the built-in, or fail to, depending on which loaded first.
 */
export const ART_PREFIX = "art:";

export const artIdOf = (icon: string): string | null =>
  icon.startsWith(ART_PREFIX) ? icon.slice(ART_PREFIX.length) : null;

export function badgeCharacter(icon: string): string | undefined {
  const id = artIdOf(icon);
  return id ? achievementBadges.get(id)?.character : undefined;
}

export function BadgeCharacterLabel({ icon, className }: { icon: string; className?: string }) {
  const { t } = useT();
  const name = badgeCharacter(icon);
  return name ? <span className={className}>{t("collections.character", { name })}</span> : null;
}

export type BadgeCategory = "all" | BadgeMetric;

export function BadgeCategoryTabs({ value, onChange }: {
  value: BadgeCategory;
  onChange: (category: BadgeCategory) => void;
}) {
  const { t } = useT();
  const categories: BadgeCategory[] = ["all", "xp", "streak", "stars"];
  return <UITabs
    label={t("collections.categoriesLabel")}
    items={categories.map((id) => ({ id, label: t(`collections.category.${id}`) }))}
    value={value}
    onChange={onChange}
  />;
}

function AchievementBadgeArt({ id, src, size }: { id: string; src: string; size: number }) {
  useSyncExternalStore(ArtStore.subscribe, ArtStore.version, ArtStore.version);
  useSyncExternalStore(SharedArtStore.subscribe, SharedArtStore.version, SharedArtStore.version);
  useEffect(() => {
    void ArtStore.load();
    void SharedArtStore.load();
  }, []);

  const family = ArtStore.get(id)?.markup;
  const shared = SharedArtStore.get(id);
  const image = achievementBadgeImage(id, shared);
  const fallback = <img src={image ?? src} width={size} height={size} alt="" className="shrink-0 object-contain" />;
  const custom = family ?? (image ? undefined : shared?.markup);
  return custom ? <SvgMarkup markup={custom} size={size} raw fallback={fallback} /> : fallback;
}

/**
 * Shared renderer for the illustrated achievements, custom artwork and icons.
 */
export const BadgeIcon: React.FC<{ icon: string; size?: number; className?: string }> = ({
  icon,
  size = 20,
  className,
}) => {
  const art = artIdOf(icon);
  if (art) {
    const achievement = achievementBadges.get(art);
    if (achievement) return <AchievementBadgeArt key={art} id={art} src={achievement.src} size={size} />;
    return (
      <SvgAsset
        id={art}
        size={size}
        // An asset deleted out from under a rule still has to draw as
        // something, and a generic award says "badge" better than a gap does.
        fallback={<Award className={className ?? "h-5 w-5"} />}
      />
    );
  }

  const Icon =
    (sidebarIcons as Record<string, React.ComponentType<{ className?: string }>>)[icon] ?? Award;
  return <Icon className={className ?? "h-5 w-5"} />;
};

/** What a rule reads as in a sentence: "7 days" rather than "streak: 7". */
export const badgeRequirement = (rule: BadgeRule): string => {
  const metric = BADGE_METRICS.find((entry) => entry.id === rule.metric);
  return `${rule.threshold} ${metric?.unit ?? ""}`.trim();
};

/** Artwork choices for the badge editor, deduplicated by saved art ID. */
export function useBadgeArt(): string[] {
  const art = useArtCategory(BADGE_ART_CATEGORY);
  return [...new Set([...achievementBadges.keys(), ...art])];
}
