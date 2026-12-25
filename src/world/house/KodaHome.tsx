import { useCallback, useEffect, useRef, useState, type ComponentProps } from "react";
import type { HouseRoomId } from "../../lib/houseParts";
import { useT } from "../../lib/i18n";
import { lazyNow } from "../../lib/lazyNow";
import { useHouseGuests } from "../../lib/presence/houseVisits";
import { playSound } from "../../utils/audio";
import type { CityPlaceId } from "../city/places";
import { KodaHomePage } from "../home/KodaHomePage";
import { KnockBubble } from "./HouseGuests";
import { useHouseStyle, useRoomDecor } from "./houseState";
import { WALKED } from "./streetRoutes";
import { useHouseOn, useSwitch, VISITS_SWITCH } from "./houseSwitch";

/* Their own downloads: a child without the house never fetches them. */
const HousePage = lazyNow(() => import("./HousePage").then((m) => m.HousePage));
const VisitPage = lazyNow(() => import("./VisitPage").then((m) => m.VisitPage));

type Props = ComponentProps<typeof KodaHomePage> & {
  /** A friend's house to go to instead of our own. */
  visiting?: { id: string; name: string } | null;
  onVisitEnd?(): void;
};

/**
 * Where a child's Home opens. With the house switched on (Admin) there is one
 * place, My house, and the room children already know is the bedroom in it.
 * Off: the room, exactly as before. Friends who come to visit knock here,
 * whichever of the two the child is in.
 */
export function KodaHome({ visiting, onVisitEnd, onVisit, ...props }: Props) {
  const on = useHouseOn();
  if (!on) return <KodaHomePage {...props} />;
  if (visiting) return <VisitPage key={visiting.id} learner={props.learner} friend={visiting} onLeave={() => onVisitEnd?.()} />;
  return <OwnHouse {...props} onVisit={onVisit} />;
}

function OwnHouse(props: ComponentProps<typeof KodaHomePage>) {
  const { t } = useT();
  /* Sent to something in the room (the desk, a piece from the Shop), or just in through the front door from the City: straight to the bedroom. */
  const [inBedroom, setInBedroom] = useState(Boolean(props.startSpot || props.startGoal || props.fromOutside));
  const [visited, setVisited] = useState(false);
  const [walkedIn, setWalkedIn] = useState(Boolean(props.fromOutside));
  /** On the way out of the bedroom to somewhere: the house shows Koda walk there. */
  const [errand, setErrand] = useState<{ to?: CityPlaceId }>();
  const [room, setRoom] = useState<HouseRoomId | null>(null);
  const [style] = useHouseStyle(props.learner);
  const decor = useRoomDecor(props.learner);
  const visits = useSwitch(VISITS_SWITCH, true) && Boolean(props.online);
  const { guests, answer, act } = useHouseGuests(props.learner, visits, style, inBedroom ? "bedroom" : room);
  const onRoom = useCallback((next: HouseRoomId | null) => setRoom(next), []);

  const knocking = guests.find((g) => g.state === "knocking");
  const rung = useRef("");
  useEffect(() => {
    if (knocking && rung.current !== knocking.id) playSound("pop");
    rung.current = knocking?.id ?? "";
  }, [knocking]);
  const toHouse = (to?: { to?: CityPlaceId }) => {
    setErrand(to);
    setVisited(true);
    setInBedroom(false);
  };
  const notice = knocking && !props.pauseSuggestions && (
    <KnockBubble guest={knocking} onAnswer={(friend, allow) => {
      answer(friend, allow);
      /* Out of the bedroom, to see them come in. */
      if (allow && inBedroom) toHouse();
    }} />
  );
  const visit = visits ? props.onVisit : undefined;
  if (!inBedroom) return (
    <HousePage {...props} onVisit={visit} notice={notice} guests={guests} onAct={act} onBye={(friend) => answer(friend, false)} onRoom={onRoom} errand={errand}
      onBedroom={(walked) => { setWalkedIn(walked); setVisited(true); setInBedroom(true); }} />
  );
  return (
    <KodaHomePage {...props} decor={decor} onVisit={visit} notice={notice} title={t("world.house.room.bedroom")} backLabel={t("world.house.title")} onBack={() => toHouse()}
      onOutside={props.onOutside && ((to) => toHouse(to === "home" ? undefined : { to }))} onRead={props.onOutside ? () => toHouse({ to: "library" }) : props.onRead}
      onShop={props.onOutside ? () => toHouse({ to: "shop" }) : props.onShop}
      onPlace={props.onPlace && ((id) => (WALKED[id] && props.onOutside ? toHouse({ to: WALKED[id] }) : props.onPlace!(id)))} onPlainView={undefined}
      fromOutside={walkedIn} startSpot={visited ? undefined : props.startSpot} startGoal={visited ? undefined : props.startGoal} />
  );
}
