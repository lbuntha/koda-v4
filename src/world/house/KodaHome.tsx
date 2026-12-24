import { lazy, useState, useSyncExternalStore, type ComponentProps } from "react";
import { System } from "../../lib/sync/system";
import { useT } from "../../lib/i18n";
import { KodaHomePage } from "../home/KodaHomePage";

export const HOUSE_SWITCH = "world.house";
/* Its own download: a child without the house never fetches it. */
const HousePage = lazy(() => import("./HousePage").then((m) => ({ default: m.HousePage })));

/**
 * Where a child's Home opens. With the house switched on (Admin) there is one
 * place, My house, and the room children already know is the bedroom in it.
 * Off: the room, exactly as before.
 */
export function KodaHome(props: ComponentProps<typeof KodaHomePage>) {
  const { t } = useT();
  const on = useSyncExternalStore(System.subscribe, () => System.snapshot()[HOUSE_SWITCH] === true, () => false);
  /* Sent to something in the room (the desk, a piece from the Shop): straight to the bedroom. */
  const [inBedroom, setInBedroom] = useState(Boolean(props.startSpot || props.startGoal));
  const [visited, setVisited] = useState(false);
  const [walkedIn, setWalkedIn] = useState(false);
  if (!on) return <KodaHomePage {...props} />;
  if (!inBedroom) return <HousePage {...props} onBedroom={(walked) => { setWalkedIn(walked); setVisited(true); setInBedroom(true); }} />;
  return (
    <KodaHomePage {...props} title={t("world.house.room.bedroom")} backLabel={t("world.house.title")} onBack={() => { setVisited(true); setInBedroom(false); }} onPlainView={undefined}
      fromOutside={walkedIn} startSpot={visited ? undefined : props.startSpot} startGoal={visited ? undefined : props.startGoal} />
  );
}
