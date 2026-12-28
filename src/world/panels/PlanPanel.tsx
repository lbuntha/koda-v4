import { PlanActivity, type PlanJourney } from "../city/learning/PlanActivity";
import type { CityPlaceId } from "../city/activities";
import { useTodayPlan } from "../../components/learn/useTodayPlan";
import { createContext, useContext, useMemo, useSyncExternalStore, type ReactNode } from "react";
import { useT } from "../../lib/i18n";
import { getCourseLessons } from "../../curriculum";
import { useSkillCatalog } from "../../lib/useSkillCatalog";
import { LearningLog, activeLearnerId, localDayOf } from "../../lib/learning/learningLog";
import { STEP_MINUTES, TodayPlanStore, planEventsSince, stepDoneAnywhere, storedPlanFor, type PlanStep, type TodayPlan } from "../../lib/todayPlan";
import { MissionPlanCard } from "../../components/learn/MissionPlanCard";
import { GlassButton } from "../../skills/kit/world3d/ui/GlassButton";
import { GLASS_NOTE } from "../../skills/kit/world3d/ui/glass";

type LiveState = ReturnType<typeof useTodayPlan>;
const LivePlan = createContext<LiveState | null>(null);

/** Share the live plan, including any replacements for unavailable books or collections. */
export function WorldPlanProvider({ completedLevels, children }: { completedLevels?: Record<number, number>; children: ReactNode }) {
  return completedLevels ? <LiveWorldPlan completedLevels={completedLevels}>{children}</LiveWorldPlan> : <>{children}</>;
}

function LiveWorldPlan({ completedLevels, children }: { completedLevels: Record<number, number>; children: ReactNode }) {
  const state = useTodayPlan({ completedLevels, puzzle: true });
  return <LivePlan.Provider value={state}>{children}</LivePlan.Provider>;
}

/** Today's plan and which steps are done: the live one when the page shares it, else the one this device keeps. */
export function useWorldPlan(): { plan: TodayPlan | null; done: readonly boolean[] } {
  const live = useContext(LivePlan);
  useSyncExternalStore(LearningLog.subscribe, LearningLog.version);
  useSyncExternalStore(TodayPlanStore.subscribe, TodayPlanStore.version);
  let plan = live?.plan ?? null;
  let done = live?.done ?? [];
  if (!live) {
    const learner = activeLearnerId();
    plan = storedPlanFor(learner, localDayOf(new Date()));
    const events = plan ? LearningLog.all({ since: planEventsSince(plan) }) : [];
    done = plan?.steps.map((step) => stepDoneAnywhere(step, plan!, events, learner)) ?? [];
  }
  return { plan, done };
}

/** How far today's plan has got, or null before there is one. */
export function useWorldPlanSummary(): { done: number; total: number; minutesLeft: number } | null {
  const { plan, done } = useWorldPlan();
  if (!plan?.steps.length) return null;
  const minutesLeft = plan.steps.reduce((sum, step, i) => sum + (done[i] ? 0 : STEP_MINUTES[step.kind]), 0);
  return { done: done.filter(Boolean).length, total: plan.steps.length, minutesLeft };
}

interface PanelProps {
  journey?: PlanJourney;
  onStep(step: PlanStep): void;
  onOpenHome(): void;
  onClose(): void;
  venue?: CityPlaceId;
  /** The step just studied, when the child is back from it (SC3-03). */
  back?: PlanStep;
}

export function PlanPanel(props: PanelProps) {
  const live = useContext(LivePlan);
  return live ? <PlanContents {...props} state={live} /> : <StoredPlanPanel {...props} />;
}

function StoredPlanPanel(props: PanelProps) {
  useSyncExternalStore(LearningLog.subscribe, LearningLog.version);
  useSyncExternalStore(TodayPlanStore.subscribe, TodayPlanStore.version);
  const learner = activeLearnerId();
  const plan = storedPlanFor(learner, localDayOf(new Date()));
  const events = plan ? LearningLog.all({ since: planEventsSince(plan) }) : [];
  const done = plan?.steps.map((step) => stepDoneAnywhere(step, plan, events, learner)) ?? [];
  return <PlanContents {...props} state={{ learner, plan, done }} />;
}

type PlanState = LiveState | Pick<LiveState, "plan" | "done" | "learner">;

function PlanContents({ state, onStep, onOpenHome, onClose, venue, journey, back }: PanelProps & { state: PlanState }) {
  const { learner, plan, done } = state;
  const { t } = useT();
  const { skills, viewer } = useSkillCatalog({});
  const label = useMemo(() => {
    const byId = new Map(skills.map((skill) => [skill.id, skill]));
    const byRef = new Map(getCourseLessons(viewer).map((lesson) => [`${lesson.skillId}/${lesson.id}`, lesson]));
    return (ref: string) => {
      const lesson = byRef.get(ref);
      if (!lesson) return null;
      const skill = byId.get(lesson.skillId);
      return { title: lesson.title, subject: skill?.name ?? lesson.skillId, thumbnail: skill?.thumbnail, fallbackIconName: lesson.iconName ?? skill?.iconName, category: skill?.category };
    };
  }, [skills, viewer]);

  if (!plan || !plan.steps.length) {
    return (
      <div className="flex flex-col items-start gap-3 p-1">
        <p className={GLASS_NOTE}>{t("world.home.planNotYet")}</p>
        <GlassButton primary onClick={onOpenHome}>{t("world.home.openPlan")}</GlassButton>
      </div>
    );
  }
  if ("latestPlan" in state) {
    return <PlanActivity journey={journey} live={state} venue={venue} lessonLabel={label} onStep={onStep} onClose={onClose} onHome={onOpenHome} back={back} />;
  }
  return <MissionPlanCard learner={learner} plan={plan} done={done} lessonLabel={label} onStart={onStep} look="glass" />;
}
