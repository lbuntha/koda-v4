import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { formatNumber, useT } from "../../lib/i18n";
import { Rewards, rewardName, type ChildReward, type GoalStand, type RewardWin } from "../../lib/rewards";
import { request } from "../../lib/sync/api";
import { SyncEngine } from "../../lib/sync/engine";
import { withFreshToken } from "../../lib/sync/session";
import { goalText } from "../shop/RewardsTab";
import { UIBurst, UIButton, UIRewardIcon } from "../ui";
import { RewardIllustration } from "./RewardIllustration";

/** How often an open app looks again for news (a goal reached on another device, a parent's answer). */
export const LOOK_EVERY_MS = 5 * 60_000;
/** After this device sends its work, the server judges the goals in the background: look again after this long. */
export const SYNC_SETTLE_MS = 3_000;
const SEEN_KEY = (who: string) => `koda_reward_moments_${who}`;

const readSeen = (who: string): Set<string> => {
  try {
    const raw = JSON.parse(localStorage.getItem(SEEN_KEY(who)) ?? "[]");
    return new Set(Array.isArray(raw) ? raw.filter((x): x is string => typeof x === "string") : []);
  } catch {
    return new Set();
  }
};
const markSeen = (who: string, key: string) => {
  try {
    localStorage.setItem(SEEN_KEY(who), JSON.stringify([...readSeen(who), key].slice(-200)));
  } catch {
    /* a full store shows the moment again; nothing worse */
  }
};

/** A win is news to a child twice: when reached, and when the parent gave something. */
export const childMomentKey = (w: RewardWin): string | null => (w.status === "waiting" ? `${w.id}:won` : w.status === "given" ? `${w.id}:given` : null);

type Moment =
  | { kind: "won"; key: string; win: RewardWin; stand: GoalStand }
  | { kind: "given"; key: string; win: RewardWin; stand: GoalStand }
  | { kind: "ask"; key: string; win: RewardWin; learner: string; name: string; rewards: ChildReward[]; numbers: GoalStand };

/** Re-run `look` when the app comes back to the front and every few minutes. */
function useLooking(look: () => void) {
  useEffect(() => {
    look();
    const again = () => document.visibilityState === "visible" && look();
    document.addEventListener("visibilitychange", again);
    const timer = window.setInterval(again, LOOK_EVERY_MS);
    const off = Rewards.subscribe(look);
    // A round or a plan tick just reached the server: a goal may be met now.
    let sentAt = SyncEngine.status().lastSentAt;
    let settle: number | undefined;
    const offSync = SyncEngine.subscribe(() => {
      const at = SyncEngine.status().lastSentAt;
      if (at === sentAt) return;
      sentAt = at;
      window.clearTimeout(settle);
      settle = window.setTimeout(look, SYNC_SETTLE_MS);
    });
    return () => {
      document.removeEventListener("visibilitychange", again);
      window.clearInterval(timer);
      window.clearTimeout(settle);
      off();
      offSync();
    };
  }, [look]);
}

/**
 * The reward moments, one at a time, over whatever screen is open.
 *
 * A child: "Goal reached! +20 coins" when Koda judged a goal met, and "Your
 * parent gave you …" when the parent answered. A parent: "Mia reached a goal",
 * with the rewards to give right there. Each is shown once per device.
 */
export function RewardMoments({ learnerId, parent = false, hold = false }: { learnerId?: string | null; parent?: boolean; hold?: boolean }) {
  const { t, language } = useT();
  const [queue, setQueue] = useState<Moment[]>([]);
  const [busy, setBusy] = useState(false);
  const [sentReward, setSentReward] = useState<ChildReward | null>(null);
  const who = learnerId ? `child_${learnerId}` : "parent";
  const kids = useRef<{ id: string; name: string }[] | null>(null);

  const look = useCallback(() => {
    void (async () => {
      const seen = readSeen(who);
      const found: Moment[] = [];
      if (learnerId) {
        const view = await Rewards.load(learnerId);
        if (view === "offline" || !view.enabled) return;
        for (const w of [...view.wins].reverse()) {
          const key = childMomentKey(w);
          if (!key || seen.has(key)) continue;
          const stand = view.goals.find((g) => g.id === w.goal) ?? { id: w.goal, met: true };
          found.push({ kind: w.status === "waiting" ? "won" : "given", key, win: w, stand });
        }
      } else if (parent) {
        if (kids.current === null) {
          try {
            const got = await withFreshToken((token) => request<{ learners: { id: string; displayName?: string }[] }>("/learners", { token, timeoutMs: 12_000 }));
            kids.current = got.learners.map((l) => ({ id: l.id, name: l.displayName ?? "" }));
          } catch {
            return;
          }
        }
        for (const kid of kids.current) {
          const view = await Rewards.load(kid.id);
          if (view === "offline" || !view.enabled) continue;
          for (const w of view.wins) {
            const key = `${w.id}:ask`;
            if (w.status !== "waiting" || seen.has(key)) continue;
            const numbers = view.goals.find((g) => g.id === w.goal) ?? { id: w.goal, met: true };
            found.push({ kind: "ask", key, win: w, learner: kid.id, name: kid.name, rewards: view.rewards, numbers });
          }
        }
      }
      setQueue((q) => [...q, ...found.filter((m) => !q.some((x) => x.key === m.key))]);
    })();
  }, [learnerId, parent, who]);
  useLooking(look);

  const now = queue[0];
  const close = useCallback(() => {
    if (!now) return;
    markSeen(who, now.key);
    setSentReward(null);
    setQueue((q) => q.slice(1));
  }, [now, who]);

  useEffect(() => {
    if (!now || hold || busy) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && close();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [now, close, hold, busy]);

  // Never over a lesson: the moment waits for the round to end.
  if (!now || hold || typeof document === "undefined") return null;

  const answer = async (reward: ChildReward | null) => {
    if (now.kind !== "ask") return;
    setBusy(true);
    const why = await Rewards.answer(now.learner, now.win.id, reward?.id ?? null);
    setBusy(false);
    if (reward && !why) setSentReward(reward);
    else close();
  };

  const tag = "font-mono text-[11px] font-black uppercase tracking-widest";
  let body;
  if (now.kind === "won") {
    body = (
      <>
        <UIBurst className="left-1/2 top-16" />
        <div className="ui-pop-in mx-auto grid h-24 w-24 place-items-center rounded-full border-2 border-emerald-200 bg-emerald-50 dark:border-emerald-500/40 dark:bg-emerald-950/60">
          <UIRewardIcon kind="coins" size={52} />
        </div>
        <p className={`mt-4 ${tag} text-emerald-600 dark:text-emerald-400`}>{t("rewardMoments.goalTag")}</p>
        <h2 id="reward-moment-title" className="mt-1 text-xl font-black text-ink">
          {goalText(t, "rewards", now.stand)}
        </h2>
        {now.win.coins ? <p className="mt-2 text-2xl font-black text-emerald-600 dark:text-emerald-300">{t("rewardMoments.coinsEarned", { coins: formatNumber(now.win.coins) })}</p> : null}
        <p className="mt-2 text-sm text-muted">{t("rewardMoments.toldParent")}</p>
        <UIButton className="mt-5" fullWidth onClick={close}>
          {t("rewardMoments.great")}
        </UIButton>
      </>
    );
  } else if (now.kind === "given") {
    body = (
      <>
        <UIBurst className="left-1/2 top-16" />
        <RewardIllustration rewardId={now.win.reward?.id} className="ui-pop-in mx-auto size-28" />
        <p className={`mt-4 ${tag} text-pink-600 dark:text-pink-400`}>{t("rewardMoments.giftTag")}</p>
        <h2 id="reward-moment-title" className="mt-1 text-2xl font-black text-ink">
          {t("rewardMoments.gift", { reward: now.win.reward ? rewardName(now.win.reward.name, language) : "" })}
        </h2>
        <p className="mt-2 text-sm text-muted">{t("rewardMoments.forGoal", { goal: goalText(t, "rewards", now.stand) })}</p>
        <UIButton className="mt-5" fullWidth onClick={close}>
          {t("rewardMoments.thanks")}
        </UIButton>
      </>
    );
  } else {
    body = (
      <>
        <RewardIllustration rewardId={sentReward?.id} className={`mx-auto ${sentReward ? "ui-pop-in size-28" : "size-16"}`} />
        <p className={`mt-4 ${tag} text-emerald-600 dark:text-emerald-400`}>{t("rewardMoments.parentTag", { name: now.name })}</p>
        <h2 id="reward-moment-title" className="mt-1 text-xl font-black text-ink">
          {goalText(t, "parentRewards", now.numbers)}
        </h2>
        {sentReward ? (
          <>
            <p className="mt-3 break-words text-lg font-bold text-ink">{rewardName(sentReward.name, language)}</p>
            <p role="status" className="mt-1 text-sm font-semibold text-emerald-700 dark:text-emerald-300">
              {t("rewardMoments.sent", { name: now.name })}
            </p>
            <UIButton className="mt-5" fullWidth onClick={close}>
              {t("rewards.ok")}
            </UIButton>
          </>
        ) : (
          <>
            <p className="mt-2 text-sm text-muted">{t("rewardMoments.parentCoins", { name: now.name, coins: formatNumber(now.win.coins) })}</p>
            {now.rewards.length > 0 && (
              <>
                <p className="mt-4 text-sm font-semibold text-muted">{t("rewardMoments.choose")}</p>
                <div className="mt-2 grid grid-cols-2 gap-2">
                  {now.rewards.map((r) => (
                    <UIButton key={r.id} size="sm" variant="secondary" className="min-w-0 flex-col py-2" disabled={busy} onClick={() => void answer(r)}>
                      <RewardIllustration rewardId={r.id} className="size-11" />
                      <span className="max-w-full wrap-anywhere text-center leading-snug">{rewardName(r.name, language)}</span>
                    </UIButton>
                  ))}
                </div>
              </>
            )}
            <div className="mt-5 grid grid-cols-2 gap-2">
              <UIButton variant="ghost" disabled={busy} onClick={() => void answer(null)}>
                {t("rewardMoments.notNow")}
              </UIButton>
              <UIButton variant="secondary" disabled={busy} onClick={close}>
                {t("rewardMoments.later")}
              </UIButton>
            </div>
          </>
        )}
      </>
    );
  }

  return createPortal(
    <div className="fixed inset-0 z-[70] grid place-items-center bg-slate-900/50 p-4 backdrop-blur-sm dark:bg-slate-950/80">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="reward-moment-title"
        data-testid={`reward-moment-${now.kind}`}
        className="koda-celebrate relative max-h-[calc(100dvh-2rem)] w-full max-w-sm overflow-y-auto overscroll-contain rounded-[32px] border-2 border-violet-200 bg-surface p-5 text-center shadow-2xl sm:p-6 dark:border-violet-500/30"
      >
        {body}
      </div>
    </div>,
    document.body,
  );
}
