import type React from "react";
import { useState, useSyncExternalStore } from "react";
import { KodaHomeButton } from "../../world/home/KodaHomeButton";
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
import { useSession } from "../../lib/sync";
import { CoinLedger } from "../../lib/coinLedger";
import { ShopAPI, subscribeShopAndCoins, wornItem } from "../../lib/shop";
import { UIButton, UIModal } from "../ui";

const HERO_ID = "home-hero";
const PLACEHOLDER_MARKUP = placeholderSvg.trim();
const THEMES = [
  { id: "storybook", level: 1, image: storybook },
  { id: "fishing", level: 3, image: fishing },
  { id: "exploring", level: 5, image: exploring },
  { id: "stargazing", level: 8, image: stargazing },
] as const;

/** A shipped banner theme's picture, for the shop to show what it sells. */
export const bannerThemeImage = (id: string): string | undefined => THEMES.find((t) => t.id === id)?.image;

/** The theme a level has reached: the last one unlocked. */
const themeFor = (level: number) => THEMES.filter((theme) => theme.level <= level).at(-1) ?? THEMES[0];

/** Whether the child bought a banner item that shows this theme. */
const ownsTheme = (learner: string | undefined, id: string): boolean =>
  Boolean(learner) &&
  ShopAPI.current().items.some((it) => it.kind === "banner" && it.value === id && CoinLedger.bought(learner!, it.id) > 0);

/**
 * A theme the child picked in the Banner collection is kept in the same "banner"
 * slot as a bought one, as `theme:<id>`, so it follows them to every device and
 * the newest choice of either kind wins.
 */
const THEME_PICK = "theme:";

/** Whether a theme is the child's to show: reached by level, or bought. */
const themeOpen = (learner: string | undefined, theme: (typeof THEMES)[number], level: number): boolean =>
  theme.level <= level || ownsTheme(learner, theme.id);

/**
 * The banner the signed-in child chose: a theme they unlocked and picked, a theme
 * they bought, or an art asset the owner sells. Empty when they never chose one.
 */
function useWornBanner(level: number): { theme?: (typeof THEMES)[number]; art?: string } {
  const learner = useSession()?.learnerId;
  // One string per paint: the picked theme, or the worn shop item's id. A coin earned
  // mid-lesson leaves it the same, so the banner does not repaint for it.
  const worn = useSyncExternalStore(
    subscribeShopAndCoins,
    () => {
      if (!learner) return "";
      const picked = CoinLedger.equipped(learner).banner?.id ?? "";
      return picked.startsWith(THEME_PICK) ? picked : (wornItem(learner, "banner")?.id ?? "");
    },
    () => "",
  );
  if (worn.startsWith(THEME_PICK)) {
    const theme = THEMES.find((t) => THEME_PICK + t.id === worn);
    return theme && themeOpen(learner, theme, level) ? { theme } : {};
  }
  const item = worn ? ShopAPI.item(worn) : undefined;
  if (!item) return {};
  const theme = THEMES.find((t) => t.id === item.value);
  return theme ? { theme } : { art: item.value };
}

/**
 * The Home banner's picture for a level, on its own: the owner's art if edited, else the
 * level's theme. Other child screens (a Learn Khmer letter) wear it so they look like Home.
 * Null while there is no art to show.
 */
export function HomeHeroArt({ level, className = "child-home-hero-art" }: { level: number; className?: string }) {
  const worn = useWornBanner(level);
  const hasArt = useHasArt(HERO_ID);
  const sharedArt = SharedArtStore.get(HERO_ID);
  const customArt = ArtStore.get(HERO_ID) || (sharedArt && sharedArt.markup.trim() !== PLACEHOLDER_MARKUP);
  // A banner the child chose wins over the level's theme and the owner's picture.
  if (worn.art) return <SvgAsset id={worn.art} size="100%" cover untitled className={className} />;
  if (worn.theme) return <img src={worn.theme.image} className={className} alt="" width={2040} height={680} decoding="async" />;
  if (!hasArt) return null;
  return customArt ? (
    <SvgAsset id={HERO_ID} size="100%" cover untitled className={className} />
  ) : (
    <img src={themeFor(level).image} className={className} alt="" width={2040} height={680} decoding="async" />
  );
}

export function ChildHomeHero({ level, mascot, mascotRef, greeting, onOpenKodaRoom }: {
  /** Turns Home into Koda's room, when the room view is on; else the button opens the room page. */
  onOpenKodaRoom?(): void;
  level: number;
  mascot?: React.ReactNode;
  mascotRef?: React.Ref<HTMLDivElement>;
  /** Said on the picture (a learner's Home): the page's heading and one line about the day. */
  greeting?: { title: React.ReactNode; line: string };
}) {
  const { t, language } = useT();
  const [collectionOpen, setCollectionOpen] = useState(false);
  const learner = useSession()?.learnerId;
  const worn = useWornBanner(level);
  const reached = themeFor(level);
  const active = worn.theme ?? reached;
  const next = THEMES.find((theme) => theme.level > reached.level);
  const themeName = (id: (typeof THEMES)[number]["id"]) => t(`childLearning.banner.themes.${id}`);
  const hasArt = useHasArt(HERO_ID);
  const sharedArt = SharedArtStore.get(HERO_ID);
  // Replace the shipped placeholder with the panorama and honor edits made in Art.
  const customArt = ArtStore.get(HERO_ID) || (sharedArt && sharedArt.markup.trim() !== PLACEHOLDER_MARKUP);

  return (
    <div className="space-y-2">
      {/* Taller with a greeting on it, so the words sit on the meadow and not over the sky's middle. */}
      <div className="relative">
        <div className="child-home-hero" style={greeting ? { minHeight: "9.5rem" } : undefined}>
          <span aria-hidden="true">
            <HomeHeroArt level={level} />
          </span>
          {greeting ? (
            // A dark fade under the words: the art is light, and white on it alone does not read.
            <div
              className={`absolute inset-x-0 bottom-0 px-4 pb-3 pt-12 sm:px-6 sm:pb-4 ${mascot ? "pr-32 sm:pr-48" : ""}`}
              style={{ background: "linear-gradient(to top, rgba(30,27,75,.82), rgba(30,27,75,.45) 60%, transparent)" }}
            >
              <h1 className="flex items-center gap-2 text-2xl font-bold leading-tight text-white sm:text-3xl" style={{ color: "#fff" }}>
                {greeting.title}
              </h1>
              <p className="mt-0.5 line-clamp-2 text-sm font-semibold text-white/90 sm:text-base">{greeting.line}</p>
            </div>
          ) : null}
        </div>
        {/* The stationary wrapper is the return point for the moving character. */}
        <div ref={mascotRef} className="child-home-mascot">
          <div className="child-home-mascot-motion size-full">{mascot}</div>
        </div>
      </div>
      <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2">
        <div className="space-y-0.5">
          {((hasArt && !customArt) || worn.theme) && <p className="text-sm font-semibold text-ink">{themeName(active.id)}</p>}
          <p className="text-xs text-muted">
            {next ? t("childLearning.banner.next", {
              theme: themeName(next.id),
              level: formatNumber(next.level, language),
            }) : t("childLearning.banner.complete")}
          </p>
        </div>
        <div className="ml-auto flex items-center gap-1">
          {mascot && <KodaHomeButton onOpen={onOpenKodaRoom} />}
          <UIButton
            type="button"
            size="icon"
            variant="secondary"
            icon={<Images aria-hidden />}
            aria-label={t("childLearning.banner.collection")}
            aria-haspopup="dialog"
            onClick={() => setCollectionOpen(true)}
          />
        </div>
      </div>
      <UIModal isOpen={collectionOpen} onClose={() => setCollectionOpen(false)} title={t("childLearning.banner.collection")}>
        <ul className="grid grid-cols-2 gap-2 sm:gap-3">
          {THEMES.map((theme) => {
            const locked = !themeOpen(learner, theme, reached.level);
            const current = worn.art ? false : worn.theme ? theme.id === worn.theme.id : hasArt && !customArt && theme.id === active.id;
            // An unlocked banner the child is not showing: tap it to put it on Home.
            const canPick = Boolean(learner) && !locked && !current;
            const card = (
              <>
                <img src={theme.image} alt="" width={2040} height={680} loading="lazy" decoding="async" className={`block aspect-[3/1] h-auto w-full object-cover ${locked ? "opacity-70" : ""}`} />
                <div className="space-y-0.5 px-2 py-2 sm:px-3">
                  <p className="text-sm font-semibold leading-tight text-ink">{themeName(theme.id)}</p>
                  <p className={`flex items-center gap-1 text-xs ${canPick ? "font-semibold text-violet-700 dark:text-violet-300" : "text-muted"}`}>
                    {locked && <Lock aria-hidden className="size-3 shrink-0" />}
                    {current ? t("childLearning.banner.current") : locked
                      ? t("childLearning.banner.unlock", { level: formatNumber(theme.level, language) })
                      : t(canPick ? "childLearning.banner.use" : "childLearning.banner.unlocked")}
                  </p>
                </div>
              </>
            );
            return (
              <li key={theme.id} aria-current={current ? "true" : undefined} className={`overflow-hidden rounded-xl border bg-surface ${current ? "border-2 border-violet-500" : "border-line"}`} data-testid={`banner-theme-${theme.id}`}>
                {canPick ? (
                  <button
                    type="button"
                    className="block w-full text-left transition hover:bg-violet-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-500 active:scale-[0.98] dark:hover:bg-violet-500/10"
                    aria-label={`${themeName(theme.id)}: ${t("childLearning.banner.use")}`}
                    onClick={() => {
                      CoinLedger.equip(learner!, "banner", THEME_PICK + theme.id);
                      setCollectionOpen(false);
                    }}
                  >
                    {card}
                  </button>
                ) : (
                  card
                )}
              </li>
            );
          })}
        </ul>
      </UIModal>
    </div>
  );
}
