import React, { useCallback, useState, useSyncExternalStore } from "react";
import { BookOpen, Gift, ShoppingBag, Star, Users } from "lucide-react";
import { formatDate, formatNumber, useT } from "../../lib/i18n";
import { UIButton, UILessonIcon, UIModal, UIRewardIcon, UITabs } from "../ui";
import { GlassButton } from "../../skills/kit/world3d/ui/GlassButton";
import { GLASS_NOTE, glassTile } from "../../skills/kit/world3d/ui/glass";
import { CoinLedger, useCoinBalance, type CoinEntry } from "../../lib/coinLedger";
import { CoinsAPI } from "../../lib/coins";
import { coinDays, firstRows, lessonRef, relativeDay, rowCount, type CoinFilter } from "../../lib/coinHistory";
import { localDayOf } from "../../lib/learning/learningLog";
import { ShopAPI } from "../../lib/shop";
import { lessonNameOf } from "../journal/LearningJournal";
import { useItemName } from "../shop/itemName";
import { useShareOffers } from "../../lib/shopShares";
import { useShopNews } from "../../lib/shopNews";
import { useSession } from "../../lib/sync";

export interface CoinsModalProps {
  isOpen: boolean;
  onClose: () => void;
  learner: string;
  /** Shown as "Open the shop" when the shop is open to this child. */
  onOpenShop?: () => void;
}

const WHY = ["round", "book", "group", "groupFinish", "welcome", "firstRound", "planDone", "newBadge", "streak3", "streak7", "streak30", "shop", "gift", "collectionGift", "rewardAsk", "rewardBack", "goal"] as const;

/** Rows shown at first, and how many more each "See more" adds. */
const FIRST_ROWS = 8;
const MORE_ROWS = 12;

const LESSON_KINDS = new Set(["round", "group", "groupFinish"]);

const tile = "flex h-10 w-10 shrink-0 items-center justify-center rounded-xl";

/** One history row: what it was, in words a child knows, and what it paid. */
const CoinRow: React.FC<{ entry: CoinEntry; whyLabel: (why: string) => string; glass?: boolean }> = ({ entry: e, whyLabel, glass = false }) => {
  const { t } = useT();
  const itemName = useItemName();
  let title = whyLabel(e.why);
  let detail: string | null = null;
  let icon: React.ReactNode = (
    <span className={`${tile} bg-emerald-100 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300`}>
      <Gift className="h-5 w-5" aria-hidden="true" />
    </span>
  );
  const lesson = LESSON_KINDS.has(e.why) ? lessonRef(e.ref) : null;
  if (lesson) {
    const name = lessonNameOf(lesson);
    title = name.lesson ?? name.skill;
    detail = e.why === "round" ? (name.lesson ? name.skill : null) : whyLabel(e.why);
    icon =
      e.why === "round" ? (
        <span className={tile}>
          <UILessonIcon name={name.iconName} tone={name.iconTone} />
        </span>
      ) : (
        <span className={`${tile} bg-indigo-100 text-indigo-700 dark:bg-indigo-500/15 dark:text-indigo-300`}>
          <Users className="h-5 w-5" aria-hidden="true" />
        </span>
      );
  } else if (e.why === "book") {
    icon = (
      <span className={`${tile} bg-sky-100 text-sky-700 dark:bg-sky-500/15 dark:text-sky-300`}>
        <BookOpen className="h-5 w-5" aria-hidden="true" />
      </span>
    );
  } else if (e.why === "shop" || e.why === "gift") {
    const item = e.ref ? ShopAPI.item(e.ref) : undefined;
    if (e.why === "gift") {
      title = whyLabel("gift");
      detail = item ? itemName(item) : null;
    } else title = item ? t("coins.bought", { name: itemName(item) }) : whyLabel("shop");
    icon = (
      <span className={`${tile} bg-violet-100 text-violet-700 dark:bg-violet-500/15 dark:text-violet-300`}>
        <ShoppingBag className="h-5 w-5" aria-hidden="true" />
      </span>
    );
  }
  const time = formatDate(e.at, { hour: "numeric", minute: "2-digit" });
  return (
    <li className="flex items-center gap-3 px-3 py-2.5" data-testid="coin-row">
      {icon}
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-1.5">
          <span className={`truncate text-sm font-bold ${glass ? "text-slate-900" : "text-ink"}`}>{title}</span>
          {e.stars ? (
            <span className="flex shrink-0 text-violet-500" aria-label={t("coins.stars", { count: e.stars })}>
              {Array.from({ length: e.stars }, (_, i) => (
                <Star key={i} className="h-3 w-3 fill-current" aria-hidden="true" />
              ))}
            </span>
          ) : null}
        </div>
        <div className={`truncate text-xs ${glass ? "text-slate-600" : "text-muted"}`}>{detail ? `${detail} · ${time}` : time}</div>
      </div>
      <span className={`shrink-0 text-base font-black tabular-nums ${e.coins >= 0 ? "text-emerald-700 dark:text-emerald-300" : "text-rose-600 dark:text-rose-300"}`}>
        {e.coins >= 0 ? "+" : "−"}
        {formatNumber(Math.abs(e.coins))}
      </span>
    </li>
  );
};

/** The look of each part: the app's cards, or glass over Koda's room. */
const LOOK = {
  plain: {
    balance: "flex items-center gap-3 rounded-2xl border border-emerald-200 bg-emerald-50 p-4 dark:border-emerald-500/25 dark:bg-emerald-500/10",
    canBuy: "flex w-full items-center gap-3 rounded-2xl border-2 border-pink-200 bg-pink-50 p-3 text-left font-bold text-ink transition hover:bg-pink-100 active:scale-[0.99] dark:border-pink-500/25 dark:bg-pink-500/10",
    box: "rounded-2xl border border-line bg-surface-muted p-4",
    track: "bg-surface",
    list: "divide-y divide-line overflow-hidden rounded-2xl border border-line bg-surface",
    empty: "rounded-2xl border border-line bg-surface p-5 text-center text-sm text-muted",
    ink: "text-ink",
    muted: "text-muted",
  },
  glass: {
    balance: "flex items-center gap-3 rounded-[1.25rem] bg-white/60 p-3.5",
    canBuy: `${glassTile(true)} flex w-full items-center gap-3 p-3 text-left font-bold text-slate-900`,
    box: "rounded-[1.25rem] bg-white/45 p-3.5",
    track: "bg-white/70",
    list: "divide-y divide-white/70 overflow-hidden rounded-[1.25rem] bg-white/55",
    empty: `${GLASS_NOTE} text-center`,
    ink: "text-slate-900",
    muted: "text-slate-600",
  },
} as const;

/**
 * A child's coins: the balance, today's share of the daily cap, and what paid
 * them. Shared: the coins pop-up draws it plain, Koda's room draws it as glass
 * (with its own Open the Shop button below). `onOpenShop` given = the Shop is
 * open to this child.
 */
export const CoinsView: React.FC<{ learner: string; onOpenShop?: () => void; look?: "plain" | "glass" }> = ({ learner, onOpenShop, look = "plain" }) => {
  const { t } = useT();
  const s = LOOK[look];
  const glass = look === "glass";
  const balance = useCoinBalance(learner);
  const subscribe = useCallback((fn: () => void) => CoinLedger.subscribe(fn), []);
  // A string snapshot, so the store stays stable between paints.
  const historyJson = useSyncExternalStore(subscribe, () => JSON.stringify(CoinLedger.history(learner)), () => "[]");
  const history = JSON.parse(historyJson) as CoinEntry[];
  const [filter, setFilter] = useState<CoinFilter>("all");
  const [shown, setShown] = useState(FIRST_ROWS);
  const session = useSession();
  const canBuy = useShopNews(onOpenShop ? learner : null, session?.learnerBirthYear ? new Date().getFullYear() - session.learnerBirthYear : undefined).count;

  const days = coinDays(history, filter);
  const total = rowCount(days);
  const visible = firstRows(days, shown);
  const dayName = (day: string) => {
    const rel = relativeDay(day);
    return rel ? t(`coins.day.${rel}`) : formatDate(`${day}T12:00:00`, { weekday: "long", day: "numeric", month: "short" });
  };
  const cap = CoinsAPI.current().dailyCap;
  const today = CoinLedger.cappedOn(learner, localDayOf(new Date()));
  const whyLabel = (why: string) => ((WHY as readonly string[]).includes(why) ? t(`coins.why.${why}`) : why);
  const pick = (f: CoinFilter) => {
    setFilter(f);
    setShown(FIRST_ROWS);
  };
  const filters: { id: CoinFilter; label: string }[] = [
    { id: "all", label: t("coins.filter.all") },
    { id: "earned", label: t("coins.filter.earned") },
    { id: "spent", label: t("coins.filter.spent") },
  ];

  return (
    <div className={glass ? "space-y-3" : "space-y-4"} data-testid="coins-modal">
      <div className={s.balance}>
        <UIRewardIcon kind="coins" size={40} className="shrink-0" />
        <div className="min-w-0">
          <div className={`text-3xl font-black tabular-nums ${s.ink}`}>{formatNumber(balance)}</div>
          <div className={`text-sm ${s.muted}`}>{t("coins.balanceNote")}</div>
        </div>
      </div>
      {canBuy > 0 && onOpenShop ? (
        <button type="button" onClick={onOpenShop} className={s.canBuy} data-testid="coins-can-buy">
          <ShoppingBag className="h-6 w-6 shrink-0 text-pink-600 dark:text-pink-300" aria-hidden="true" />
          <span className="min-w-0 flex-1">{t("coins.canBuy", { count: canBuy })}</span>
        </button>
      ) : null}

      <div className={s.box}>
        <div className={`flex items-center justify-between gap-3 text-sm font-bold ${s.ink}`}>
          <span>{t("coins.today")}</span>
          <span className="tabular-nums">
            {formatNumber(today)} / {formatNumber(cap)}
          </span>
        </div>
        <div className={`mt-2 h-2.5 w-full overflow-hidden rounded-full ${s.track}`}>
          <div className="h-full rounded-full bg-emerald-600 transition-all" style={{ width: `${cap > 0 ? Math.min(100, (today / cap) * 100) : 0}%` }} />
        </div>
        <p className={`mt-2 text-xs ${s.muted}`}>{t("coins.todayNote")}</p>
      </div>

      <section className="space-y-3" data-testid="coin-history">
        <h4 className={`text-sm font-bold ${glass ? "px-1 text-slate-900" : "text-ink"}`}>{t("coins.history")}</h4>
        {history.length > 0 ? (
          glass ? (
            <div role="tablist" aria-label={t("coins.history")} className="flex gap-1.5">
              {filters.map((f) => (
                <button key={f.id} type="button" role="tab" aria-selected={filter === f.id} onClick={() => pick(f.id)}
                  className={`${glassTile(filter === f.id)} flex-1 px-3 py-2 text-sm font-bold text-slate-900`}>
                  {f.label}
                </button>
              ))}
            </div>
          ) : (
            <UITabs items={filters} value={filter} onChange={pick} label={t("coins.history")} />
          )
        ) : null}
        {history.length === 0 ? (
          <p className={s.empty}>{t("coins.empty")}</p>
        ) : total === 0 ? (
          <p className={s.empty}>{t(filter === "spent" ? "coins.noneSpent" : "coins.noneEarned")}</p>
        ) : (
          visible.map((d) => (
            <div key={d.day} className="space-y-1.5" data-testid={`coin-day-${d.day}`}>
              <div className="flex items-baseline justify-between gap-3 px-1">
                <span className={`text-xs font-black uppercase tracking-wide ${s.muted}`}>{dayName(d.day)}</span>
                <span className={`text-xs font-black tabular-nums ${d.net >= 0 ? "text-emerald-700 dark:text-emerald-300" : "text-rose-600 dark:text-rose-300"}`}>
                  {d.net >= 0 ? "+" : "−"}
                  {formatNumber(Math.abs(d.net))}
                </span>
              </div>
              <ul className={s.list}>
                {d.entries.map((e) => (
                  <CoinRow key={`${e.at}-${e.why}-${e.ref ?? ""}`} entry={e} whyLabel={whyLabel} glass={glass} />
                ))}
              </ul>
            </div>
          ))
        )}
        {total > shown ? (
          glass ? (
            <GlassButton wide onClick={() => setShown((n) => n + MORE_ROWS)} data-testid="coin-history-more">
              {t("coins.seeMore", { count: formatNumber(total - shown) })}
            </GlassButton>
          ) : (
            <UIButton variant="secondary" size="sm" fullWidth onClick={() => setShown((n) => n + MORE_ROWS)} data-testid="coin-history-more">
              {t("coins.seeMore", { count: formatNumber(total - shown) })}
            </UIButton>
          )
        ) : null}
      </section>
    </div>
  );
};

/** "Open the Shop", with a pink dot when a buddy has offered to share something. */
export const OpenShopButton: React.FC<{ learner: string; onOpenShop: () => void; look?: "plain" | "glass" }> = ({ learner, onOpenShop, look = "plain" }) => {
  const { t } = useT();
  const offers = useShareOffers(learner);
  return (
    <span className={`relative ${look === "glass" ? "flex" : "inline-flex"}`}>
      {look === "glass" ? (
        <GlassButton primary wide big icon={<ShoppingBag aria-hidden="true" />} onClick={onOpenShop} data-testid="open-shop">
          {t("shop.open")}
        </GlassButton>
      ) : (
        <UIButton size="sm" icon={<ShoppingBag aria-hidden="true" />} onClick={onOpenShop} data-testid="open-shop">
          {t("shop.open")}
        </UIButton>
      )}
      {offers.size ? (
        <span className="pointer-events-none absolute -right-1 -top-1 h-3.5 w-3.5 rounded-full border-2 border-surface bg-pink-500" role="img" aria-label={t("shop.share.offers")} data-testid="open-shop-dot" />
      ) : null}
    </span>
  );
};

/** The coins pop-up (the app's top bar). Not mounted while closed: every coin earned would scan storage. */
export const CoinsModal: React.FC<CoinsModalProps> = ({ isOpen, onClose, learner, onOpenShop }) => {
  const { t } = useT();
  if (!isOpen) return null;
  return (
    <UIModal
      isOpen={isOpen}
      onClose={onClose}
      title={t("coins.title")}
      maxWidth="max-w-md"
      tone="plain"
      footer={
        <div className="flex w-full items-center justify-end gap-2">
          <UIButton variant="secondary" size="sm" onClick={onClose}>
            {t("common.close")}
          </UIButton>
          {onOpenShop ? <OpenShopButton learner={learner} onOpenShop={onOpenShop} /> : null}
        </div>
      }
    >
      <CoinsView learner={learner} onOpenShop={onOpenShop} />
    </UIModal>
  );
};
