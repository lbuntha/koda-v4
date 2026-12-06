import { useState } from "react";
import { Images, Lock } from "lucide-react";
import storybook from "../../assets/home/koda-home-hero.webp";
import fishing from "../../assets/home/koda-home-fishing.webp";
import exploring from "../../assets/home/koda-home-exploring.webp";
import stargazing from "../../assets/home/koda-home-stargazing.webp";
import placeholderSvg from "../../assets/svg/home/home-hero.svg?raw";
import { SvgAsset, useHasArt } from "../../assets/svg";
import { formatNumber, useT } from "../../lib/i18n";
import { SharedArtStore } from "../../lib/sharedArtStore";
import { ArtStore } from "../../lib/sync/artStore";
import { KODA_BRAND } from "../KodaFace";
import { KodaVectorFace } from "../KodaVectorFace";
import { UIButton, UIModal } from "../ui";

const HERO_ID = "home-hero";
const PLACEHOLDER_MARKUP = placeholderSvg.trim();
const THEMES = [
  { id: "storybook", level: 1, image: storybook },
  { id: "fishing", level: 3, image: fishing },
  { id: "exploring", level: 5, image: exploring },
  { id: "stargazing", level: 8, image: stargazing },
] as const;

/** The theme a level has reached: the last one unlocked. */
const themeFor = (level: number) => THEMES.filter((theme) => theme.level <= level).at(-1) ?? THEMES[0];

/**
 * The Home banner's picture for a level, on its own: the owner's art if edited, else the
 * level's theme. Other child screens (a Learn Khmer letter) wear it so they look like Home.
 * Null while there is no art to show.
 */
export function HomeHeroArt({ level, className = "child-home-hero-art" }: { level: number; className?: string }) {
  const hasArt = useHasArt(HERO_ID);
  const sharedArt = SharedArtStore.get(HERO_ID);
  const customArt = ArtStore.get(HERO_ID) || (sharedArt && sharedArt.markup.trim() !== PLACEHOLDER_MARKUP);
  if (!hasArt) return null;
  return customArt ? (
    <SvgAsset id={HERO_ID} size="100%" cover untitled className={className} />
  ) : (
    <img src={themeFor(level).image} className={className} alt="" width={2040} height={680} decoding="async" />
  );
}

export function ChildHomeHero({ level, showMascot }: { level: number; showMascot: boolean }) {
  const { t, language } = useT();
  const [collectionOpen, setCollectionOpen] = useState(false);
  const active = themeFor(level);
  const next = THEMES.find((theme) => theme.level > active.level);
  const themeName = (id: (typeof THEMES)[number]["id"]) => t(`childLearning.banner.themes.${id}`);
  const hasArt = useHasArt(HERO_ID);
  const sharedArt = SharedArtStore.get(HERO_ID);
  // Replace the shipped placeholder with the panorama and honor edits made in Art.
  const customArt = ArtStore.get(HERO_ID) || (sharedArt && sharedArt.markup.trim() !== PLACEHOLDER_MARKUP);

  return (
    <div className="space-y-2">
      <div aria-hidden="true" className="child-home-hero">
        <HomeHeroArt level={level} />
        {showMascot && (
          <KodaVectorFace expression="neutral" color={KODA_BRAND.head} className="child-home-mascot" />
        )}
      </div>
      <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2">
        <div className="space-y-0.5">
          {hasArt && !customArt && <p className="text-sm font-semibold text-ink">{themeName(active.id)}</p>}
          <p className="text-xs text-muted">
            {next ? t("childLearning.banner.next", {
              theme: themeName(next.id),
              level: formatNumber(next.level, language),
            }) : t("childLearning.banner.complete")}
          </p>
        </div>
        <UIButton type="button" size="sm" variant="secondary" icon={<Images aria-hidden />} aria-haspopup="dialog" onClick={() => setCollectionOpen(true)}>
          {t("childLearning.banner.collection")}
        </UIButton>
      </div>
      <UIModal isOpen={collectionOpen} onClose={() => setCollectionOpen(false)} title={t("childLearning.banner.collection")}>
        <ul className="grid grid-cols-2 gap-2 sm:gap-3">
          {THEMES.map((theme) => {
            const locked = theme.level > active.level;
            const current = hasArt && !customArt && theme.id === active.id;
            return (
              <li key={theme.id} aria-current={current ? "true" : undefined} className={`overflow-hidden rounded-xl border bg-surface ${current ? "border-violet-500" : "border-line"}`}>
                <img src={theme.image} alt="" width={2040} height={680} loading="lazy" decoding="async" className={`block aspect-[3/1] h-auto w-full object-cover ${locked ? "opacity-70" : ""}`} />
                <div className="space-y-0.5 px-2 py-2 sm:px-3">
                  <p className="text-sm font-semibold leading-tight text-ink">{themeName(theme.id)}</p>
                  <p className="flex items-center gap-1 text-xs text-muted">
                    {locked && <Lock aria-hidden className="size-3 shrink-0" />}
                    {current ? t("childLearning.banner.current") : locked
                      ? t("childLearning.banner.unlock", { level: formatNumber(theme.level, language) })
                      : t("childLearning.banner.unlocked")}
                  </p>
                </div>
              </li>
            );
          })}
        </ul>
      </UIModal>
    </div>
  );
}
