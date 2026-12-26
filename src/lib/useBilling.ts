import { useSyncExternalStore } from "react";

import { translate } from "./i18n";
import { AI_FEATURE, Billing, type Entitlements } from "./billing";

/**
 * The family's plan, kept current while a component is mounted.
 *
 * Reads, never fetches. `App` refreshes the plan when an account appears, the
 * same place it refreshes permissions and the switchboard — a hook that fetched
 * would mean one request per component that wanted to know, for a value that
 * changes when somebody pays and not while a child is mid-round.
 */
export const useBilling = (): Entitlements & { has: (feature: string) => boolean; ai: boolean } => {
  useSyncExternalStore(Billing.subscribe, Billing.version, Billing.version);

  const plan = Billing.current();
  return {
    ...plan,
    has: (feature: string) => plan.features.includes(feature),
    /** The one that matters today: may this family ask Koda anything at all. */
    ai: plan.features.includes(AI_FEATURE),
  };
};

/** Why no more children can be added; only the Free plan has a bigger one to point to. */
export const childLimitText = (plan: Pick<Entitlements, "planId" | "planName" | "learnerLimit">): string => {
  const limit = translate("children.atLimit", { plan: plan.planName, count: plan.learnerLimit });
  return plan.planId === "free" ? `${limit} ${translate("children.morePlans")}` : limit;
};
