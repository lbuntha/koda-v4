import { useEffect, useRef, useState } from "react";
import { Moon, Sun } from "lucide-react";
import { useT } from "../../lib/i18n";
import { GlassButton } from "../../skills/kit/world3d/ui/GlassButton";
import { GLASS_TEXT } from "../../skills/kit/world3d/ui/glass";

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
    <div className="flex flex-col gap-4">
      <p role="status" className={GLASS_TEXT}>{asleep ? t("world.home.bed.sleeping") : t("world.home.bed.note")}</p>
      <GlassButton primary wide big onClick={() => setAsleep((on) => !on)} icon={asleep ? <Sun /> : <Moon />}>
        {asleep ? t("world.home.bed.wake") : t("world.home.bed.sleep")}
      </GlassButton>
    </div>
  );
}
