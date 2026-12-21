import { useMemo, useSyncExternalStore } from "react";
import { System } from "../../lib/sync/system";
import { parseClock, phaseRulesFrom, type PhaseRules } from "../../skills/kit/world3d/time/clock";
import type { OpenHours } from "../../skills/kit/world3d/time/hours";
import { FUN_HOURS } from "./activities";


/** SC10 · The City's phase hours and the fun places' hours, from the admin's "Koda World" settings (cached offline). */
export function useCityTime(): { rules: PhaseRules; funHours: OpenHours } {
  const s = useSyncExternalStore(System.subscribe, System.snapshot);
  return useMemo(() => {
    const rules = phaseRulesFrom({ morning: s["world.time.morning"], day: s["world.time.day"], evening: s["world.time.evening"], night: s["world.time.night"] });
    const open = parseClock(s["world.funPlaces.open"]) ?? FUN_HOURS.open;
    const close = parseClock(s["world.funPlaces.close"]) ?? FUN_HOURS.close;
    return { rules, funHours: open === close ? FUN_HOURS : { open, close } };
  }, [s]);
}
