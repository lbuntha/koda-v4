import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { useT } from "../../../lib/i18n";
import type { BusPhase, CityTravel } from "../cityScene";
import type { CityPlaceId } from "../places";
import { TravelControls } from "./TravelControls";
import { createTripLifecycle } from "./tripLifecycle";
import type { DestinationChoice, LearningActivity, TripResult } from "./types";

interface Props {
  activity: LearningActivity;
  title: string;
  /** Why this step (SC9-01), shown under the title. */
  reason?: string;
  destination: DestinationChoice;
  travel?: CityTravel;
  /** Increment on a session reconnect, including those without a browser online event. */
  revision: number;
  /** Hand the original selection back to the plan's validating launcher. */
  onStart(activity: LearningActivity): void;
  onArrival(activity: LearningActivity, place: CityPlaceId): void;
}

// A changed plan, venue list or session retires all prior scene callbacks.
export function CityTravelControls(props: Props) {
  const { activity, revision, destination } = props;
  return <Journey key={JSON.stringify([activity.id, activity.step, revision, destination])} {...props} />;
}

function Journey({ activity, title, reason, destination, travel, onStart, onArrival }: Props) {
  const { t } = useT();
  const places = destination.status === "mapped" ? destination.places : [];
  const [index, setIndex] = useState(0);
  const selected = places[index];
  const [status, setStatus] = useState<TripResult["status"] | "walking" | null>(null);
  const [phase, setPhase] = useState<BusPhase>();
  const trips = useRef<ReturnType<typeof createTripLifecycle> | null>(null);
  const arrival = useRef(onArrival);
  useLayoutEffect(() => { arrival.current = onArrival; }, [onArrival]);

  useLayoutEffect(() => {
    setStatus(null);
    if (!travel) return;
    const session = createTripLifecycle((request, report, signal, mode) => {
      setStatus("walking");
      signal.addEventListener("abort", () => setStatus(null), { once: true });
      setPhase(mode === "bus" ? "toStop" : undefined);
      if (mode === "bus" && travel.ride) travel.ride(request, report, signal, setPhase);
      else travel.walk(request, report, signal);
    }, result => {
      setStatus(result.status);
      if (result.status === "arrived") arrival.current(activity, result.destination);
    });
    trips.current = session;
    return () => {
      trips.current = null;
      session.dispose();
    };
  }, [travel]); // The keyed parent owns the selection's lifetime.

  // Sample the route from Koda's current position. Pauses and detours change the ETA.
  const [, refresh] = useState(0);
  useEffect(() => {
    if (status !== "walking" || phase) return;
    const timer = window.setInterval(() => refresh(n => n + 1), 1000);
    return () => window.clearInterval(timer);
  }, [status, phase]);
  const riding = status === "walking" && phase;
  const seconds = !riding && selected && travel && status !== "blocked" ? travel.seconds(selected) : null;
  return <>
    {status === "walking" && !phase && <p className="sr-only" role="status">{t("world.city.walking")}</p>}
    <TravelControls title={title} reason={reason} minutes={activity.minutes} destination={destination}
      selected={selected} walkSeconds={seconds} tripStatus={status}
      busPhase={riding || undefined}
      onBus={travel?.ride ? place => trips.current?.start(place, "bus") : undefined}
      onWalk={place => trips.current?.start(place)}
      onStartHere={() => { trips.current?.cancel(); onStart(activity); }}
      onChangeVenue={() => {
        trips.current?.cancel();
        setStatus(null);
        setIndex((index + 1) % places.length);
      }}
    />
  </>;
}
