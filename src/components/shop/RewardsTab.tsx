import { useState } from "react";
import { Check, Gift, RotateCcw } from "lucide-react";
import { formatNumber, useT } from "../../lib/i18n";
import { Rewards, rewardName, type RewardRefusal, type RewardsView } from "../../lib/rewards";
import { UIButton, UIRewardIcon } from "../ui";

/**
 * The child's rewards from home: save coins, tap Ask, the coins wait with the
 * parent. Answers from the last week show on top, once each until it is closed.
 */
export function RewardsTab({ learner, balance, view }: { learner: string; balance: number; view: RewardsView | "offline" | null }) {
  const { t, language } = useT();
  const [busy, setBusy] = useState<string | null>(null);
  const [refused, setRefused] = useState<RewardRefusal | null>(null);
  const [closed, setClosed] = useState<Set<string>>(() => new Set());

  if (view === null) return <p className="p-6 text-center text-sm text-muted">{t("rewards.loading")}</p>;
  if (view === "offline") return <p className="rounded-2xl border border-line bg-surface p-6 text-center text-sm text-muted">{t("rewards.offline")}</p>;

  const waiting = new Map(view.asks.filter((a) => a.status === "waiting").map((a) => [a.rewardId, a]));
  const answered = view.asks.filter((a) => a.status !== "waiting" && !closed.has(a.id));
  const act = async (key: string, run: () => Promise<RewardRefusal | null>) => {
    setBusy(key);
    setRefused(null);
    setRefused(await run());
    setBusy(null);
  };

  return (
    <div className="space-y-3" data-testid="rewards-tab">
      {answered.map((a) => {
        const yes = a.status === "given";
        return (
          <div
            key={a.id}
            role="status"
            className={`flex items-center gap-3 rounded-2xl p-3 ${yes ? "bg-emerald-50 dark:bg-emerald-500/10" : "bg-surface-muted"}`}
            data-testid={`reward-answer-${a.id}`}
          >
            <span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-white ${yes ? "bg-emerald-500" : "bg-indigo-500"}`}>
              {yes ? <Check className="h-5 w-5" aria-hidden="true" /> : <RotateCcw className="h-5 w-5" aria-hidden="true" />}
            </span>
            <div className="min-w-0 flex-1">
              <p className="font-bold text-ink">{yes ? t("rewards.saidYes") : t("rewards.coinsBack")}</p>
              <p className="truncate text-sm text-muted">{t("rewards.answerLine", { name: rewardName(a.name, language), coins: formatNumber(a.price) })}</p>
            </div>
            <UIButton size="sm" variant="ghost" onClick={() => setClosed((s) => new Set(s).add(a.id))}>
              {t("rewards.ok")}
            </UIButton>
          </div>
        );
      })}

      {view.rewards.length === 0 ? <p className="rounded-2xl border border-line bg-surface p-6 text-center text-sm text-muted">{t("rewards.none")}</p> : null}

      <ul className="space-y-2.5">
        {view.rewards.map((r) => {
          const ask = waiting.get(r.id);
          const left = Math.max(0, r.price - balance);
          const filled = ask ? 100 : Math.min(100, Math.round((balance / r.price) * 100));
          return (
            <li key={r.id} className="space-y-3 rounded-2xl border border-line bg-surface p-3.5" data-testid={`reward-${r.id}`}>
              <div className="flex items-center gap-3">
                <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-pink-100 text-pink-600 dark:bg-pink-500/15 dark:text-pink-300">
                  <Gift className="h-6 w-6" aria-hidden="true" />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="truncate font-bold text-ink">{rewardName(r.name, language)}</p>
                  <p className="flex items-center gap-1 text-sm text-muted">
                    <UIRewardIcon kind="coins" size={14} />
                    {ask ? t("rewards.waitingLine", { coins: formatNumber(ask.price) }) : formatNumber(r.price)}
                  </p>
                </div>
                {ask ? (
                  <UIButton size="sm" variant="secondary" disabled={busy !== null} onClick={() => void act(ask.id, () => Rewards.cancel(learner, ask.id))}>
                    {t("rewards.cancel")}
                  </UIButton>
                ) : left === 0 ? (
                  <UIButton size="sm" isLoading={busy === r.id} disabled={busy !== null} onClick={() => void act(r.id, () => Rewards.ask(learner, r.id))}>
                    {t("rewards.ask")}
                  </UIButton>
                ) : (
                  <span className="text-right text-sm font-bold text-muted">{t("rewards.toGo", { coins: formatNumber(left) })}</span>
                )}
              </div>
              <div className="h-2 rounded-full bg-surface-muted" aria-hidden="true">
                <div className={`h-2 rounded-full ${ask ? "bg-violet-500" : "bg-indigo-500"}`} style={{ width: `${filled}%` }} />
              </div>
            </li>
          );
        })}
      </ul>
      {refused ? (
        <p role="alert" className="text-center text-sm font-semibold text-rose-600 dark:text-rose-300">
          {t(`rewards.refused.${refused}`)}
        </p>
      ) : null}
      {view.rewards.length ? <p className="px-1 text-sm text-muted">{t("rewards.how")}</p> : null}
    </div>
  );
}
