import { Plus, Trash2 } from "lucide-react";
import { useT } from "../../../lib/i18n";
import { ShopAPI, useShop } from "../../../lib/shop";
import { GOAL_IDS, MAX_KODA_REWARDS, type GoalsRule, type KodaReward } from "../../../lib/rewards";
import { themeSystem } from "../../../lib/themeSystem";
import { RewardIllustration } from "../../rewards/RewardIllustration";
import { UIButton, UIToggleRow } from "../../ui";
import { NumberField, TextField } from "./fields";

/**
 * Admin → Shop Studio: parent rewards. The goals a child can reach (with their
 * numbers) and Koda's rewards (English, Khmer) a parent can give, on for every
 * family on the plans switched on here. Parents may switch a goal off, hide a
 * reward or add their own for their child.
 */
export function RewardsCard() {
  const { t } = useT();
  const k = (key: string, vars?: Record<string, string | number>) => t(`admin.shop.rewards.${key}`, vars);
  const { rewards } = useShop();
  const save = (next: Partial<typeof rewards>) => ShopAPI.update({ rewards: { ...rewards, ...next } });
  const goal = <G extends keyof GoalsRule>(id: G, patch: Partial<GoalsRule[G]>) => save({ goals: { ...rewards.goals, [id]: { ...rewards.goals[id], ...patch } } });
  const change = (id: string, patch: Partial<KodaReward>) => save({ list: rewards.list.map((r) => (r.id === id ? { ...r, ...patch } : r)) });
  const add = () => save({ list: [...rewards.list, { id: `r-${Date.now().toString(36)}`, name: { en: k("newName"), km: "" } }] });
  const g = rewards.goals;
  const heading = "text-sm font-bold uppercase tracking-wide text-muted";

  return (
    <section className={themeSystem.card("default", `${themeSystem.spacing.card} space-y-3`)} data-testid="admin-rewards">
      <div>
        <h2 className="text-base font-bold text-ink">{k("title")}</h2>
        <p className="text-sm text-muted">{k("help")}</p>
      </div>
      <div className="grid gap-2 sm:grid-cols-2">
        <UIToggleRow title={k("free")} checked={rewards.free} onChange={() => save({ free: !rewards.free })} />
        <UIToggleRow title={k("paid")} checked={rewards.paid} onChange={() => save({ paid: !rewards.paid })} />
      </div>

      <h3 className={heading}>{k("goalsTitle")}</h3>
      <ul className="space-y-2">
        {GOAL_IDS.map((id) => (
          <li key={id} className="space-y-2 rounded-2xl border border-line p-2" data-testid={`admin-goal-${id}`}>
            <UIToggleRow title={k(`goal.${id}`)} checked={g[id].on} onChange={() => goal(id, { on: !g[id].on })} />
            <NumberField label={k("coins")} ariaLabel={k("coinsFor", { name: k(`goal.${id}`) })} value={g[id].coins} min={0} max={1000} onCommit={(v) => v !== undefined && goal(id, { coins: v })} />
            {id === "plan" ? (
              <NumberField label={k("planPercent")} value={g.plan.percent} min={10} max={100} onCommit={(v) => v && goal("plan", { percent: v })} />
            ) : id === "careful" ? (
              <div className="grid grid-cols-2 gap-2">
                <NumberField label={k("carefulMistakes")} value={g.careful.mistakes} min={1} max={100} onCommit={(v) => v && goal("careful", { mistakes: v })} />
                <NumberField label={k("carefulAnswers")} value={g.careful.answers} min={1} max={1000} onCommit={(v) => v && goal("careful", { answers: v })} />
              </div>
            ) : id === "days" ? (
              <NumberField label={k("daysDays")} value={g.days.days} min={2} max={60} onCommit={(v) => v && goal("days", { days: v })} />
            ) : null}
          </li>
        ))}
      </ul>

      <h3 className="koda-admin-label uppercase">{k("rewardsTitle")}</h3>
      <ul className="space-y-2">
        {rewards.list.map((r) => (
          <li
            key={r.id}
            className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-end gap-2 rounded-2xl border border-line p-2 sm:grid-cols-[auto_minmax(0,1fr)_minmax(0,1fr)_auto]"
            data-testid={`admin-reward-${r.id}`}
          >
            <RewardIllustration rewardId={r.id} className="row-span-2 size-11 self-center sm:row-span-1 sm:size-12" />
            <TextField label={k("english")} value={r.name.en} onCommit={(en) => en && change(r.id, { name: { ...r.name, en } })} />
            <TextField label={k("khmer")} lang="km" value={r.name.km} onCommit={(km) => change(r.id, { name: { ...r.name, km } })} />
            <UIButton
              className="col-start-3 row-start-1 row-span-2 self-center sm:col-start-4 sm:row-span-1"
              size="sm"
              variant="ghost"
              aria-label={k("remove", { name: r.name.en })}
              icon={<Trash2 aria-hidden="true" />}
              onClick={() => save({ list: rewards.list.filter((x) => x.id !== r.id) })}
            />
          </li>
        ))}
      </ul>
      {rewards.list.length < MAX_KODA_REWARDS ? (
        <UIButton size="sm" variant="secondary" icon={<Plus aria-hidden="true" />} onClick={add}>
          {k("add")}
        </UIButton>
      ) : null}
    </section>
  );
}
