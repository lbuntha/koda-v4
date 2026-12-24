import type { ReactNode } from "react";
import { useCoinBalance } from "../lib/coinLedger";
import { useCoins } from "../lib/coins";
import { formatNumber, hasMessage, useT } from "../lib/i18n";
import { activeLearnerId } from "../lib/learning/learningLog";
import { ShopAPI } from "../lib/shop";
import { useSession } from "../lib/sync";
import { playSound } from "../utils/audio";
import { CoinsView, OpenShopButton } from "../components/account/CoinsModal";
import { NotificationsPanel, useNotifications } from "../components/account/NotificationsList";
import { SidebarIcon } from "../components/ui";
import { UIArtIcon } from "../components/ui/UIArtIcon";
import type { RoomPanel } from "./home/KodaHomePage";
import { learnerItems, useNavItems } from "../components/navRecord";
import type { TabId } from "../components/navTabs";
import { UIRewardIcon } from "../components/ui/UIRewardIcon";

const chip = "koda-glass koda-press flex h-10 items-center gap-1.5 rounded-full px-3 text-sm font-black text-slate-900";

/**
 * The app's top bar, inside a full-screen Koda World place: coins, XP and the
 * bell as small glass chips at the top left, so the place keeps the screen.
 * Coins and the bell open glass pop-ups in the place (`useWorldPanels`): the
 * same coins and notifications parts the app's top bar uses, drawn as glass.
 */
export function WorldStatus({ xp, onOpenPanel }: { xp: number; onOpenPanel(id: WorldPanelId): void }) {
  const { t, language } = useT();
  const learner = activeLearnerId();
  const coins = useCoinBalance(learner);
  const coinsOn = useCoins().enabled;
  const session = useSession();
  const { unread } = useNotifications();
  const open = (id: WorldPanelId) => {
    playSound("pop");
    onOpenPanel(id);
  };
  return (
    <div className="pointer-events-auto flex items-center gap-1.5">
      {coinsOn && (
        <button type="button" className={chip} aria-label={t("coins.open")} data-testid="world-coins" onClick={() => open("coins")}>
          <UIRewardIcon kind="coins" />
          {formatNumber(coins, language)}
        </button>
      )}
      <span className={chip} aria-label={t("progress.xp", { xp })} role="img">
        <UIRewardIcon kind="xp" />
        {formatNumber(xp, language)}
      </span>
      {session && (
        <button type="button" data-testid="world-bell" onClick={() => open("notes")}
          aria-label={unread ? t("admin.notificationsBell.notificationsUnreadUnread", { unread }) : t("admin.notificationsBell.notifications")}
          className="koda-glass koda-press relative grid size-10 place-items-center rounded-full text-slate-900">
          <UIArtIcon id="kit-bell" className="h-5 w-5" />
          {unread > 0 && <span className="absolute right-2 top-2 h-2 w-2 rounded-full bg-rose-500 ring-2 ring-white" />}
        </button>
      )}
    </div>
  );
}

export type WorldPanelId = "coins" | "notes";

/** The pop-ups WorldStatus opens, for the place's glass panel. */
export function useWorldPanels(onOpenTab: (tab: TabId) => void): RoomPanel[] {
  const { t } = useT();
  const learner = activeLearnerId();
  const shopOpen = Boolean(learner) && ShopAPI.current().enabled;
  return [
    {
      id: "coins",
      title: t("coins.title"),
      render: (close) => {
        const toShop = shopOpen ? () => {
          close();
          onOpenTab("shop");
        } : undefined;
        return (
          <div className="space-y-3">
            <CoinsView learner={learner} onOpenShop={toShop} look="glass" />
            {toShop && <OpenShopButton learner={learner} onOpenShop={toShop} look="glass" />}
          </div>
        );
      },
    },
    { id: "notes", title: t("admin.notificationsBell.notifications"), render: (close) => <NotificationsPanel look="glass" onClose={close} /> },
  ];
}

/** The app's other places, for a full-screen place's menu: a learner's rail, then Profile and Settings. */
export function useWorldPlaces(): { id: TabId; label: string; icon: ReactNode }[] {
  const { t } = useT();
  const all = useNavItems();
  const icon = (name?: string) => <SidebarIcon name={name} size={24} className="size-6" />;
  const items = learnerItems(all, (key) => (hasMessage(key) ? t(key) : undefined), { rail: true });
  return [
    ...items.filter((item) => item.id !== "home").map((item) => ({ id: item.id as TabId, label: item.label, icon: icon(item.icon) })),
    { id: "profile" as TabId, label: t("nav.profile"), icon: icon(all.find((x) => x.id === "profile")?.icon ?? "user") },
    { id: "settings" as TabId, label: t("nav.settings"), icon: icon(all.find((x) => x.id === "settings")?.icon ?? "settings") },
  ];
}
