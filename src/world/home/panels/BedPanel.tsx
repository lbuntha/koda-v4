import { useEffect, useRef, useState } from "react";
import { Moon, Sun } from "lucide-react";
import { useT } from "../../../lib/i18n";

/**
 * Bedtime: Koda climbs into bed and sleeps, the room goes dark but for the
 * desk lamp; "Wake up" brings the morning back. Closing the panel wakes Koda.
 */
export function BedPanel({ onSleep }: { onSleep(on: boolean): void }) {
  const { t } = useT();
  const [asleep, setAsleep] = useState(false);
  const sleep = useRef(onSleep);
  sleep.current = onSleep;
  useEffect(() => {
    sleep.current(asleep);
  }, [asleep]);
  useEffect(() => () => sleep.current(false), []);
  return (
    <div className="flex flex-col items-start gap-3 p-1">
      <p className="text-sm font-semibold text-slate-700">{asleep ? t("world.home.bed.sleeping") : t("world.home.bed.note")}</p>
      <button
        type="button"
        onClick={() => setAsleep((on) => !on)}
        className={`flex min-h-11 items-center gap-2 rounded-full px-5 text-sm font-bold text-white shadow-md active:scale-95 ${asleep ? "bg-sky-600" : "bg-indigo-700"}`}
      >
        {asleep ? <Sun className="size-4" aria-hidden /> : <Moon className="size-4" aria-hidden />}
        {asleep ? t("world.home.bed.wake") : t("world.home.bed.sleep")}
      </button>
    </div>
  );
}
