import { useMemo, useSyncExternalStore } from "react";
import { useT } from "../../../lib/i18n";
import { getCourseLessons } from "../../../curriculum";
import { useSkillCatalog } from "../../../lib/useSkillCatalog";
import { LearningLog, activeLearnerId, localDayOf } from "../../../lib/learning/learningLog";
import { TodayPlanStore, planEventsSince, stepDoneAnywhere, storedPlanFor, type PlanStep } from "../../../lib/todayPlan";
import { TodayPlanCard } from "../../../components/learn/TodayPlanCard";

/**
 * Today's plan, in Koda's room: the same plan Home made today (one plan, not
 * two), with the same ticks. A step starts the way it does on Home. Before
 * Home has made today's plan, a button opens Home.
 */
export function PlanPanel({ onStep, onOpenHome }: { onStep(step: PlanStep): void; onOpenHome(): void }) {
  const { t } = useT();
  useSyncExternalStore(TodayPlanStore.subscribe, TodayPlanStore.version);
  const learner = activeLearnerId();
  const plan = storedPlanFor(learner, localDayOf(new Date()));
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
        <p className="text-sm font-semibold text-slate-700">{t("world.home.planNotYet")}</p>
        <button type="button" onClick={onOpenHome} className="min-h-11 rounded-full bg-violet-700 px-5 text-sm font-bold text-white shadow-md active:scale-95">{t("world.home.openPlan")}</button>
      </div>
    );
  }
  const events = LearningLog.all({ since: planEventsSince(plan) });
  const done = plan.steps.map((step) => stepDoneAnywhere(step, plan, events, learner));
  return <TodayPlanCard plan={plan} done={done} lessonLabel={label} onStart={onStep} />;
}
