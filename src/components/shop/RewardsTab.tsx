import { useState } from "react";
import { CalendarCheck, Check, Gift, ListChecks, Target, Timer, type LucideIcon } from "lucide-react";
import { formatNumber, useT } from "../../lib/i18n";
import { rewardName, type GoalId, type GoalStand, type RewardWin, type RewardsView } from "../../lib/rewards";
import { RewardIllustration } from "../rewards/RewardIllustration";
import { UIButton, UIRewardIcon } from "../ui";

type T = (key: string, vars?: Record<string, string | number>) => string;
const ICON: Record<GoalId, LucideIcon> = { plan: ListChecks, time: Timer, careful: Target, days: CalendarCheck };

/** The goal's sentence under `prefix.goal.<id>`, with the admin's numbers in it. */
export function goalText(t: T, prefix: string, g: { id: GoalId; percent?: number; maxMistakes?: number; minAnswers?: number; need?: number }): string {
  return t(`${prefix}.goal.${g.id}`, {
    percent: formatNumber(g.percent ?? 70),
    mistakes: formatNumber(g.maxMistakes ?? 5),
    answers: formatNumber(g.minAnswers ?? 20),
    days: formatNumber(g.need ?? 5),
  });
}

/** How far along, 0–100, and the line under the goal. */
function along(t: T, g: GoalStand): { fill: number; line: string } {
  const k = (key: string, vars?: Record<string, string | number>) => t(`rewards.progress.${key}`, vars);
  if (g.id === "plan") {
    const total = g.total ?? 0;
    if (!total) return { fill: 0, line: k("noPlan") };
    const share = ((g.done ?? 0) / total) * 100;
    return { fill: (share / (g.percent ?? 70)) * 100, line: k("plan", { done: formatNumber(g.done ?? 0), total: formatNumber(total) }) };
  }
  if (g.id === "time") {
    const cap = g.cap ?? 0;
    return { fill: cap ? ((g.minutes ?? 0) / cap) * 100 : 0, line: k("time", { minutes: formatNumber(Math.min(g.minutes ?? 0, cap)), cap: formatNumber(cap) }) };
  }
  if (g.id === "careful") {
    const min = g.minAnswers ?? 20;
    const line = k("careful", { mistakes: formatNumber(g.mistakes ?? 0), answers: formatNumber(Math.min(g.answers ?? 0, min)), min: formatNumber(min) });
    return { fill: ((g.answers ?? 0) / min) * 100, line: g.dayOver ? line : `${line} · ${k("carefulLater")}` };
  }
  const need = g.need ?? 5;
  const run = g.met ? need : (g.run ?? 0) % need;
  return { fill: (run / need) * 100, line: k("days", { run: formatNumber(run), need: formatNumber(need) }) };
}

/**
 * The child's goals for today, and what their parent gave them this week.
 * A goal met today shows done; Koda has told the parent.
 */
export function RewardsTab({ view }: { view: RewardsView | "offline" | null }) {
  const { t, language } = useT();
  const [closed, setClosed] = useState<Set<string>>(() => new Set());

  if (view === null) return <p className="p-6 text-center text-sm text-muted">{t("rewards.loading")}</p>;
  if (view === "offline") return <p className="rounded-2xl border border-line bg-surface p-6 text-center text-sm text-muted">{t("rewards.offline")}</p>;

  const wonToday = new Set(view.wins.filter((w) => w.day === view.day).map((w) => w.goal));
  const answered = view.wins.filter((w) => w.status !== "waiting" && !closed.has(w.id));
  const standFor = (w: RewardWin): GoalStand => view.goals.find((g) => g.id === w.goal) ?? { id: w.goal, met: true };

  return (
    <div className="space-y-4" data-testid="rewards-tab">
      {answered.length ? (
        <div className="space-y-2">
          <h3 className="px-1 text-sm font-bold uppercase tracking-wide text-muted">{t("rewards.gifts")}</h3>
          {answered.map((w) => {
            const gift = w.status === "given" ? w.reward : null;
            return (
              <div
                key={w.id}
                role="status"
                className={`flex items-center gap-3 rounded-2xl p-3 ${gift ? "bg-emerald-50 dark:bg-emerald-500/10" : "bg-surface-muted"}`}
                data-testid={`reward-answer-${w.id}`}
              >
                {gift ? (
                  <RewardIllustration rewardId={gift.id} className="size-11" />
                ) : (
                  <span className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-indigo-500 text-white">
                    <Gift className="size-5" aria-hidden="true" />
                  </span>
                )}
                <div className="min-w-0 flex-1">
                  <p className="font-bold text-ink">{gift ? t("rewards.gave", { reward: rewardName(gift.name, language) }) : t("rewards.notNow")}</p>
                  <p className="line-clamp-2 text-sm text-muted">{t("rewards.forGoal", { goal: goalText(t, "rewards", standFor(w)) })}</p>
                </div>
                <UIButton size="sm" variant="ghost" onClick={() => setClosed((s) => new Set(s).add(w.id))}>
                  {t("rewards.ok")}
                </UIButton>
              </div>
            );
          })}
        </div>
      ) : null}

      <div className="space-y-1 px-1">
        <h3 className="text-sm font-bold uppercase tracking-wide text-muted">{t("rewards.title")}</h3>
        <p className="text-sm text-muted">{t("rewards.intro")}</p>
      </div>

      {view.goals.length === 0 ? <p className="rounded-2xl border border-line bg-surface p-6 text-center text-sm text-muted">{t("rewards.noGoals")}</p> : null}

      <ul className="space-y-2.5">
        {view.goals.map((g) => {
          const done = g.met || wonToday.has(g.id);
          const { fill, line } = along(t, g);
          const Icon = ICON[g.id];
          return (
            <li key={g.id} className="space-y-3 rounded-2xl border border-line bg-surface p-3.5" data-testid={`goal-${g.id}`}>
              <div className="flex items-center gap-3">
                <span
                  className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-xl ${
                    done ? "bg-emerald-500 text-white" : "bg-violet-100 text-violet-600 dark:bg-violet-500/15 dark:text-violet-300"
                  }`}
                >
                  {done ? <Check className="h-6 w-6" aria-hidden="true" /> : <Icon className="h-6 w-6" aria-hidden="true" />}
                </span>
                <div className="min-w-0 flex-1">
                  <div className="flex items-start justify-between gap-2">
                    <p className="font-bold text-ink">{goalText(t, "rewards", g)}</p>
                    {g.coins ? (
                      <span className="flex shrink-0 items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-sm font-bold text-emerald-700 dark:bg-emerald-500/10 dark:text-emerald-300">
                        <UIRewardIcon kind="coins" size={14} />+{formatNumber(g.coins)}
                      </span>
                    ) : null}
                  </div>
                  <p className={`text-sm ${done ? "font-semibold text-emerald-700 dark:text-emerald-300" : "text-muted"}`}>{done ? t("rewards.met") : line}</p>
                </div>
              </div>
              <div className="h-2 rounded-full bg-surface-muted" aria-hidden="true">
                <div
                  className={`h-2 rounded-full ${done ? "bg-emerald-500" : "bg-violet-500"}`}
                  style={{ width: `${done ? 100 : Math.max(0, Math.min(100, Math.round(fill)))}%` }}
                />
              </div>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
