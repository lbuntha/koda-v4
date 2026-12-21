import { useEffect, useRef, useState } from "react";
import { MissionPlanCard } from "../../../components/learn/MissionPlanCard";
import type { PlanLessonLabel } from "../../../components/learn/TodayPlanCard";
import type { useTodayPlan } from "../../../components/learn/useTodayPlan";
import { useT } from "../../../lib/i18n";
import { activeLearnerId } from "../../../lib/learning/learningLog";
import { useStudyGate } from "../../../lib/sessionTime";
import { GlassProgress } from "../../../skills/kit/world3d/ui/GlassProgress";
import { stepKey, type PlanStep } from "../../../lib/todayPlan";
import { visitablePlaces, type CityPlaceId } from "../places";
import { CityTravelControls } from "./CityTravelControls";
import type { CityTravel } from "../cityScene";
import { GlassButton } from "../../../skills/kit/world3d/ui/GlassButton";
import { ActivityCard } from "./ActivityCard";
import { resolveDestinations } from "./destinations";
import { launchActivity } from "./launch";
import { recommendActivity, selectActivity } from "./plan";
import type { LearningActivity } from "./types";

export interface PlanJourney {
  travel: CityTravel;
  revision: number;
  onArrival(activity: LearningActivity, place: CityPlaceId): void;
}

interface Props {
  journey?: PlanJourney;
  live: ReturnType<typeof useTodayPlan>;
  venue?: CityPlaceId;
  lessonLabel(ref: string): PlanLessonLabel | null;
  onStep(step: PlanStep): void;
  onClose(): void;
  /** Leave the City for Home: offered at the door once Koda has arrived. */
  onHome?(): void;
  /** The step just studied, when the child is back from it (SC3-03). */
  back?: PlanStep;
}

/* "Well done" for a finished step shows once per child, day and step: coming
   back again, a second phone or a reconnect never repeats it. Coins are not
   given here; the platform's own rewards already pay once. */
const CHEERED = "koda_city_cheered_v1";
const cheerKey = (learner: string, day: string, step: PlanStep) => `${learner}|${day}|${stepKey(step)}`;
function cheered(key: string): boolean {
  try { return (JSON.parse(localStorage.getItem(CHEERED) ?? "[]") as string[]).includes(key); } catch { return false; }
}
function markCheered(key: string) {
  try {
    const day = key.split("|")[1];
    const kept = (JSON.parse(localStorage.getItem(CHEERED) ?? "[]") as string[]).filter((k) => k.split("|")[1] === day);
    if (!kept.includes(key)) localStorage.setItem(CHEERED, JSON.stringify([...kept, key]));
  } catch { /* private mode: the line may show again, nothing else changes */ }
}

export function PlanActivity({ live, venue, journey, lessonLabel, onStep, onClose, onHome, back }: Props) {
  const { t } = useT();
  const gate = useStudyGate();
  const [choice, setChoice] = useState<LearningActivity | null>(null);
  const [showPlan, setShowPlan] = useState(false);
  const [unavailable, setUnavailable] = useState(false);
  const [arrived, setArrived] = useState(false);
  const launched = useRef(false);
  const { learner, plan, done } = live;
  const backIndex = back && plan ? plan.steps.findIndex((step) => stepKey(step) === stepKey(back)) : -1;
  const backDone = backIndex >= 0 && Boolean(done[backIndex]);
  const cheerFor = backDone && plan && back ? cheerKey(learner, plan.day, back) : null;
  // Read once on arrival back; remembered after the line has been shown.
  const [cheer] = useState(() => cheerFor !== null && !cheered(cheerFor));
  useEffect(() => { if (cheer && cheerFor) markCheered(cheerFor); }, [cheer, cheerFor]);
  if (!plan || learner !== activeLearnerId()) return null;

  const availablePlaces = visitablePlaces().map(place => place.id);
  const destinationFor = (step: PlanStep) =>
    resolveDestinations({ step, availablePlaces, contentAvailable: live.contentAvailable(step) });
  const recommendation = recommendActivity(live);
  let activity = recommendation.status === "next" ? recommendation.activity : null;
  if (journey && choice && choice.id.learner === learner && choice.id.day === plan.day &&
      choice.id.createdAt === plan.createdAt && plan.steps.some((step, i) =>
        !done[i] && selectActivity(learner, plan, step).id.stepKey === choice.id.stepKey)) {
    activity = choice;
  }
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
    setChoice(null);
    setUnavailable(result.reason === "unavailable");
    live.refresh();
  }

  const allDone = plan.steps.length > 0 && plan.steps.every((_, i) => done[i]);
  /* One plain line about the step just studied, or the whole day. */
  const backLine = allDone
    ? t("world.city.return.allDone")
    : cheer ? t("world.city.return.done")
    : backIndex >= 0 && !backDone ? t("world.city.return.notYet")
    : null;
  const note = backLine && <p role="status" className="text-sm font-bold text-violet-900">{backLine}</p>;
  const home = (allDone || back) && onHome &&
    <GlassButton primary={allDone} quiet={!allDone} wide onClick={onHome}>{t("world.city.travel.home")}</GlassButton>;

  if (showPlan || !activity || gate.closed || gate.left === 0) {
    return (
      <div className="space-y-3">
        {note}
        {unavailable && <p role="status">{t("world.city.activity.unavailable")}</p>}
        <MissionPlanCard learner={learner} plan={plan} done={done} lessonLabel={lessonLabel} look="glass"
          onStart={step => {
            const next = selectActivity(learner, plan, step);
            if (!journey || gate.closed || gate.left === 0) return start(next);
            setChoice(next);
            setShowPlan(false);
          }} />
        {home}
      </div>
    );
  }

  const selected = activity;
  const finished = done.filter(Boolean).length;
  const { step } = selected;
  const title = step.ref ? lessonLabel(step.ref)?.title : step.kind === "puzzle" ? t("wordGuess.title") : step.title;
  return (
    <div className="space-y-3 city-plan">
      {note}
      <div className="city-plan-progress"><GlassProgress done={finished} total={plan.steps.length}
        label={t("todayPlan.progress", { done: finished, total: plan.steps.length })} /></div>
      {journey ? <>
        <CityTravelControls {...journey} activity={selected} destination={destinationFor(step)}
          title={title || t(`todayPlan.kind.${step.kind}`)} onStart={start}
          onArrival={(arrival, place) => { setArrived(true); journey.onArrival(arrival, place); }} />
        <div className="grid grid-cols-2 gap-1">
          <GlassButton quiet onClick={onClose}>{t("world.city.activity.later")}</GlassButton>
          <GlassButton quiet onClick={() => setShowPlan(true)}>{t("world.city.activity.chooseAnother")}</GlassButton>
          {/* At the door the child can also stop for today and walk home. */}
          {arrived && onHome && <GlassButton quiet wide className="col-span-2" onClick={onHome}>{t("world.city.travel.home")}</GlassButton>}
        </div>
      </> : <ActivityCard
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
      />}
      {/* Back at the door after studying: the child can also stop and go home. */}
      {!journey && back && home}
    </div>
  );
}
