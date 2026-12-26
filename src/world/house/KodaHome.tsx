import { useCallback, useEffect, useRef, useState, type ComponentProps } from "react";
import type { HouseRoomId } from "../../lib/houseParts";
import { lazyNow } from "../../lib/lazyNow";
import { useHouseGuests } from "../../lib/presence/houseVisits";
import { playSound } from "../../utils/audio";
import { KodaHomePage } from "../home/KodaHomePage";
import { KnockBubble } from "./HouseGuests";
import { useHouseStyle } from "./houseState";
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
 * place, My house: one scene with every room in it, the bedroom too.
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
  const [room, setRoom] = useState<HouseRoomId | null>(null);
  const [style] = useHouseStyle(props.learner);
  const visits = useSwitch(VISITS_SWITCH, true) && Boolean(props.online);
  const { guests, answer, act } = useHouseGuests(props.learner, visits, style, room);
  const onRoom = useCallback((next: HouseRoomId | null) => setRoom(next), []);

  const knocking = guests.find((g) => g.state === "knocking");
  const rung = useRef("");
  useEffect(() => {
    if (knocking && rung.current !== knocking.id) playSound("pop");
    rung.current = knocking?.id ?? "";
  }, [knocking]);
  const notice = knocking && !props.pauseSuggestions && (
    <KnockBubble guest={knocking} onAnswer={answer} />
  );
  return <HousePage {...props} onVisit={visits ? props.onVisit : undefined} notice={notice} guests={guests} onAct={act} onBye={(friend) => answer(friend, false)} onRoom={onRoom} />;
}
