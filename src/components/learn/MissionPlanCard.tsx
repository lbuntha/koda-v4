import { RoomGoal } from "./RoomGoal";
import { useSyncExternalStore } from "react";
import { CoinLedger } from "../../lib/coinLedger";
import { useCoins } from "../../lib/coins";
import { useInterests } from "../../lib/interests";
import { activeLearnerId, localDayOf } from "../../lib/learning/learningLog";
import { dailyMission } from "../../lib/missions";
import { studyGateNow, useStudyGate } from "../../lib/sessionTime";
import { TodayPlanCard, type TodayPlanCardProps } from "./TodayPlanCard";

type Props = Omit<TodayPlanCardProps, "mission" | "remainingMinutes" | "savingGoal"> & { learner: string };

export function MissionPlanCard({ learner, onStart, more, onSwap, ...props }: Props) {
  const gate = useStudyGate();
  const interests = useInterests(learner);
  const coins = useCoins();
  const { plan, done } = props;
  const paid = useSyncExternalStore(CoinLedger.subscribe, () => CoinLedger.hasPaid(learner, `planDone:${plan.day}`));
  const mission = dailyMission(plan, done, interests, gate);
  const bonus = coins.enabled && !paid ? coins.planDone : 0;

  // Recheck at tap time in case bedtime or an account change beat the next render.
  const canLaunch = () => learner === activeLearnerId() && plan.day === localDayOf(new Date()) && !studyGateNow().closed;
  return (
    <TodayPlanCard
      {...props}
      remainingMinutes={gate.left}
      savingGoal={!mission.paused && <RoomGoal learner={learner} />}
      mission={{ ...mission, bonus }}
      onStart={(step) => { if (canLaunch()) onStart(step); }}
      onSwap={mission.paused ? undefined : onSwap}
      more={more && !mission.paused ? { ...more, onStart: () => { if (canLaunch()) more.onStart(); } } : null}
    />
  );
}
