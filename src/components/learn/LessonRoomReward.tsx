import { ChevronRight, Gamepad2, Gift } from "lucide-react";
import { formatNumber, useT } from "../../lib/i18n";
import { useRoomRewards } from "../../lib/roomRewards";
import { studyGateNow, useStudyGate } from "../../lib/sessionTime";
import { useItemName } from "../shop/itemName";
import { UIRewardProgress } from "../ui/UIRewardProgress";

/** Shows the live balance after the lesson receipt. Only the shop can spend coins. */
export function LessonRoomReward({ learner, onVisit }: { learner: string; onVisit(itemId?: string): void }) {
  const { t, language } = useT();
  const name = useItemName();
  const { goal, balance } = useRoomRewards(learner);
  const gate = useStudyGate();
  if (gate.closed) return null;
  const label = goal ? t("roomGoal.saving", { item: name(goal) }) : t("roomGoal.danceBreak");
  if (goal && balance < goal.price) {
    return (
      <div className="space-y-1 rounded-2xl bg-surface-muted px-3 py-2 text-sm text-ink">
        <p className="flex flex-wrap justify-between gap-x-2">
          <strong>{label}</strong>
          <span>{t("shop.needMore", { count: formatNumber(goal.price - balance, language) })}</span>
        </p>
        <UIRewardProgress value={balance} max={goal.price} label={label} />
      </div>
    );
  }
  const Icon = goal ? Gift : Gamepad2;
  return (
    <button type="button" className="koda-press flex min-h-11 w-full items-center justify-center gap-2 rounded-2xl bg-violet-50 px-3 py-2 text-sm font-bold text-violet-800 dark:bg-violet-950 dark:text-violet-200"
      onClick={() => { if (!studyGateNow().closed) onVisit(goal?.id); }}>
      <Icon className="size-5 shrink-0" aria-hidden />
      {goal ? t("roomGoal.visit", { item: name(goal) }) : label}
      <ChevronRight className="size-4 shrink-0" aria-hidden />
    </button>
  );
}
