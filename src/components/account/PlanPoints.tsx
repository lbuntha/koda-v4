import { useSyncExternalStore } from "react";
import { Check } from "lucide-react";

import type { Plan } from "../../lib/billing";
import { useT } from "../../lib/i18n";
import { freeMinutesSetting } from "../../lib/sessionTime";
import { System } from "../../lib/sync/system";

/** What a family gets on a plan, as short lines built from the plan itself. */
export function PlanPoints({ plan }: { plan: Pick<Plan, "planId" | "learnerLimit" | "features"> }) {
  const { t } = useT();
  useSyncExternalStore(System.subscribe, System.snapshot);
  const minutes = plan.planId === "free" ? freeMinutesSetting() : null;
  const points = [
    t("admin.planPoints.children", { count: plan.learnerLimit }),
    t(plan.features.includes("course.premium") ? "admin.planPoints.allLessons" : "admin.planPoints.firstLessons"),
    minutes ? t("admin.planPoints.minutes", { count: minutes }) : t("admin.planPoints.noLimit"),
  ];
  return (
    <ul className="mt-2 space-y-1">
      {points.map((point) => (
        <li key={point} className="flex items-start gap-2 text-sm text-ink/75">
          <Check aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
          {point}
        </li>
      ))}
    </ul>
  );
}
