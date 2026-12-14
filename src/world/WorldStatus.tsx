import { useState } from "react";
import { useCoinBalance } from "../lib/coinLedger";
import { useCoins } from "../lib/coins";
import { formatNumber, hasMessage, useT } from "../lib/i18n";
import { activeLearnerId } from "../lib/learning/learningLog";
import { ShopAPI } from "../lib/shop";
import { useSession } from "../lib/sync";
import { playSound } from "../utils/audio";
import { CoinsModal } from "../components/account/CoinsModal";
import { NotificationsBell } from "../components/account/NotificationsBell";
import { learnerItems, useNavItems } from "../components/navRecord";
import type { TabId } from "../components/navTabs";
import { UIRewardIcon } from "../components/ui/UIRewardIcon";

const chip = "koda-glass koda-press flex h-10 items-center gap-1.5 rounded-full px-3 text-sm font-black text-slate-900";

/**
 * The app's top bar, inside a full-screen Koda World place: coins (the coin
 * pop-up, and the Shop from it), XP, and the bell. Small glass chips at the
 * top left, so the room keeps the screen.
 */
export function WorldStatus({ xp, onOpenTab }: { xp: number; onOpenTab(tab: TabId): void }) {
  const { t, language } = useT();
  const [coinsOpen, setCoinsOpen] = useState(false);
  const learner = activeLearnerId();
  const coins = useCoinBalance(learner);
  const coinsOn = useCoins().enabled;
  const session = useSession();
  return (
    <div className="pointer-events-auto flex items-center gap-1.5">
      {coinsOn && (
        <button type="button" className={chip} aria-label={t("coins.open")} data-testid="world-coins"
          onClick={() => {
            playSound("pop");
            setCoinsOpen(true);
          }}>
          <UIRewardIcon kind="coins" />
          {formatNumber(coins, language)}
        </button>
      )}
      <span className={chip} aria-label={t("progress.xp", { xp })} role="img">
        <UIRewardIcon kind="xp" />
        {formatNumber(xp, language)}
      </span>
      {/* No glass wrapper: its blur would hold the list inside it. */}
      {session && <NotificationsBell opens="corner" />}
      <CoinsModal
        isOpen={coinsOpen}
        onClose={() => setCoinsOpen(false)}
        learner={learner}
        onOpenShop={learner && ShopAPI.current().enabled ? () => {
          setCoinsOpen(false);
          onOpenTab("shop");
        } : undefined}
      />
    </div>
  );
}

/** The app's other places, for a full-screen place's menu: a learner's rail, then Profile and Settings. */
export function useWorldPlaces(): { id: TabId; label: string }[] {
  const { t } = useT();
  const items = learnerItems(useNavItems(), (key) => (hasMessage(key) ? t(key) : undefined), { rail: true });
  return [
    ...items.filter((item) => item.id !== "home").map((item) => ({ id: item.id as TabId, label: item.label })),
    { id: "profile" as TabId, label: t("nav.profile") },
    { id: "settings" as TabId, label: t("nav.settings") },
  ];
}
