import { CoinLedger } from "../../lib/coinLedger";
import { builtRooms } from "../../lib/houseParts";
import { System } from "../../lib/sync/system";
import type { OwnHouse } from "../city/cityBuildings";
import { loadHouseStyle } from "./houseState";
import { HOUSE_SWITCH } from "./houseSwitch";
import { outside } from "./looks";

/** The child's own house as it stands today, for places that show it from outside (the City). None while the house is off. */
export function ownHouseOf(learner: string): OwnHouse | undefined {
  if (!learner || System.snapshot()[HOUSE_SWITCH] !== true) return undefined;
  const style = loadHouseStyle(learner);
  return { look: outside(style.look, style.out), rooms: builtRooms(new Set(CoinLedger.ownedIds(learner))) };
}
