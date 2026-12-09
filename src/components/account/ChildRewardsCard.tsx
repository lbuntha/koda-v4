import { useCallback, useEffect, useState } from "react";
import { Gift, Plus, Trash2 } from "lucide-react";
import { formatNumber, useT } from "../../lib/i18n";
import {
  GOAL_IDS,
  MAX_OWN_REWARDS,
  Rewards,
  rewardName,
  type ChildReward,
  type GoalId,
  type GoalsRule,
  type RewardSettings,
  type RewardSettingsView,
  type RewardWin,
} from "../../lib/rewards";
import { themeSystem } from "../../lib/themeSystem";
import { RewardIllustration } from "../rewards/RewardIllustration";
import { goalText } from "../shop/RewardsTab";
import { UIButton, UIInput, UISectionHeader, UIToggle } from "../ui";

/** A goal's numbers from the admin's rule, in the shape `goalText` reads. */
const numbers = (rule: GoalsRule, id: GoalId) => ({
  id,
  percent: rule.plan.percent,
  maxMistakes: rule.careful.mistakes,
  minAnswers: rule.careful.answers,
  need: rule.days.days,
});

/**
 * A parent's rewards for one child: when the child reaches a goal, give a
 * reward or say not now; and choose which goals count and what can be given.
 */
export function ChildRewardsCard({ learnerId, learnerName }: { learnerId: string; learnerName: string }) {
  const { t, language } = useT();
  const k = (key: string, vars?: Record<string, string | number>) => t(`parentRewards.${key}`, vars);
  const [s, setS] = useState<RewardSettingsView | "offline" | null>(null);
  const [wins, setWins] = useState<RewardWin[]>([]);
  const [canGive, setCanGive] = useState<ChildReward[]>([]);
  const [enabled, setEnabled] = useState(true);
  const [failed, setFailed] = useState(false);
  const [adding, setAdding] = useState(false);
  const [ownName, setOwnName] = useState("");
  const [choosing, setChoosing] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);

  const reload = useCallback(async () => {
    // The view first: loading it checks the goals, so the week's count after it is current.
    const view = await Rewards.load(learnerId);
    const got = await Rewards.settings(learnerId);
    setS(got);
    if (view !== "offline") {
      setWins(view.wins.filter((w) => w.status === "waiting"));
      setCanGive(view.rewards);
      setEnabled(view.enabled);
    }
  }, [learnerId]);
  useEffect(() => {
    void reload();
  }, [reload]);

  if (s === null) return null;
  const card = themeSystem.card("default", `${themeSystem.spacing.card} space-y-4`);
  const header = <UISectionHeader title={k("title")} subtitle={k("subtitle", { name: learnerName })} icon={<Gift className="h-6 w-6 text-pink-500" aria-hidden="true" />} />;
  if (s === "offline")
    return (
      <section className={card} data-testid="child-rewards">
        {header}
        <p className="text-sm text-muted">{k("offline")}</p>
      </section>
    );

  const save = async (next: RewardSettings) => {
    setS({ ...s, ...next });
    setFailed(false);
    const why = await Rewards.saveSettings(learnerId, next);
    if (why) setFailed(true);
    else void reload();
  };
  const base: RewardSettings = { off: s.off, hidden: s.hidden, own: s.own, goalsOff: s.goalsOff };
  const answer = async (id: string, rewardId: string | null) => {
    setBusy(id);
    const why = await Rewards.answer(learnerId, id, rewardId);
    setBusy(null);
    setChoosing(null);
    if (why && why !== "answered") setFailed(true);
    void reload();
  };
  const addOwn = () => {
    const name = ownName.trim().slice(0, 40);
    if (!name) return;
    void save({ ...base, own: [...s.own, { id: `own-${Date.now().toString(36)}`, name }] });
    setAdding(false);
    setOwnName("");
  };
  const goals = GOAL_IDS.filter((id) => s.goals[id].on);
  const on = s.koda.filter((r) => !s.hidden.includes(r.id)).length;
  const dayLabel = (day: string) => new Date(`${day}T12:00:00`).toLocaleDateString(language === "km" ? "km-KH" : "en", { weekday: "short", day: "numeric", month: "short" });
  const heading = "text-sm font-bold uppercase tracking-wide text-muted";

  return (
    <section className={card} data-testid="child-rewards">
      {header}
      <p className="text-sm font-semibold text-muted">{k("week", { won: formatNumber(s.week.won), given: formatNumber(s.week.given) })}</p>
      {!enabled && !s.off ? <p className="rounded-xl bg-surface-muted p-3 text-sm text-muted">{k("planOff")}</p> : null}

      {wins.length ? (
        <div className="space-y-2">
          {wins.map((w) => (
            <div key={w.id} className="space-y-3 rounded-2xl border-2 border-emerald-200 p-3 dark:border-emerald-500/30" data-testid={`child-win-${w.id}`}>
              <div>
                <p className="text-xs font-bold uppercase tracking-wide text-emerald-700 dark:text-emerald-300">
                  {k("reached", { name: learnerName })} · {dayLabel(w.day)}
                </p>
                <p className="font-bold text-ink">{goalText(t, "parentRewards", numbers(s.goals, w.goal))}</p>
                {w.coins ? <p className="text-sm text-muted">{k("koda", { coins: formatNumber(w.coins) })}</p> : null}
              </div>
              {choosing === w.id ? (
                <div className="space-y-2">
                  <p className="text-sm font-semibold text-muted">{k("choose")}</p>
                  <div className="flex flex-wrap gap-2">
                    {canGive.map((r) => (
                      <UIButton key={r.id} size="sm" variant="secondary" disabled={busy !== null} onClick={() => void answer(w.id, r.id)}>
                        <RewardIllustration rewardId={r.id} className="size-8" />
                        {rewardName(r.name, language)}
                      </UIButton>
                    ))}
                  </div>
                  <UIButton size="sm" variant="ghost" onClick={() => setChoosing(null)}>
                    {k("cancel")}
                  </UIButton>
                </div>
              ) : (
                <div className="grid grid-cols-2 gap-2">
                  <UIButton variant="secondary" isLoading={busy === w.id} disabled={busy !== null} onClick={() => void answer(w.id, null)}>
                    {k("notNow")}
                  </UIButton>
                  <UIButton disabled={busy !== null || canGive.length === 0} onClick={() => setChoosing(w.id)}>
                    {k("give")}
                  </UIButton>
                </div>
              )}
            </div>
          ))}
        </div>
      ) : null}

      {!s.off ? (
        <>
          <div className="space-y-2">
            <h3 className={heading}>{k("goalsTitle")}</h3>
            <ul className="divide-y divide-line rounded-2xl border border-line">
              {goals.map((id) => {
                const text = goalText(t, "parentRewards", numbers(s.goals, id));
                const off = s.goalsOff.includes(id);
                return (
                  <li key={id} className="flex items-center gap-3 px-3 py-2" data-testid={`parent-goal-${id}`}>
                    <p className={`min-w-0 flex-1 break-words font-semibold ${off ? "text-muted" : "text-ink"}`}>{text}</p>
                    <UIToggle label={text} checked={!off} onChange={() => void save({ ...base, goalsOff: off ? s.goalsOff.filter((g) => g !== id) : [...s.goalsOff, id] })} />
                  </li>
                );
              })}
            </ul>
          </div>

          <div className="space-y-2">
            <div className="flex items-baseline justify-between gap-2">
              <h3 className={heading}>{k("rewardsTitle")}</h3>
              <span className="text-xs text-muted">{k("nOn", { n: on + s.own.length, total: s.koda.length + s.own.length })}</span>
            </div>
            <ul className="divide-y divide-line rounded-2xl border border-line">
              {s.koda.map((r) => {
                const name = rewardName(r.name, language);
                const hidden = s.hidden.includes(r.id);
                return (
                  <li key={r.id} className="flex items-center gap-3 px-3 py-2">
                    <RewardIllustration rewardId={r.id} className="size-10" />
                    <p className={`min-w-0 flex-1 break-words font-semibold ${hidden ? "text-muted" : "text-ink"}`}>{name}</p>
                    <UIToggle
                      label={name}
                      checked={!hidden}
                      onChange={() => void save({ ...base, hidden: hidden ? s.hidden.filter((x) => x !== r.id) : [...s.hidden, r.id] })}
                    />
                  </li>
                );
              })}
              {s.own.map((r) => (
                <li key={r.id} className="flex items-center gap-3 px-3 py-2">
                  <RewardIllustration rewardId={r.id} className="size-10" />
                  <p className="min-w-0 flex-1 break-words font-semibold text-ink">{r.name}</p>
                  <UIButton
                    size="sm"
                    variant="ghost"
                    aria-label={k("remove", { name: r.name })}
                    icon={<Trash2 aria-hidden="true" />}
                    onClick={() => void save({ ...base, own: s.own.filter((x) => x.id !== r.id) })}
                  />
                </li>
              ))}
            </ul>
            <p className="text-xs text-muted">{k("note")}</p>
            {adding ? (
              <div className="grid grid-cols-[1fr_auto] items-end gap-2">
                <UIInput aria-label={k("ownName")} placeholder={k("ownName")} maxLength={40} value={ownName} onChange={(e) => setOwnName(e.currentTarget.value)} />
                <UIButton onClick={addOwn}>{k("add")}</UIButton>
              </div>
            ) : s.own.length < MAX_OWN_REWARDS ? (
              <UIButton variant="secondary" fullWidth icon={<Plus aria-hidden="true" />} onClick={() => setAdding(true)}>
                {k("addOwn")}
              </UIButton>
            ) : null}
          </div>
        </>
      ) : null}

      <div className="flex items-center gap-3 rounded-2xl bg-surface-muted p-3">
        <div className="min-w-0 flex-1">
          <p className="font-semibold text-ink">{k("childSwitch", { name: learnerName })}</p>
          <p className="text-xs text-muted">{k("childSwitchHelp", { name: learnerName })}</p>
        </div>
        <UIToggle label={k("childSwitch", { name: learnerName })} checked={!s.off} onChange={() => void save({ ...base, off: !s.off })} />
      </div>
      {failed ? (
        <p role="alert" className="text-sm font-semibold text-rose-600 dark:text-rose-300">
          {k("failed")}
        </p>
      ) : null}
    </section>
  );
}
