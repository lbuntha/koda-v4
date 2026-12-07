import React, { useCallback, useSyncExternalStore } from "react";
import { ShoppingBag, Star } from "lucide-react";
import { formatNumber, useT } from "../../lib/i18n";
import { UIButton, UIModal, UIRewardIcon } from "../ui";
import { CoinLedger, useCoinBalance, type CoinEntry } from "../../lib/coinLedger";
import { CoinsAPI } from "../../lib/coins";
import { localDayOf } from "../../lib/learning/learningLog";

export interface CoinsModalProps {
  isOpen: boolean;
  onClose: () => void;
  learner: string;
  /** Shown as "Open the shop" when the shop is open to this child. */
  onOpenShop?: () => void;
}

const WHY = ["round", "book", "group", "groupFinish", "welcome", "firstRound", "planDone", "newBadge", "streak3", "streak7", "streak30", "shop"] as const;

/** A child's coins: the balance, today's share of the daily cap, and what paid them. */
export const CoinsModal: React.FC<CoinsModalProps> = ({ isOpen, onClose, learner, onOpenShop }) => {
  const { t } = useT();
  const balance = useCoinBalance(learner);
  const subscribe = useCallback((fn: () => void) => CoinLedger.subscribe(fn), []);
  // A string snapshot, so the store stays stable between paints.
  const historyJson = useSyncExternalStore(subscribe, () => JSON.stringify(CoinLedger.history(learner)), () => "[]");
  const history = JSON.parse(historyJson) as CoinEntry[];
  if (!isOpen) return null;

  const cap = CoinsAPI.current().dailyCap;
  const today = CoinLedger.cappedOn(learner, localDayOf(new Date()));
  const whyLabel = (why: string) => ((WHY as readonly string[]).includes(why) ? t(`coins.why.${why}`) : why);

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
          {onOpenShop ? (
            <UIButton size="sm" icon={<ShoppingBag aria-hidden="true" />} onClick={onOpenShop} data-testid="open-shop">
              {t("shop.open")}
            </UIButton>
          ) : null}
        </div>
      }
    >
      <div className="space-y-4" data-testid="coins-modal">
        <div className="flex items-center gap-3 rounded-2xl border border-emerald-200 bg-emerald-50 p-4 dark:border-emerald-500/25 dark:bg-emerald-500/10">
          <UIRewardIcon kind="coins" size={40} className="shrink-0" />
          <div className="min-w-0">
            <div className="text-3xl font-black tabular-nums text-ink">{formatNumber(balance)}</div>
            <div className="text-sm text-muted">{t("coins.balanceNote")}</div>
          </div>
        </div>

        <div className="rounded-2xl border border-line bg-surface-muted p-4">
          <div className="flex items-center justify-between gap-3 text-sm font-bold text-ink">
            <span>{t("coins.today")}</span>
            <span className="tabular-nums">
              {formatNumber(today)} / {formatNumber(cap)}
            </span>
          </div>
          <div className="mt-2 h-2.5 w-full overflow-hidden rounded-full bg-surface">
            <div className="h-full rounded-full bg-emerald-600 transition-all" style={{ width: `${cap > 0 ? Math.min(100, (today / cap) * 100) : 0}%` }} />
          </div>
          <p className="mt-2 text-xs text-muted">{t("coins.todayNote")}</p>
        </div>

        <section>
          <h4 className="mb-2 text-sm font-bold text-ink">{t("coins.history")}</h4>
          {history.length === 0 ? (
            <p className="text-sm text-muted">{t("coins.empty")}</p>
          ) : (
            <ul className="divide-y divide-line rounded-2xl border border-line bg-surface">
              {history.map((e) => (
                <li key={`${e.at}-${e.why}`} className="flex items-center justify-between gap-3 px-4 py-2.5">
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5 text-sm font-bold text-ink">
                      <span className="truncate">{whyLabel(e.why)}</span>
                      {e.stars ? (
                        <span className="flex shrink-0 text-violet-500" aria-label={t("coins.stars", { count: e.stars })}>
                          {Array.from({ length: e.stars }, (_, i) => (
                            <Star key={i} className="h-3 w-3 fill-current" aria-hidden="true" />
                          ))}
                        </span>
                      ) : null}
                    </div>
                    <div className="text-xs text-muted">
                      {new Date(e.at).toLocaleString(undefined, { weekday: "short", hour: "numeric", minute: "2-digit" })}
                    </div>
                  </div>
                  <span className={`shrink-0 font-black tabular-nums ${e.coins >= 0 ? "text-emerald-700 dark:text-emerald-300" : "text-rose-600 dark:text-rose-300"}`}>
                    {e.coins >= 0 ? "+" : "−"}
                    {formatNumber(Math.abs(e.coins))}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </UIModal>
  );
};
