import { useEffect, useState, type ReactNode } from "react";
import { KodaStanding } from "../KodaStanding";
import { chooseKodaAvatar, useKodaAvatar } from "../../lib/useKodaAvatar";
import { kodaAvatarId } from "../../lib/kodaAvatarIds";
import { outfitFromItems, WEARABLES, isWearable } from "../../lib/wardrobe";
import { OutfitPreview, WearableIcon } from "./OutfitPreview";
import { TryOnRoom } from "./TryOnRoom";
import { ScooterPicture } from "./ScooterPicture";
import { canTryOn } from "./useDressUp";
import { Check, ChevronRight, Store, ChevronLeft, Shirt, Ticket } from "lucide-react";

import { formatNumber, useT } from "../../lib/i18n";
import { useSession } from "../../lib/sync";
import { useCoinBalance, type BuyRefusal } from "../../lib/coinLedger";
import { useCoins } from "../../lib/coins";
import { useMyPicture } from "../../lib/myPicture";
import {
  KINDS,
  withStarter,
  inventory,
  buyItem,
  freezesHeld,
  offeredTo, useDressAccess,
  priceOf,
  useShop,
  useShopItems,
  useShopTick,
  wearItem,
  wornItem,
  type ShopItem,
  type ShopKind,
} from "../../lib/shop";
import { useItemName } from "./itemName";
import { ShopNews, affordable } from "../../lib/shopNews";
import { useRewards } from "../../lib/rewards";
import { RewardsTab } from "./RewardsTab";
import { UIAvatar, UIAvatarFrame, UIButton, UIModal, UIRewardIcon, UITabs } from "../ui";
import { useStreakOn } from "../../lib/streak";

/**
 * The coin shop, for a child: what coins buy, at fixed prices, every item shown
 * before buying. "My things" is where kept items are worn.
 *
 * Phone first: one column of sections, the balance always at the top.
 */

const SECTIONS: ShopKind[] = ["freeze", "frame", "companion", "ride", ...WEARABLES];

/** Always one in use: another is chosen instead of taking this one off. */
const kept = (slot: ShopKind) => slot === "companion" || slot === "ride";

/** What an item looks like, on its own. */
export function ShopItemPicture({ item, avatarSeed, name }: { item: ShopItem; avatarSeed?: string; name: string }) {
  if (item.kind === "companion") return <KodaStanding avatar={kodaAvatarId(item.value)} size={96} />;
  if (item.kind === "ride") return <ScooterPicture tone={item.value} />;
  if (isWearable(item.kind)) return <WearableIcon kind={item.kind} color={item.value} style={item.style} />;
  if (item.kind === "freeze") {
    return (
      <span className="flex aspect-square w-full items-center justify-center rounded-2xl bg-gradient-to-br from-sky-300 to-indigo-600">
        <Ticket className="h-1/2 w-1/2 -rotate-12 text-white" aria-hidden="true" />
      </span>
    );
  }
  if (item.kind === "frame") {
    return (
      <span className="flex aspect-square w-full items-center justify-center rounded-2xl bg-surface-muted p-3">
        <UIAvatarFrame colour={item.value} className="h-full w-full">
          <UIAvatar name={name} seed={avatarSeed} size="fill" decorative />
        </UIAvatarFrame>
      </span>
    );
  }
  return null;
}

type Tab = "shop" | "rewards" | "mine";

/** Steps through a long list: a few first, then `step` more per tap, so a long section never draws all at once. */
function SteppedGrid<T>({ items, first, step = 24, render, testId }: { items: T[]; first: number; step?: number; render: (item: T) => ReactNode; testId?: string }) {
  const { t } = useT();
  const [shown, setShown] = useState(first);
  const left = items.length - shown;
  return (
    <>
      <ul className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">{items.slice(0, shown).map(render)}</ul>
      {left > 0 ? (
        <UIButton size="sm" variant="secondary" fullWidth onClick={() => setShown((n) => n + step)} data-testid={testId ? `${testId}-more` : undefined}>
          {t("shop.seeMore", { count: formatNumber(left) })}
        </UIButton>
      ) : shown > first ? (
        <UIButton size="sm" variant="ghost" fullWidth onClick={() => setShown(first)}>
          {t("shop.seeLess")}
        </UIButton>
      ) : null}
    </>
  );
}

/** How many a section shows before "See more": two rows on a phone. */
const FIRST_SHOWN = 4;

export function ShopPage({
  onBack,
  onPublicViewChange,
  onWalkIn,
  onLearn,
}: {
  onBack?: () => void;
  /** Not enough coins: to today's lessons. */
  onLearn?: () => void;
  /** Into the 3D mall. */
  onWalkIn?(): void;
  onPublicViewChange?(visible: boolean): void;
}) {
  const { t } = useT();
  const session = useSession();
  const showStreak = useStreakOn();
  const learner = session?.learnerId ?? "";
  const shop = useShop();
  const allItems = useShopItems();
  const character = useKodaAvatar();
  const avatarSeed = useMyPicture();
  const coins = useCoins();
  const shopTick = useShopTick();
  const balance = useCoinBalance(learner);
  const name = useItemName();
  const [tab, setTab] = useState<Tab>("shop");
  const [buying, setBuying] = useState<ShopItem | null>(null);
  const [bought, setBought] = useState<ShopItem | null>(null);
  const [refused, setRefused] = useState<BuyRefusal | null>(null);
  const [paying, setPaying] = useState(false);
  const [tryingFor, setTryingFor] = useState<{ learner: string; item?: string }>();
  const access = useDressAccess(learner);
  const trying = access && !!learner && tryingFor?.learner === learner && (tab === "mine" || tab === "shop");
  useEffect(() => { setTryingFor(undefined); }, [learner, tab, shop.enabled, access]);
  const publicView = tab === "shop" && !trying && !buying && !bought && !refused;
  useEffect(() => { onPublicViewChange?.(publicView); }, [onPublicViewChange, publicView]);
  const rewardsView = useRewards(learner || null);
  // Opening the Shop is seeing what is in reach: the coin chip's dot goes until something new is.
  useEffect(() => {
    if (!learner) return;
    const age = session?.learnerBirthYear ? new Date().getFullYear() - session.learnerBirthYear : undefined;
    ShopNews.seen(learner, affordable(learner, age, allItems).map((it) => it.id));
  }, [learner, session?.learnerBirthYear, shopTick, allItems]);

  if (!learner) return null;
  const age = session?.learnerBirthYear ? new Date().getFullYear() - session.learnerBirthYear : undefined;
  const held = freezesHeld(learner, shop.items);
  const owns = inventory(learner);
  const forSale = shop.enabled ? allItems.filter((it) => offeredTo(it, age, access)) : [];
  const confirm = async () => {
    if (!buying || paying) return;
    setPaying(true);
    setRefused(null);
    const item = buying;
    const why = await buyItem(learner, item);
    setPaying(false);
    if (why) {
      setRefused(why);
      return;
    }
    setBought(item);
    setBuying(null);
  };

  const wear = (item: ShopItem) => {
    const slot = KINDS[item.kind].slot;
    if (!slot) return;
    if (item.kind === "companion") chooseKodaAvatar(kodaAvatarId(item.value));
    else wearItem(learner, slot, item);
  };

  const buyLabel = (item: ShopItem) => {
    const price = priceOf(item);
    if (KINDS[item.kind].keep && owns(item)) return null;
    if (item.kind === "freeze" && held >= coins.freezeHold) return t("shop.full");
    if (balance < price) return t("shop.needMore", { count: formatNumber(price - balance) });
    return null;
  };

  const card = (item: ShopItem) => {
    const price = priceOf(item);
    const owned = KINDS[item.kind].keep && owns(item);
    const blocked = buyLabel(item);
    const row = item.kind === "freeze";
    return (
      <li
        key={item.id}
        className={`flex gap-2 rounded-2xl border border-line bg-surface p-2.5 ${row ? "col-span-full flex-row flex-wrap items-center" : "flex-col"}`}
        data-testid={`shop-item-${item.id}`}
      >
        {row ? (
          <span className="w-16 shrink-0">
            <ShopItemPicture item={item} avatarSeed={avatarSeed} name={name(item)} />
          </span>
        ) : (
          <ShopItemPicture item={item} avatarSeed={avatarSeed} name={name(item)} />
        )}
        <div className={`min-w-0 px-0.5 ${row ? "flex-1" : ""}`}>
          <p className="truncate text-sm font-bold text-ink">{name(item)}</p>
          {item.kind === "freeze" ? (
            <p className="text-xs text-muted">{t("shop.freezeHeld", { count: formatNumber(held), max: formatNumber(coins.freezeHold) })}</p>
          ) : null}
        </div>
        {owned ? (
          <span className="mt-auto flex items-center justify-center gap-1 rounded-xl bg-emerald-50 py-2 text-sm font-bold text-emerald-700 dark:bg-emerald-500/10 dark:text-emerald-300">
            <Check className="h-4 w-4" aria-hidden="true" />
            {t("shop.yours")}
          </span>
        ) : (
          <UIButton
            size="sm"
            fullWidth={!row}
            className={row ? "shrink-0" : "mt-auto"}
            disabled={Boolean(blocked) && !canTryOn(item)}
            icon={<UIRewardIcon kind="coins" size={16} />}
            aria-label={t("shop.buyFor", { name: name(item), price: formatNumber(price) })}
            onClick={() => {
              if (canTryOn(item)) return setTryingFor({ learner, item: item.id });
              setRefused(null);
              setBuying(item);
            }}
          >
            {blocked ?? formatNumber(price)}
          </UIButton>
        )}
      </li>
    );
  };

  const mine = withStarter(learner, allItems).filter((it) => KINDS[it.kind].keep && owns(it));

  return (
    <div className="mx-auto w-full max-w-3xl space-y-4 px-3 pb-24 pt-3 sm:px-6" data-testid="shop-page">
      <div className="flex items-center justify-between gap-3">
        <div className="flex min-w-0 items-center gap-2.5">
          {onBack ? (
            <UIButton variant="secondary" size="icon" icon={<ChevronLeft />} aria-label={t("shop.back")} onClick={onBack} className="shrink-0" data-testid="shop-back" />
          ) : null}
          <h1 className="text-2xl font-black text-ink">{t("shop.title")}</h1>
        </div>
        <span className="flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-lg font-black tabular-nums text-ink dark:border-emerald-500/25 dark:bg-emerald-500/10" data-testid="shop-balance">
          <UIRewardIcon kind="coins" size={22} />
          {formatNumber(balance)}
        </span>
      </div>

      {onWalkIn && shop.enabled && tab === "shop" && (
        <button type="button" onClick={onWalkIn} data-testid="shop-walk-in"
          className="flex w-full items-center gap-3 rounded-2xl bg-gradient-to-r from-violet-600 to-indigo-600 p-3 text-left text-white shadow-lg transition active:scale-[.99]">
          <span className="grid size-12 shrink-0 place-items-center rounded-2xl bg-white/20"><Store aria-hidden className="size-7" /></span>
          <span className="min-w-0 flex-1"><span className="block text-lg font-black leading-tight">{t("shop.room.walkIn")}</span>
            <span className="block text-sm font-semibold text-violet-100">{t("shop.room.walkInHelp")}</span></span>
          <ChevronRight aria-hidden className="size-6 shrink-0" />
        </button>
      )}

      <UITabs
        items={[
          { id: "shop", label: t("shop.tabShop") },
          ...(rewardsView && rewardsView !== "offline" && rewardsView.enabled ? [{ id: "rewards" as const, label: t("shop.tabRewards") }] : []),
          { id: "mine", label: t("shop.tabMine"), count: mine.length + (held ? 1 : 0) || undefined },
        ]}
        value={tab}
        onChange={setTab}
        label={t("shop.title")}
      />

      {access && ((tab === "shop" && shop.enabled) || tab === "mine") &&
        <UIButton fullWidth variant="secondary" icon={<Shirt />} onClick={() => setTryingFor({ learner })}>
          {t("shop.tryOn.title")}
        </UIButton>}
      {trying && <TryOnRoom learner={learner} onLearn={onLearn} start={tab === "mine" ? "mine" : "shop"}
        initialId={tryingFor?.item} onClose={() => setTryingFor(undefined)} />}
      {tab === "shop" ? (
        !shop.enabled || forSale.length === 0 ? (
          <p className="rounded-2xl border border-line bg-surface p-6 text-center text-sm text-muted">{t("shop.closed")}</p>
        ) : (
          <>
            {SECTIONS.map((kind) => {
              const items = forSale.filter((it) => it.kind === kind);
              if (!items.length) return null;
              return (
                <section key={kind} className="space-y-2">
                  <div>
                    <h2 className="text-base font-bold text-ink">{t(`shop.kinds.${kind}`)}</h2>
                    <p className="text-xs text-muted">{t(`shop.kindNotes.${kind}`)}</p>
                  </div>
                  {kind === "freeze" ? (
                    <ul className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">{items.map(card)}</ul>
                  ) : (
                    <SteppedGrid items={items} first={FIRST_SHOWN} render={card} />
                  )}
                </section>
              );
            })}
          </>
        )
      ) : tab === "rewards" ? (
        <RewardsTab view={rewardsView} />
      ) : (
        <div className="space-y-4">
          {held > 0 && showStreak ? (
            <div className="flex items-center gap-3 rounded-2xl border border-line bg-surface p-3">
              <span className="w-12 shrink-0">
                <ShopItemPicture item={{ id: "streak-freeze", kind: "freeze", price: 0, value: "" }} name="" />
              </span>
              <div className="min-w-0">
                <p className="text-sm font-bold text-ink">{t("shop.items.streak-freeze")}</p>
                <p className="text-xs text-muted">{t("shop.freezeHeld", { count: formatNumber(held), max: formatNumber(coins.freezeHold) })}</p>
              </div>
            </div>
          ) : null}
          {!trying && mine.some((item) => isWearable(item.kind)) && <OutfitPreview label={t("shop.wardrobe.title")} />}
          {mine.length === 0 && held === 0 ? (
            <p className="rounded-2xl border border-line bg-surface p-6 text-center text-sm text-muted">{t("shop.nothingYet")}</p>
          ) : null}
          {(["frame", "companion", "ride", ...WEARABLES] as const).map((slot) => {
            const items = mine.filter((it) => KINDS[it.kind].slot === slot);
            if (!items.length) return null;
            const worn = wornItem(learner, slot);
            return (
              <section key={slot} className="space-y-2">
                <h2 className="text-base font-bold text-ink">{t(`shop.kinds.${slot}`)}</h2>
                <SteppedGrid
                  items={items}
                  first={FIRST_SHOWN}
                  render={(item) => {
                    const wearing = slot === "companion" ? character === item.value : worn?.id === item.id;
                    return (
                      <li key={item.id} className={`flex flex-col gap-2 rounded-2xl border bg-surface p-2.5 ${wearing ? "border-violet-500" : "border-line"}`} data-testid={`mine-item-${item.id}`}>
                        <ShopItemPicture item={item} avatarSeed={avatarSeed} name={name(item)} />
                        <p className="truncate px-0.5 text-sm font-bold text-ink">{name(item)}</p>
                        {wearing ? (
                          <UIButton size="sm" variant="secondary" fullWidth disabled={kept(slot)} onClick={() => wearItem(learner, slot, null)}>
                            {t(slot === "pet" ? "shop.pet.remove" : slot === "ride" ? "shop.ride.using" : kept(slot) ? "shop.wearing" : "shop.takeOff")}
                          </UIButton>
                        ) : (
                          <UIButton size="sm" fullWidth onClick={() => wear(item)}>
                            {t(slot === "pet" ? "shop.pet.wear" : slot === "ride" ? "shop.ride.use" : "shop.wear")}
                          </UIButton>
                        )}
                      </li>
                    );
                  }}
                />
              </section>
            );
          })}
        </div>
      )}

      <UIModal
        isOpen={Boolean(buying)}
        onClose={() => setBuying(null)}
        title={buying ? name(buying) : ""}
        maxWidth="max-w-sm"
        tone="plain"
        footer={
          <div className="flex w-full gap-2">
            <UIButton variant="secondary" fullWidth onClick={() => setBuying(null)}>
              {t("shop.notNow")}
            </UIButton>
            <UIButton fullWidth onClick={() => void confirm()} disabled={paying} data-testid="shop-confirm">
              {paying ? t("shop.paying") : t("shop.buy")}
            </UIButton>
          </div>
        }
      >
        {buying ? (
          <div className="space-y-3">
            {canTryOn(buying) ? (
              <OutfitPreview label={name(buying)} outfit={outfitFromItems([buying])}
                avatar={buying.kind === "companion" ? kodaAvatarId(buying.value) : undefined} />
            ) : <div className="mx-auto w-32">
              <ShopItemPicture item={buying} avatarSeed={avatarSeed} name={name(buying)} />
            </div>}
            <p className="text-center text-base font-bold text-ink">{t("shop.confirm", { price: formatNumber(priceOf(buying)) })}</p>
            <p className="text-center text-sm text-muted">{t("shop.after", { count: formatNumber(Math.max(0, balance - priceOf(buying))) })}</p>
            {refused ? <p className="text-center text-sm font-bold text-rose-600">{t(`shop.refused.${refused}`)}</p> : null}
          </div>
        ) : null}
      </UIModal>

      <UIModal
        isOpen={Boolean(bought)}
        onClose={() => setBought(null)}
        title={t("shop.yoursNow")}
        maxWidth="max-w-sm"
        tone="plain"
        footer={
          <div className="flex w-full gap-2">
            <UIButton variant="secondary" fullWidth onClick={() => setBought(null)}>
              {t("common.close")}
            </UIButton>
            {bought && KINDS[bought.kind].keep ? (
              <UIButton
                fullWidth
                onClick={() => {
                  wear(bought);
                  setBought(null);
                }}
              >
                {t("shop.wearNow")}
              </UIButton>
            ) : null}
          </div>
        }
      >
        {bought ? (
          <div className="space-y-3" data-testid="shop-bought">
            <div className="mx-auto w-32">
              <ShopItemPicture item={bought} avatarSeed={avatarSeed} name={name(bought)} />
            </div>
            <p className="text-center text-base font-bold text-ink">{name(bought)}</p>
            {bought.kind === "freeze" ? <p className="text-center text-sm text-muted">{t("shop.freezeNote")}</p> : null}
          </div>
        ) : null}
      </UIModal>
    </div>
  );
}
