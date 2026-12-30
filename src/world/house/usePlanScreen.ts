import { useMemo } from "react";
import { KIND_ART } from "../../components/learn/TodayPlanCard";
import { formatNumber, useT } from "../../lib/i18n";
import { dailyMission } from "../../lib/missions";
import { useStudyGate } from "../../lib/sessionTime";
import { useSkillCatalog } from "../../lib/useSkillCatalog";
import { useWorldPlan } from "../panels/PlanPanel";
import type { PlanScreen } from "./houseSign";

/** Today's plan for the screen by the house, or null before there is one. `lessons`: all the lessons done, in words. */
export function usePlanScreen(learner: string, lessons?: string): PlanScreen | null {
  const { t, language } = useT();
  const { plan, done } = useWorldPlan();
  const { closed, left } = useStudyGate();
  const { skills } = useSkillCatalog({});
  /* `done` is a new list on every render: compare what it says. */
  const ticks = plan ? plan.steps.map((_, i) => (done[i] ? 1 : 0)).join("") : "";
  return useMemo(() => {
    if (!plan?.steps.length) return null;
    const steps = [...ticks].map((x) => x === "1");
    const { next } = dailyMission(plan, steps, null, { closed, left });
    const step = plan.steps[next];
    const picture = step && (KIND_ART[step.kind] ?? skills.find((skill) => skill.id === step.ref?.split("/")[0])?.thumbnail);
    const num = (n: number) => formatNumber(n, language);
    return {
      key: `${learner}|${plan.day}`,
      title: t("todayPlan.title"),
      steps,
      next,
      count: `${num(steps.filter(Boolean).length)}/${num(steps.length)}`,
      ...(picture ? { picture } : {}),
      ...(step ? {} : { finished: { cheer: t("todayPlan.allDone"), ...(lessons ? { total: lessons } : {}) } }),
    };
  }, [plan, ticks, closed, left, skills, learner, lessons, language, t]);
}
