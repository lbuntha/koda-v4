import { Clock3, MapPin, Play } from "lucide-react";
import { useId } from "react";
import { useT } from "../../../lib/i18n";
import { GlassButton } from "../../../skills/kit/world3d/ui/GlassButton";
import { CITY_ACTIVITIES } from "../activities";
import type { ActivityCardProps } from "./types";

const buttonStyle = "min-w-0 py-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violet-800";

/** The parent owns selection and launch. This card only reports the learner's choice. */
export function ActivityCard({ title, reason, minutes, destination, onAction }: ActivityCardProps) {
  const { t } = useT();
  const heading = useId();
  const available = destination.status !== "unavailable";

  return (
    <section aria-labelledby={heading} className="koda-glass-strong w-full min-w-0 max-w-md rounded-3xl p-4 text-slate-900 [overflow-wrap:anywhere]">
      {available && (
        <div className="flex flex-wrap items-center gap-2 text-sm font-bold">
          {destination.status === "mapped" && destination.places.map(place => (
            <span key={place} className="inline-flex min-w-0 items-center gap-1.5 rounded-full bg-violet-100 px-3 py-1.5 text-violet-900">
              <MapPin aria-hidden className="size-4 shrink-0" />
              {t(CITY_ACTIVITIES[place].label)}
            </span>
          ))}
          <span className="inline-flex items-center gap-1.5 text-slate-700">
            <Clock3 aria-hidden className="size-4 shrink-0" />
            {t("routine.estimate", { count: minutes })}
          </span>
        </div>
      )}
      <h2 id={heading} className="mt-2 text-xl font-black leading-relaxed">{title}</h2>
      <p className="mt-1 text-sm font-semibold leading-relaxed text-slate-700">
        {available ? reason : t("world.city.activity.unavailable")}
      </p>
      <div className="mt-4 flex flex-wrap gap-2">
        {available && (
          <GlassButton primary wide big className={buttonStyle} icon={<Play className="fill-current" />} onClick={() => onAction("start")}>
            {t("world.city.activity.start")}
          </GlassButton>
        )}
        <GlassButton className={`${buttonStyle} grow`} onClick={() => onAction("later")}>
          {t("world.city.activity.later")}
        </GlassButton>
        <GlassButton className={`${buttonStyle} grow`} onClick={() => onAction("choose-another")}>
          {t("world.city.activity.chooseAnother")}
        </GlassButton>
      </div>
    </section>
  );
}
