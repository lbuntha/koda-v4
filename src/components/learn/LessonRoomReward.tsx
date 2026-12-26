import { ChevronRight, Gamepad2, Gift, House } from "lucide-react";
import { houseItemId, nextRoom } from "../../lib/houseParts";
import { formatNumber, useT } from "../../lib/i18n";
import { useRoomRewards } from "../../lib/roomRewards";
import { studyGateNow, useStudyGate } from "../../lib/sessionTime";
import { ShopAPI } from "../../lib/shop";
import { useBuilt } from "../../world/house/houseState";
import { useHouseOn } from "../../world/house/houseSwitch";
import { useItemName } from "../shop/itemName";
import { UIRewardProgress } from "../ui/UIRewardProgress";

/** What the lesson's coins are for: the thing the child is saving for, else the next room of their house. */
function useSavingFor(learner: string) {
  const { t } = useT();
  const name = useItemName();
  const { goal, balance, enabled } = useRoomRewards(learner);
  const { built } = useBuilt(learner);
  const houseOn = useHouseOn();
  const room = houseOn && enabled ? nextRoom(built) : null;
  const price = room ? ShopAPI.item(houseItemId(room))?.price : undefined;
  if (goal) return { balance, target: { kind: "item" as const, id: goal.id, price: goal.price, label: t("roomGoal.saving", { item: name(goal) }), ready: t("roomGoal.visit", { item: name(goal) }) } };
  if (!room || !price) return { balance, target: null };
  const roomName = t(`world.house.room.${room}`);
  return { balance, target: { kind: "room" as const, id: undefined, price, label: t("roomGoal.nextRoom", { room: roomName }), ready: t("world.house.nextReady", { room: roomName }) } };
}

/** Shows the live balance after the lesson receipt. Only the shop can spend coins. */
export function LessonRoomReward({ learner, onVisit, onHouse }: {
  learner: string;
  /** Koda's room, at the thing being saved for (or the play mat). */
  onVisit(itemId?: string): void;
  /** The child's house, where a room is built. */
  onHouse(): void;
}) {
  const { t, language } = useT();
  const { balance, target } = useSavingFor(learner);
  const gate = useStudyGate();
  if (gate.closed) return null;
  if (target && balance < target.price) {
    return (
      <div className="space-y-1 rounded-2xl bg-surface-muted px-3 py-2 text-left text-sm text-ink" data-testid="saving-for">
        <p className="flex flex-wrap justify-between gap-x-2">
          <strong>{target.label}</strong>
          <span>{t("roomGoal.moreCoins", { count: target.price - balance, n: formatNumber(target.price - balance, language) })}</span>
        </p>
        <UIRewardProgress value={balance} max={target.price} label={target.label} />
      </div>
    );
  }
  const Icon = target?.kind === "room" ? House : target ? Gift : Gamepad2;
  return (
    <button type="button" className="koda-press flex min-h-11 w-full items-center justify-center gap-2 rounded-2xl bg-violet-50 px-3 py-2 text-sm font-bold text-violet-800 dark:bg-violet-950 dark:text-violet-200"
      onClick={() => {
        if (studyGateNow().closed) return;
        if (target?.kind === "room") onHouse();
        else onVisit(target?.id);
      }}>
      <Icon className="size-5 shrink-0" aria-hidden />
      {target ? target.ready : t("roomGoal.danceBreak")}
      <ChevronRight className="size-4 shrink-0" aria-hidden />
    </button>
  );
}
