import { formatNumber, useT } from "../../lib/i18n";
import { useRoomRewards } from "../../lib/roomRewards";
import { useItemName } from "../shop/itemName";
import { UIRewardProgress } from "../ui/UIRewardProgress";

export function RoomGoal({ learner }: { learner: string }) {
  const { goal, balance, choose } = useRoomRewards(learner);
  const name = useItemName();
  const { t, language } = useT();
  if (!goal) return null;
  const label = t("roomGoal.saving", { item: name(goal) });
  return (
    <div className="space-y-1 rounded-2xl bg-surface-muted p-3 text-sm text-ink">
      <p className="font-bold">{label}</p>
      <UIRewardProgress value={balance} max={goal.price} label={label} />
      <div className="flex items-center justify-between gap-2">
        <span>{balance >= goal.price ? t("roomGoal.ready") : t("shop.needMore", { count: formatNumber(goal.price - balance, language) })}</span>
        <button type="button" className="min-h-10 font-bold text-violet-700 dark:text-violet-300" onClick={() => choose(null)}>{t("roomGoal.clear")}</button>
      </div>
    </div>
  );
}
