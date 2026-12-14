import { useMemo, useSyncExternalStore } from "react";
import { useStudyGate } from "../../lib/sessionTime";
import { useT } from "../../lib/i18n";
import { getCourseLessons } from "../../curriculum";
import { useSkillCatalog } from "../../lib/useSkillCatalog";
import { LearningLog, activeLearnerId, localDayOf } from "../../lib/learning/learningLog";
import { TodayPlanStore, planEventsSince, stepDoneAnywhere, storedPlanFor, type PlanStep } from "../../lib/todayPlan";
import { TodayPlanCard } from "../../components/learn/TodayPlanCard";
import { GlassButton } from "../../skills/kit/world3d/ui/GlassButton";
import { GLASS_NOTE } from "../../skills/kit/world3d/ui/glass";

/**
 * Today's plan, in any Koda World place (Koda's room, the Library...): the
 * same plan Home made today (one plan, not two), with the same ticks. A step starts the way it does on Home. Before
 * Home has made today's plan, a button opens Home.
 */
export function PlanPanel({ onStep, onOpenHome }: { onStep(step: PlanStep): void; onOpenHome(): void }) {
  const { t } = useT();
  const { left } = useStudyGate();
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
        <p className={GLASS_NOTE}>{t("world.home.planNotYet")}</p>
        <GlassButton primary onClick={onOpenHome}>{t("world.home.openPlan")}</GlassButton>
      </div>
    );
  }
  const events = LearningLog.all({ since: planEventsSince(plan) });
  const done = plan.steps.map((step) => stepDoneAnywhere(step, plan, events, learner));
  return <TodayPlanCard remainingMinutes={left} plan={plan} done={done} lessonLabel={label} onStart={onStep} look="glass" />;
}
