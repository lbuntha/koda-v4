import { useSyncExternalStore } from "react";
import { System } from "../../lib/sync/system";

/** Admin's switches for the house. Here on their own, so the app can ask without fetching the house itself. */
export const HOUSE_SWITCH = "world.house";
export const VISITS_SWITCH = "world.houseVisits";

export const useSwitch = (id: string, start: boolean) => useSyncExternalStore(System.subscribe, () => (System.snapshot()[id] ?? start) === true, () => false);
/** The house is on for children, so a child at home can be seen there and visited. */
export const useHouseOn = () => useSwitch(HOUSE_SWITCH, false);
