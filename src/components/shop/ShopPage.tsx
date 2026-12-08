import { useState, type ReactNode } from "react";
import { Check, Ticket } from "lucide-react";

import { formatNumber, useT } from "../../lib/i18n";
import { useSession, SessionAPI } from "../../lib/sync";
import { CoinLedger, useCoinBalance, type BuyRefusal } from "../../lib/coinLedger";
import { useCoins } from "../../lib/coins";
import { artAvatarSeed } from "../../lib/avatar";
import {
  KINDS,
  ShopAPI,
  artName,
  buyItem,
  freezesHeld,
  offeredTo,
  priceOf,
  useShop,
  useShopItems,
  useShopTick,
  wearItem,
  wornItem,
  type ShopCollection,
  type ShopItem,
  type ShopKind,
} from "../../lib/shop";
import { SvgAsset } from "../../assets/svg";
import { bannerThemeImage } from "../learn/ChildHomeHero";
import { UIAvatar, UIAvatarFrame, UIButton, UIModal, UIRewardIcon, UITabs } from "../ui";
import { streakOn } from "../../lib/streak";

/**
 * The coin shop, for a child: what coins buy, at fixed prices, every item shown
 * before buying. "My things" is where kept items are worn.
 *
 * Phone first: one column of sections, the balance always at the top.
 */

const SECTIONS: ShopKind[] = ["freeze", "frame", "banner", "avatar"];
const SHIPPED_NAMES = new Set([
  "streak-freeze",
  "frame-violet",
  "frame-sky",
  "frame-rose",
  "frame-emerald",
  "frame-rainbow",
]);

export function useItemName(): (item: ShopItem) => string {
  const { t, language } = useT();
  return (item) => {
    const own = language === "km" ? item.names?.km || item.names?.en : item.names?.en || item.names?.km;
    if (own) return own;
    if (item.collection) {
      const col = ShopAPI.current().collections.find((c) => c.id === item.collection);
      return artName(item.value, col?.category);
    }
    // A shipped banner theme goes by the name Home already gives it.
    if (item.kind === "banner" && bannerThemeImage(item.value)) return t(`childLearning.banner.themes.${item.value}`);
    return SHIPPED_NAMES.has(item.id) ? t(`shop.items.${item.id}`) : item.id;
  };
}

/** What an item looks like, on its own. */
/** A collection's name in the child's language, or its Art category made readable. */
export function useCollectionName(): (col: ShopCollection) => string {
  const { language } = useT();
  return (col) =>
    (language === "km" ? col.names?.km || col.names?.en : col.names?.en || col.names?.km) || artName(col.category);
}

export function ShopItemPicture({ item, avatarSeed, name }: { item: ShopItem; avatarSeed?: string; name: string }) {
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
  if (item.kind === "avatar") {
    return (
      <span className="flex aspect-square w-full items-center justify-center rounded-2xl bg-surface-muted p-3">
        <UIAvatar name={name} seed={artAvatarSeed(item.value)} size="fill" decorative />
      </span>
    );
  }
  const image = bannerThemeImage(item.value);
  return (
    <span className="block aspect-[3/1] w-full overflow-hidden rounded-2xl bg-surface-muted">
      {image ? (
        <img src={image} alt="" width={2040} height={680} loading="lazy" decoding="async" className="h-full w-full object-cover" />
      ) : (
        <SvgAsset id={item.value} size="100%" cover untitled />
      )}
    </span>
  );
}

type Tab = "shop" | "mine";

/** Steps through a long list: a few first, then `step` more per tap, so a big Art collection never draws all at once. */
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
const firstShown = (kind: ShopKind) => (kind === "banner" ? 2 : 4);

export function ShopPage({ onBack }: { onBack?: () => void }) {
  const { t } = useT();
  const session = useSession();
  const learner = session?.learnerId ?? "";
  const shop = useShop();
  const allItems = useShopItems();
  const collectionName = useCollectionName();
  const coins = useCoins();
  useShopTick();
  const balance = useCoinBalance(learner);
  const name = useItemName();
  const [tab, setTab] = useState<Tab>("shop");
  const [buying, setBuying] = useState<ShopItem | null>(null);
  const [bought, setBought] = useState<ShopItem | null>(null);
  const [refused, setRefused] = useState<BuyRefusal | null>(null);
  const [paying, setPaying] = useState(false);

  if (!learner) return null;
  const age = session?.learnerBirthYear ? new Date().getFullYear() - session.learnerBirthYear : undefined;
  const held = freezesHeld(learner, shop.items);
  const owns = (item: ShopItem) => CoinLedger.bought(learner, item.id) > 0;
  const forSale = shop.enabled ? allItems.filter((it) => offeredTo(it, age)) : [];
  const avatarSeed = session?.avatarSeed;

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
    wearItem(learner, slot, item);
    if (item.kind === "avatar") void SessionAPI.updateAvatar(artAvatarSeed(item.value)).catch(() => {});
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
    const wide = item.kind === "banner" || item.kind === "freeze";
    const row = item.kind === "freeze";
    return (
      <li
        key={item.id}
        className={`flex gap-2 rounded-2xl border border-line bg-surface p-2.5 ${wide ? "col-span-full" : ""} ${row ? "flex-row flex-wrap items-center" : "flex-col"}`}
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
          {/* A picture from an Art collection is named only when the owner named it: file names are not words for a child. */}
          {!item.collection || item.names ? <p className="truncate text-sm font-bold text-ink">{name(item)}</p> : null}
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
            disabled={Boolean(blocked)}
            icon={<UIRewardIcon kind="coins" size={16} />}
            aria-label={t("shop.buyFor", { name: name(item), price: formatNumber(price) })}
            onClick={() => {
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

  const mine = allItems.filter((it) => KINDS[it.kind].keep && owns(it));

  return (
    <div className="mx-auto w-full max-w-3xl space-y-4 px-3 pb-24 pt-3 sm:px-6" data-testid="shop-page">
      <div className="flex items-center justify-between gap-3">
        <h1 className="text-2xl font-black text-ink">{t("shop.title")}</h1>
        <span className="flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-lg font-black tabular-nums text-ink dark:border-emerald-500/25 dark:bg-emerald-500/10" data-testid="shop-balance">
          <UIRewardIcon kind="coins" size={22} />
          {formatNumber(balance)}
        </span>
      </div>

      <UITabs
        items={[
          { id: "shop", label: t("shop.tabShop") },
          { id: "mine", label: t("shop.tabMine"), count: mine.length + (held ? 1 : 0) || undefined },
        ]}
        value={tab}
        onChange={setTab}
        label={t("shop.title")}
      />

      {tab === "shop" ? (
        !shop.enabled || forSale.length === 0 ? (
          <p className="rounded-2xl border border-line bg-surface p-6 text-center text-sm text-muted">{t("shop.closed")}</p>
        ) : (
          <>
            {/* Collections from Art first: a set to finish is the reason to save. */}
            {shop.collections.map((col) => {
              const items = forSale.filter((it) => it.collection === col.id);
              if (!items.length) return null;
              const got = items.filter(owns).length;
              return (
                <section key={col.id} className="space-y-2" data-testid={`shop-collection-${col.id}`}>
                  <div className="flex items-end justify-between gap-3">
                    <div className="min-w-0">
                      <h2 className="text-base font-bold text-ink">{collectionName(col)}</h2>
                      <p className="text-xs text-muted">{t(`shop.kindNotes.${col.kind}`)}</p>
                    </div>
                    <span className="shrink-0 rounded-full bg-violet-50 px-2.5 py-1 text-xs font-bold tabular-nums text-violet-700 dark:bg-violet-500/10 dark:text-violet-300">
                      {t("shop.collected", { count: formatNumber(got), total: formatNumber(items.length) })}
                    </span>
                  </div>
                  <div className="h-1.5 w-full overflow-hidden rounded-full bg-surface-muted" aria-hidden="true">
                    <div className="h-full rounded-full bg-violet-500 transition-all" style={{ width: `${(got / items.length) * 100}%` }} />
                  </div>
                  <SteppedGrid items={items} first={firstShown(col.kind)} render={card} testId={`shop-collection-${col.id}`} />
                </section>
              );
            })}
            {SECTIONS.map((kind) => {
              const items = forSale.filter((it) => it.kind === kind && !it.collection);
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
                    <SteppedGrid items={items} first={firstShown(kind)} render={card} />
                  )}
                </section>
              );
            })}
          </>
        )
      ) : (
        <div className="space-y-4">
          {held > 0 && streakOn() ? (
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
          {mine.length === 0 && held === 0 ? (
            <p className="rounded-2xl border border-line bg-surface p-6 text-center text-sm text-muted">{t("shop.nothingYet")}</p>
          ) : null}
          {(["frame", "banner", "avatar"] as const).map((slot) => {
            const items = mine.filter((it) => KINDS[it.kind].slot === slot);
            if (!items.length) return null;
            const worn = wornItem(learner, slot);
            return (
              <section key={slot} className="space-y-2">
                <h2 className="text-base font-bold text-ink">{t(`shop.kinds.${slot}`)}</h2>
                <SteppedGrid
                  items={items}
                  first={slot === "banner" ? 2 : 4}
                  render={(item) => {
                    const wearing = worn?.id === item.id;
                    return (
                      <li key={item.id} className={`flex flex-col gap-2 rounded-2xl border bg-surface p-2.5 ${wearing ? "border-violet-500" : "border-line"} ${slot === "banner" ? "col-span-full" : ""}`} data-testid={`mine-item-${item.id}`}>
                        <ShopItemPicture item={item} avatarSeed={avatarSeed} name={name(item)} />
                        {!item.collection || item.names ? <p className="truncate px-0.5 text-sm font-bold text-ink">{name(item)}</p> : null}
                        {wearing ? (
                          <UIButton size="sm" variant="secondary" fullWidth onClick={() => wearItem(learner, slot, null)}>
                            {slot === "avatar" ? t("shop.wearing") : t("shop.takeOff")}
                          </UIButton>
                        ) : (
                          <UIButton size="sm" fullWidth onClick={() => wear(item)}>
                            {t("shop.wear")}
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

      {onBack ? (
        <UIButton variant="ghost" size="sm" onClick={onBack}>
          {t("shop.back")}
        </UIButton>
      ) : null}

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
            <div className={buying.kind === "banner" ? "" : "mx-auto w-32"}>
              <ShopItemPicture item={buying} avatarSeed={avatarSeed} name={name(buying)} />
            </div>
            <p className="text-center text-base font-bold text-ink">
              {t("shop.confirm", { price: formatNumber(priceOf(buying)) })}
            </p>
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
            <div className={bought.kind === "banner" ? "" : "mx-auto w-32"}>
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
