import type { BusPhase } from "../cityScene";
import { Bus, BookOpen, Footprints, MapPin, Play, Repeat2 } from "lucide-react";
import { useId } from "react";
import { useT } from "../../../lib/i18n";
import { GlassButton } from "../../../skills/kit/world3d/ui/GlassButton";
import { CITY_ACTIVITIES, type CityPlaceId } from "../activities";
import type { ActivityCardProps, TripResult } from "./types";

export interface TravelControlsProps extends Pick<ActivityCardProps, "title" | "minutes" | "destination"> {
  /** Estimate for the selected venue. Null means no walk is available. */
  walkSeconds: number | null;
  tripStatus?: TripResult["status"] | "walking" | null;
  selected?: CityPlaceId;
  busPhase?: BusPhase;
  onBus?: (place: CityPlaceId) => void;
  onWalk: (place: CityPlaceId) => void;
  onStartHere: () => void;
  onChangeVenue: () => void;
  /** Why this step, under the title (SC9-01). */
  reason?: string;
}

const focus = "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violet-800";

/** Only the caller changes the selection, starts the activity or moves the actor. */
export function TravelControls({
  title, minutes, destination, selected, walkSeconds, tripStatus, busPhase, onBus, onWalk, onStartHere, onChangeVenue, reason,
}: TravelControlsProps) {
  const { t } = useT();
  const heading = useId();
  const places: readonly CityPlaceId[] = destination.status === "mapped" ? destination.places : [];
  const place = selected ?? places[0];
  const eligible = place && places.includes(place);
  const label = eligible ? t(CITY_ACTIVITIES[place].label) : null;
  const canWalk = eligible && walkSeconds !== null && Number.isFinite(walkSeconds) && walkSeconds >= 0;

  const arrived = tripStatus === "arrived";
  const walking = tripStatus === "walking";
  const showWalk = canWalk && !walking && !arrived;
  return (
    <section data-travel-actions={arrived || (showWalk && !!onBus) || undefined} data-walking={walking || undefined} aria-labelledby={heading} className="min-w-0 space-y-3 text-slate-900 [overflow-wrap:anywhere]">
      <h2 id={heading} className={walking ? "text-base font-black" : "text-xl font-black leading-snug"}>{title}</h2>
      {!arrived && !busPhase && reason && destination.status !== "unavailable" && <p className="text-sm font-medium leading-relaxed text-slate-600">{reason}</p>}
      {destination.status === "unavailable" ? (
        <p role="status">{t("world.city.travel.unavailable")}</p>
      ) : (
        <>
          <div aria-live={walking ? "off" : "polite"} className="space-y-2 text-sm font-bold">
            {!arrived && label && <p className="flex items-center gap-1 text-violet-800">
              <MapPin aria-hidden className="size-4 shrink-0" />{label}
            </p>}
            {!busPhase && <div className="flex flex-wrap gap-2">
              {/* Reduced motion moves Koda at once: no "0 sec" chip. */}
              {(showWalk || walking) && walkSeconds !== null && walkSeconds > 0 && <span className="inline-flex items-center gap-1 rounded-xl bg-violet-100 px-2 py-1 text-violet-900">
                <Footprints aria-hidden className="size-4 shrink-0" />
                {t(walking ? "world.city.travel.remaining" : "world.city.travel.walking", { count: Math.ceil(walkSeconds) })}
              </span>}
              <span className="inline-flex items-center gap-1 rounded-xl bg-teal-100 px-2 py-1 text-teal-900">
                <BookOpen aria-hidden className="size-4 shrink-0" />
                {t("world.city.travel.study", { count: minutes })}
              </span>
            </div>}
            {busPhase && <p role="status" className="flex items-center gap-2 rounded-xl bg-amber-100 px-3 py-2 text-amber-950">
              {busPhase === "toStop" || busPhase === "toDoor" ? <Footprints aria-hidden className="size-4 shrink-0" /> : <Bus aria-hidden className="size-4 shrink-0" />}
              {t(`world.city.travel.${busPhase}`)}
            </p>}
            {arrived && label && <p role="status">{t("world.city.travel.arrived", { place: label })}</p>}
            {destination.status === "mapped" && !canWalk && tripStatus !== "arrived" && tripStatus !== "walking" && <p>{t("world.city.travel.blocked")}</p>}
          </div>
          <div className="grid min-w-0 gap-2">
            {showWalk && label && <GlassButton primary wide big className={focus} icon={<Footprints />} onClick={() => onWalk(place)}>
              {t("world.city.travel.walk", { place: label })}
            </GlassButton>}
            {showWalk && label && onBus && <GlassButton wide className={focus} icon={<Bus />} onClick={() => onBus(place)}>
              {t("world.city.travel.bus", { place: label })}
            </GlassButton>}
            <div className="flex flex-wrap gap-2 [&>button]:grow">
              <GlassButton primary={!showWalk} big={!walking} className={focus} icon={<Play />} onClick={() => onStartHere()}>
                {t("world.city.travel.start")}
              </GlassButton>
              {places.some(id => id !== place) && <GlassButton quiet className={focus} icon={<Repeat2 />} onClick={() => onChangeVenue()}>
                {t("world.city.travel.change")}
              </GlassButton>}
            </div>
          </div>
        </>
      )}
    </section>
  );
}
