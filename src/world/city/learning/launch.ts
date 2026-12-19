import type { useTodayPlan } from "../../../components/learn/useTodayPlan";
import { activeLearnerId, LearningLog, localDayOf } from "../../../lib/learning/learningLog";
import { studyGateNow } from "../../../lib/sessionTime";
import { planEventsSince, stepDoneAnywhere, stepKey, type PlanStep } from "../../../lib/todayPlan";
import { resolveDestinations } from "./destinations";
import type { LaunchResult, LearningActivity } from "./types";

type LivePlan = ReturnType<typeof useTodayPlan>;

function matches(step: PlanStep, selected: LearningActivity) {
  const original = selected.step;
  return stepKey(step) === selected.id.stepKey && step.kind === original.kind &&
    step.ref === original.ref && step.bookId === original.bookId && step.collectionId === original.collectionId;
}

/** A tap may race a profile change, remote completion or a healed shelf. Never substitute work. */
export function launchActivity(selected: LearningActivity, live: LivePlan, onStep: (step: PlanStep) => void): LaunchResult {
  const { id } = selected;
  if (id.learner !== activeLearnerId() || id.learner !== live.learner || id.day !== localDayOf(new Date())) {
    return { status: "refresh", reason: "stale" };
  }
  const plan = live.latestPlan();
  const step = plan?.steps.find(candidate => matches(candidate, selected));
  if (!plan || !step || plan.createdAt !== id.createdAt || plan.day !== id.day) {
    return { status: "refresh", reason: "stale" };
  }
  const events = LearningLog.all({ since: planEventsSince(plan) });
  const index = live.plan?.steps.findIndex(candidate => matches(candidate, selected)) ?? -1;
  if (index < 0) return { status: "refresh", reason: "stale" };
  if (live.done[index] || stepDoneAnywhere(step, plan, events, id.learner)) {
    return { status: "refresh", reason: "already-done" };
  }
  const gate = studyGateNow();
  const choice = resolveDestinations({ step, contentAvailable: live.contentAvailable(step), availablePlaces: [] });
  if (gate.closed || gate.left === 0 || choice.status === "unavailable") {
    return { status: "refresh", reason: "unavailable" };
  }
  onStep(step);
  return { status: "launched" };
}
