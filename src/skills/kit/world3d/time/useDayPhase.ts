import { useEffect, useState } from "react";
import { dayPhase, PHASE_RULES, type DayPhase, type PhaseRules } from "./clock";

/**
 * SC10-07 · The time of day for a React page, from the phone's clock. Checks
 * every 30 seconds, like the City's sky, so a page and its 3D place agree.
 */
export function useDayPhase(rules: PhaseRules = PHASE_RULES, everyMs = 30_000): DayPhase {
  const [phase, setPhase] = useState<DayPhase>(() => dayPhase(new Date(), rules));
  useEffect(() => {
    const check = () => setPhase(dayPhase(new Date(), rules));
    check();
    const id = window.setInterval(check, everyMs);
    return () => window.clearInterval(id);
  }, [rules, everyMs]);
  return phase;
}
