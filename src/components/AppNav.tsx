import React, { useState } from "react";
import { useCoinBalance } from "../lib/coinLedger";
import { useCoins } from "../lib/coins";
import { activeLearnerId } from "../lib/learning/learningLog";
import { CoinsModal } from "./account/CoinsModal";
import { ShopAPI, useShop } from "../lib/shop";
import { useShopNews } from "../lib/shopNews";
import { useShareOffers } from "../lib/shopShares";
import { UIRewardIcon } from "./ui/UIRewardIcon";
import { UserProgress } from "../types";
import { playSound } from "../utils/audio";
import { SidebarIcon, UIAppBar, UIAppBarChip, UITabBar, type UITabBarItem } from "./ui";
import { useSession } from "../lib/sync";
import { useStreak } from "../lib/streak";
import { AccountMenu, accountSubtitle } from "./AccountMenu";
import { NotificationsBell } from "./account/NotificationsBell";
import { navDefaults, splitTabs, useNavItems } from "./navRecord";
import type { TabId } from "./navTabs";
import { StatisticsModal } from "./account/StatisticsModal";
import { AchievementsModal } from "./account/AchievementsModal";
import { formatNumber, hasMessage, useT } from "../lib/i18n";

const config = navDefaults;

/** Four figures becomes "4", four thousand becomes "4k" — a chip has one line. */
const compact = (value: number): string => {
  if (value < 1000) return formatNumber(value);
  const thousands = value / 1000;
  const digits = thousands < 10 && thousands % 1 !== 0 ? 1 : 0;
  return `${thousands.toFixed(digits).replace(/\.0$/, "")}k`;
};

export interface AppNavProps {
  childLayout?: boolean;
  activeTab: TabId;
  onSelectTab: (tab: TabId) => void;
  userProgress: UserProgress;
  onOpenProfile?: () => void;
}

/**
 * Koda's navigation on a phone: a toolbar above the page and a tab bar below it.
 *
 * Rendered only below `rail:` (720px) — see `themeSystem.appShell.bar` and
 * `.tabBarWrap`. From there up the sidebar takes over, and the two never share
 * a screen, so nothing here has to reason about a rail beside it.
 *
 * The split exists because the two widths want genuinely different things. A
 * rail lists thirteen destinations at once and a 390px screen cannot, so rather
 * than shrinking the rail into a hamburger menu, the phone carries the entries
 * from `MOBILE_TABS` that are available to the current account.
 *
 * Nothing hangs off the end of the bar. What the tabs leave out — Leaderboard, Profile and
 * the management pages — is listed inside Settings by `NavShortcuts`, which is
 * a tap further away and the right distance: those are places an adult goes
 * deliberately, not places a thumb lands on the way past.
 *
 * What is *not* different is what the destinations are: `useNavItems` is shared
 * with the rail, so the record, the permission filter and the counts are
 * decided once for both.
 */
export const AppNav: React.FC<AppNavProps> = ({
  childLayout = false,
  activeTab,
  onSelectTab,
  userProgress,
  onOpenProfile,
}) => {
  const [statsOpen, setStatsOpen] = useState(false);
  const [achievementsOpen, setAchievementsOpen] = useState(false);
  const [coinsOpen, setCoinsOpen] = useState(false);
  const coinLearner = activeLearnerId();
  const coins = useCoinBalance(coinLearner);
  const coinsOn = useCoins().enabled;
  const session = useSession();
  // Only a child's own session has a Shop; an adult's chip stays a plain number.
  const shopOpen = useShop().enabled;
  const shopLearner = session?.learnerId && coinsOn && shopOpen ? session.learnerId : null;
  const shopNews = useShopNews(shopLearner, session?.learnerBirthYear ? new Date().getFullYear() - session.learnerBirthYear : undefined);
  const shareOffers = useShareOffers(shopLearner);
  /** Something new in reach, or a buddy's share waiting: the chip gets a dot until the Shop is opened. */
  const shopDot = Boolean(shopLearner) && (shopNews.fresh || shareOffers.size > 0);
  const streak = useStreak(userProgress);
  const items = useNavItems();
  const { t } = useT();

  const { primary, overflow } = splitTabs(items, { learner: childLayout, word: (key) => (hasMessage(key) ? t(key) : undefined) });

  const active = items.find((item) => item.id === activeTab);
  const brandHeader = childLayout && primary.some((item) => item.id === activeTab);
  /*
   * A page reached from inside Settings keeps Settings lit.
   *
   * Profile and the management pages are not tabs, so without this the bar
   * shows nothing selected while one of them fills the screen — which reads as
   * the app having lost its place. Settings is where the learner walked in
   * from, so Settings is what stays marked.
   */
  const activeInOverflow = overflow.some((item) => item.id === activeTab);

  const tabs: UITabBarItem[] = primary.map((item) => ({
    id: item.id,
    label: item.label,
    icon: <SidebarIcon name={item.icon} size={22} className="w-[22px] h-[22px]" />,
  }));

  const go = (id: string) => {
    playSound("pop");
    onSelectTab(id as TabId);
  };

  return (
    <>
      <UIAppBar
        /* No logo on a phone. A mark in the top-left is where a browser puts a
           back button and where an app puts nothing at all — on 390px it costs
           40px of the one line that has to say which page this is, to repeat
           what the icon on the home screen already said. The rail carries the
           brand at the widths with room for it. */
        className={childLayout ? "child-toolbar" : undefined}
        /* A learner's bar names the page they are on (Home, Discovery, …), so the
           page itself needs no second big title under it on a phone. */
        /* The page's name in capitals (HOME, FRIENDS …): by CSS, so the translations stay as written and Khmer is untouched. */
        title={(() => {
          const page = (childLayout ? primary.find((item) => item.id === activeTab)?.label : undefined) ?? active?.label;
          const cls = [childLayout ? "child-toolbar-brand" : "", page ? "uppercase tracking-wide" : ""].filter(Boolean).join(" ");
          return <span className={cls || undefined}>{page ?? config.brand.title}</span>;
        })()}
        subtitle={brandHeader ? undefined : session ? accountSubtitle(session) : config.brand.subtitle}
        actions={
          <>
            {/* Hidden outright when a parent has switched streaks off — a flame
                frozen at zero is a broken feature, not a disabled one. */}
            {streak.config.enabled && (
              <button
                type="button"
                onClick={() => {
                  playSound("pop");
                  setStatsOpen(true);
                }}
                className="cursor-pointer transition hover:opacity-85 active:scale-95"
                aria-label={t("nav.viewStatistics")}
              >
                <UIAppBarChip
                  tone="streak"
                  /* The line icon, not the drawn flame from the art library: at
                     16px that is a smudge, and it carries its own colours, which
                     fight the chip it sits in. This one takes `currentColor`. */
                  icon={<UIRewardIcon kind="streak" />}
                  value={streak.days}
                  label={t(streak.cadence === "weekly" ? "streak.weeksChip" : "streak.daysChip", { count: streak.days })}
                />
              </button>
            )}
            {coinsOn && (
              <button
                type="button"
                onClick={() => {
                  playSound("pop");
                  setCoinsOpen(true);
                }}
                className="relative cursor-pointer transition hover:opacity-85 active:scale-95"
                aria-label={shopDot ? `${t("coins.open")}. ${t("coins.newInShop")}` : t("coins.open")}
                data-testid="coins-chip"
              >
                <UIAppBarChip
                  tone="coins"
                  icon={<UIRewardIcon kind="coins" />}
                  value={childLayout ? formatNumber(coins) : compact(coins)}
                  label={t("coins.chip", { count: coins })}
                />
                {shopDot ? (
                  <span
                    className="pointer-events-none absolute -right-0.5 -top-0.5 h-3 w-3 rounded-full border-2 border-surface bg-pink-500"
                    aria-hidden="true"
                    data-testid="coins-chip-dot"
                  />
                ) : null}
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                playSound("pop");
                setAchievementsOpen(true);
              }}
              className="cursor-pointer transition hover:opacity-85 active:scale-95"
              aria-label={t("nav.viewAchievements")}
            >
              <UIAppBarChip
                icon={<UIRewardIcon kind="xp" />}
                value={childLayout ? formatNumber(userProgress.xp) : compact(userProgress.xp)}
                label={t("progress.xp", { xp: userProgress.xp })}
              />
            </button>
            {/* Adults only. A child's bar has no bell because nothing is ever
                addressed to a learner — the endpoint answers them with an empty
                list rather than a refusal, and drawing one would be a control
                that never has anything in it. */}
            {/* A child's bell holds what is addressed to the child (a friend's cheer), never the account's. */}
            {session && <NotificationsBell />}
            {/* A learner's laptop has the profile card on the rail; this copy is for a phone, which has no rail. */}
            {config.profile && (
              <span className={childLayout ? "child-toolbar-profile" : "contents"}>
                <AccountMenu profile={config.profile} onOpenProfile={onOpenProfile ?? (() => onSelectTab("profile"))} onOpenSettings={childLayout ? () => onSelectTab("settings") : undefined} />
              </span>
            )}
          </>
        }
      />

      <UITabBar items={tabs} activeId={activeInOverflow && !childLayout ? "settings" : activeTab} onSelect={go} />

      <CoinsModal
        isOpen={coinsOpen}
        onClose={() => setCoinsOpen(false)}
        learner={coinLearner}
        onOpenShop={
          coinLearner && ShopAPI.current().enabled
            ? () => {
                setCoinsOpen(false);
                onSelectTab("shop");
              }
            : undefined
        }
      />

      <StatisticsModal
        isOpen={statsOpen}
        onClose={() => setStatsOpen(false)}
        onOpenProfile={() => {
          setStatsOpen(false);
          onSelectTab("profile");
        }}
      />

      <AchievementsModal
        isOpen={achievementsOpen}
        onClose={() => setAchievementsOpen(false)}
        onOpenProfile={() => {
          setAchievementsOpen(false);
          onSelectTab("profile");
        }}
      />

    </>
  );
};
