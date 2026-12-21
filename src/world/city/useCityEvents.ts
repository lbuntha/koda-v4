import { useMemo, useSyncExternalStore } from "react";
import { System } from "../../lib/sync/system";
import { CITY_EVENTS, parseEvents, type CityEvent } from "../../skills/kit/world3d/time/events";

/** SC10-05 · The system setting the admin Events page edits. */
export const EVENTS_SETTING = "world.events";

/** The admin's list once a device has it (cached offline), else the list the app ships with. */
export function useCityEvents(): readonly CityEvent[] {
  const settings = useSyncExternalStore(System.subscribe, System.snapshot);
  return useMemo(() => parseEvents(settings[EVENTS_SETTING]) ?? CITY_EVENTS, [settings]);
}
