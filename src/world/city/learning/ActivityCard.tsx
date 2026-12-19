import { Clock3, MapPin, Play } from "lucide-react";
import { useId } from "react";
import { useT } from "../../../lib/i18n";
import { GlassButton } from "../../../skills/kit/world3d/ui/GlassButton";
import { CITY_ACTIVITIES } from "../activities";
import type { ActivityCardProps } from "./types";

const focusRing = "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violet-800";

/**
 * The next step, read top to bottom: what it is, where and how long, why, then
 * one big Start. It sits straight on the glass panel (no card inside a card).
 * The parent owns selection and launch; this only reports the learner's choice.
 */
export function ActivityCard({ title, reason, minutes, destination, onAction }: ActivityCardProps) {
  const { t } = useT();
  const heading = useId();
  const available = destination.status !== "unavailable";
  const places = destination.status === "mapped" ? destination.places : [];

  return (
    <section aria-labelledby={heading} className="w-full min-w-0 px-1 text-slate-900 [overflow-wrap:anywhere]">
      <h2 id={heading} className="text-xl font-black leading-snug">{title}</h2>
      {available && (
        <p className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-sm font-bold">
          {places.map(place => (
            <span key={place} className="inline-flex items-center gap-1 text-violet-800">
              <MapPin aria-hidden className="size-4 shrink-0" />
              <span>{t(CITY_ACTIVITIES[place].label)}</span>
            </span>
          ))}
          <span className="inline-flex items-center gap-1 text-slate-600">
            <Clock3 aria-hidden className="size-4 shrink-0" />
            <span>{t("routine.estimate", { count: minutes })}</span>
          </span>
        </p>
      )}
      <p className="mt-2 text-sm font-medium leading-relaxed text-slate-600">
        {available ? reason : t("world.city.activity.unavailable")}
      </p>
      <div className="mt-4">
        {available && (
          <GlassButton primary wide big className={focusRing} icon={<Play className="fill-current" />} onClick={() => onAction("start")}>
            {t("world.city.activity.start")}
          </GlassButton>
        )}
        <div className="mt-1 grid grid-cols-2 gap-1">
          <GlassButton quiet className={focusRing} onClick={() => onAction("later")}>
            {t("world.city.activity.later")}
          </GlassButton>
          <GlassButton quiet className={focusRing} onClick={() => onAction("choose-another")}>
            {t("world.city.activity.chooseAnother")}
          </GlassButton>
        </div>
      </div>
    </section>
  );
}
