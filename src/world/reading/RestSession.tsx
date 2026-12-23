import { useCallback, useEffect, useState } from "react";
import { BookOpen, Clock3, Music2 } from "lucide-react";
import type { useCalmSound } from "../../lib/calmSounds";
import { formatNumber, useT } from "../../lib/i18n";
import { breathAt, BREATH_SECONDS } from "../../skills/kit/world3d/motion/breath";
import { GlassBreath } from "../../skills/kit/world3d/ui/GlassBreath";
import { GlassButton } from "../../skills/kit/world3d/ui/GlassButton";
import { GlassPanel } from "../../skills/kit/world3d/ui/GlassPanel";
import { clockText, readFor } from "./stopwatch";
import { useStayAwake } from "./useStayAwake";
import { useStopwatch } from "./useStopwatch";

export type RestKind = "breathe" | "listen";

const BREATHS = 6;
/** Minutes each rest lasts, at most. */
export const REST_MINUTES: Record<RestKind, number> = { breathe: (BREATHS * BREATH_SECONDS) / 60, listen: 3 };

/**
 * SC15-04 · A little rest in the Reading Room: six slow breaths with Koda, or
 * up to three minutes of just listening. Koda breathes in the chair with the
 * same breath as the ring here. It ends by itself with "Ready to read?", can
 * be left at any moment, and pays nothing.
 */
export function RestSession({ kind, calm, covered, onBreath, onSound, onRead, onExit }: {
  kind: RestKind;
  calm: ReturnType<typeof useCalmSound>;
  /** Another card is open: the rest goes on, unseen. */
  covered: boolean;
  /** Hands the room the breath to follow (0 empty … 1 full); null when the rest is over. */
  onBreath(fullness: (() => number) | null): void;
  onSound(): void;
  onRead(): void;
  onExit(): void;
}) {
  const { t, language } = useT();
  const watch = useStopwatch();
  const length = REST_MINUTES[kind] * 60;
  const rested = useCallback(() => readFor(watch.current, Date.now()) / 1000, [watch]);
  const fullness = useCallback(() => breathAt(rested()).fullness, [rested]);
  const [seconds, setSeconds] = useState(0);
  const over = seconds >= length;
  useStayAwake(!over);

  useEffect(() => {
    if (over) return;
    const timer = window.setInterval(() => setSeconds(rested()), 250);
    return () => window.clearInterval(timer);
  }, [over, rested]);
  useEffect(() => {
    onBreath(over ? null : fullness);
    return () => onBreath(null);
  }, [over, fullness, onBreath]);

  if (covered) return null;
  const n = (value: number) => formatNumber(value, language);

  if (over) {
    return (
      <GlassPanel key="over" title={t("world.reading.readyToRead")} closeLabel={t("world.reading.stayHere")} onClose={onExit}>
        <div className="space-y-3">
          <p className="pl-1 text-sm font-semibold text-slate-700">{t("world.reading.goodRest")}</p>
          <div className="flex gap-2">
            <GlassButton primary big className="flex-1" icon={<BookOpen />} onClick={onRead}>{t("library.read")}</GlassButton>
            <GlassButton big className="flex-1" onClick={onExit}>{t("world.reading.stayHere")}</GlassButton>
          </div>
        </div>
      </GlassPanel>
    );
  }

  const breath = breathAt(seconds);
  const silent = !calm.allowed || calm.sound === "off";
  return (
    <GlassPanel key="rest" title={t(`world.reading.${kind}`)} closeLabel={t("world.reading.stopRest")} onClose={onExit}>
      {kind === "breathe" ? (
        <div className="flex items-center gap-4 pb-1 pl-1">
          <GlassBreath fullness={fullness} />
          <div className="min-w-0 flex-1">
            <p aria-live="polite" className="text-xl font-black leading-snug text-ink">{t(breath.part === "in" ? "world.reading.breatheIn" : "world.reading.breatheOut")}</p>
            <div role="img" aria-label={t("world.reading.breathOf", { n: n(breath.index + 1), total: n(BREATHS) })} className="mt-2.5 flex gap-1.5">
              {Array.from({ length: BREATHS }, (_, i) => <span key={i} className={`size-2.5 rounded-full ${i <= breath.index ? "bg-violet-600" : "bg-violet-300/70"}`} />)}
            </div>
          </div>
        </div>
      ) : (
        <div className="space-y-3">
          <div className="flex items-center justify-between gap-3 pl-1">
            <p className="min-w-0 text-base font-bold leading-snug text-ink">{t(silent ? "world.reading.noSoundNow" : "world.reading.closeEyes")}</p>
            <Remaining seconds={Math.ceil(length - seconds)} />
          </div>
          {silent && (calm.allowed
            ? <GlassButton wide icon={<Music2 />} onClick={onSound}>{t("world.reading.chooseSound")}</GlassButton>
            : <GlassButton wide icon={<Music2 />} onClick={calm.turnOn}>{t("world.reading.turnOn")}</GlassButton>)}
        </div>
      )}
    </GlassPanel>
  );
}

function Remaining({ seconds }: { seconds: number }) {
  const { t, language } = useT();
  const time = clockText(seconds, (value) => formatNumber(value, language));
  return (
    <span role="timer" aria-live="off" aria-label={t("world.reading.clock", { time })} className="inline-flex shrink-0 items-center gap-1.5 text-sm font-bold tabular-nums text-slate-700">
      <Clock3 className="size-4" aria-hidden />{time}
    </span>
  );
}
