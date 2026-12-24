import { Rabbit } from "lucide-react";
import { ScooterIcon } from "./ScooterIcon";
import { useCallback, useEffect, useRef, useState } from "react";
import { useT } from "../../../../lib/i18n";
import { playSound } from "../../../../utils/audio";
import type { Speech3D } from "../effects/speech";

/** How long Koda says "Let's run!". */
const SAY_MS = 1600;
/** Koda keeps the scooter through a visit to a shop or the house, until the app is opened again. */
let keptScooter = false;

interface RunScene {
  setRunning(on: boolean): void;
  /** Only where Koda may ride: out in the City. */
  setRiding?(on: boolean): void;
  tapKoda?(): boolean | void;
}

/**
 * Walk or run. The child taps Koda (World3D's onPick("koda") → `toggleRun`) or
 * the small rabbit button; Koda hops, says which (`runSpeech`, for World3D's
 * `speech`) and changes pace. Keeps the pace while panels open or the
 * character changes.
 */
export function useRunMode() {
  const { t } = useT();
  const [running, setRunning] = useState(false);
  /** Counts the changes, so the same words can pop again; null = quiet. */
  const [said, setSaid] = useState<number | null>(null);
  const turns = useRef(0);
  const active = useRef(false);
  const [riding, setRiding] = useState(keptScooter);
  const scene = useRef<RunScene | null>(null);
  const hush = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  useEffect(() => () => clearTimeout(hush.current), []);
  const bindRun = useCallback((handle: RunScene) => {
    scene.current = handle;
    if (active.current) handle.setRunning(true);
    if (keptScooter) handle.setRiding?.(true);
  }, []);
  const go = useCallback((run: boolean, ride: boolean) => {
    active.current = run;
    keptScooter = ride;
    scene.current?.setRunning(run);
    scene.current?.setRiding?.(ride);
    setRunning(run);
    setRiding(ride);
    setSaid((turns.current += 1));
    playSound("hop");
    clearTimeout(hush.current);
    hush.current = setTimeout(() => setSaid(null), SAY_MS);
  }, []);
  /* Off the scooter first: a tap on a riding Koda is on foot again. */
  const toggleRun = useCallback(() => go(!active.current && !(keptScooter && scene.current?.setRiding), false), [go]);
  const toggleRide = useCallback(() => go(false, !keptScooter), [go]);
  const runSpeech: Speech3D | null = said === null ? null : { key: `run-${said}`, tone: "say", text: t(riding ? "world.letsRide" : running ? "world.letsRun" : "world.letsWalk") };
  const runButton = (
    <button type="button" aria-label={t("world.run")} aria-pressed={running}
      onClick={() => {
        scene.current?.tapKoda?.();
        toggleRun();
      }}
      className={`koda-press grid size-11 place-items-center rounded-full motion-reduce:hidden ${running ? "bg-violet-700 text-white shadow-md ring-2 ring-white/60" : "koda-glass text-violet-800"}`}>
      <Rabbit className="size-5" aria-hidden />
    </button>
  );
  /* Not shown yet: the City shows it once a child owns a scooter from the Shop (docs/KODA_HOUSE_PLAN.md, H5). */
  const rideButton = (
    <button type="button" aria-label={t("world.scooter")} aria-pressed={riding} onClick={toggleRide}
      className={`koda-press grid size-11 place-items-center rounded-full motion-reduce:hidden ${riding ? "bg-violet-700 text-white shadow-md ring-2 ring-white/60" : "koda-glass text-violet-800"}`}>
      <ScooterIcon className="size-6" />
    </button>
  );
  return { bindRun, runButton, rideButton, toggleRun, runSpeech };
}
