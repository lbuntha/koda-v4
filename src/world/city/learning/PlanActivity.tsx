import { useRef, useState } from "react";
import { MissionPlanCard } from "../../../components/learn/MissionPlanCard";
import type { PlanLessonLabel } from "../../../components/learn/TodayPlanCard";
import type { useTodayPlan } from "../../../components/learn/useTodayPlan";
import { useT } from "../../../lib/i18n";
import { activeLearnerId } from "../../../lib/learning/learningLog";
import { useStudyGate } from "../../../lib/sessionTime";
import { GlassProgress } from "../../../skills/kit/world3d/ui/GlassProgress";
import type { PlanStep } from "../../../lib/todayPlan";
import { visitablePlaces, type CityPlaceId } from "../places";
import { ActivityCard } from "./ActivityCard";
import { resolveDestinations } from "./destinations";
import { launchActivity } from "./launch";
import { recommendActivity, selectActivity } from "./plan";
import type { LearningActivity } from "./types";

interface Props {
  live: ReturnType<typeof useTodayPlan>;
  venue?: CityPlaceId;
  lessonLabel(ref: string): PlanLessonLabel | null;
  onStep(step: PlanStep): void;
  onClose(): void;
}

export function PlanActivity({ live, venue, lessonLabel, onStep, onClose }: Props) {
  const { t } = useT();
  const gate = useStudyGate();
  const [showPlan, setShowPlan] = useState(false);
  const [unavailable, setUnavailable] = useState(false);
  const launched = useRef(false);
  const { learner, plan, done } = live;
  if (!plan || learner !== activeLearnerId()) return null;

  const availablePlaces = visitablePlaces().map(place => place.id);
  const destinationFor = (step: PlanStep) =>
    resolveDestinations({ step, availablePlaces, contentAvailable: live.contentAvailable(step) });
  const recommendation = recommendActivity(live);
  let activity = recommendation.status === "next" ? recommendation.activity : null;
  // At a door, prefer the first unfinished step for this venue without reordering the plan.
  if (venue && activity) {
    const step = plan.steps.find((step, index) => {
      if (done[index]) return false;
      const choice = destinationFor(step);
      return choice.status === "mapped" && choice.places.includes(venue);
    });
    activity = step ? selectActivity(learner, plan, step) : null;
  }

  function start(selected: LearningActivity) {
    if (launched.current) return;
    const result = launchActivity(selected, live, onStep);
    if (result.status === "launched") {
      launched.current = true;
      onClose();
      return;
    }
    setUnavailable(result.reason === "unavailable");
    live.refresh();
  }

  if (showPlan || !activity || gate.closed || gate.left === 0) {
    return (
      <>
        {unavailable && <p role="status">{t("world.city.activity.unavailable")}</p>}
        <MissionPlanCard learner={learner} plan={plan} done={done} lessonLabel={lessonLabel} look="glass"
          onStart={step => start(selectActivity(learner, plan, step))} />
      </>
    );
  }

  const selected = activity;
  const finished = done.filter(Boolean).length;
  const { step } = selected;
  const title = step.ref ? lessonLabel(step.ref)?.title : step.kind === "puzzle" ? t("wordGuess.title") : step.title;
  return (
    <div className="space-y-3">
      <GlassProgress done={finished} total={plan.steps.length}
        label={t("todayPlan.progress", { done: finished, total: plan.steps.length })} />
      <ActivityCard
        key={JSON.stringify([selected.id, step.kind, step.collectionId])}
        title={title || t(`todayPlan.kind.${step.kind}`)}
        reason={plan.welcomeBack ? t("todayPlan.welcomeBack") : t(`world.city.activity.reason.${step.kind}`)}
        minutes={selected.minutes}
        destination={destinationFor(step)}
        onAction={action => {
          if (action === "later") onClose();
          else if (action === "choose-another") setShowPlan(true);
          else start(selected);
        }}
      />
    </div>
  );
}
