import { Rabbit } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { useT } from "../../../../lib/i18n";
import { playSound } from "../../../../utils/audio";
import type { Speech3D } from "../effects/speech";

/** How long Koda says "Let's run!". */
const SAY_MS = 1600;

interface RunScene {
  setRunning(on: boolean): void;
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
  const scene = useRef<RunScene | null>(null);
  const hush = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  useEffect(() => () => clearTimeout(hush.current), []);
  const bindRun = useCallback((handle: RunScene) => {
    scene.current = handle;
    if (active.current) handle.setRunning(true);
  }, []);
  const toggleRun = useCallback(() => {
    active.current = !active.current;
    scene.current?.setRunning(active.current);
    setRunning(active.current);
    setSaid((turns.current += 1));
    playSound("hop");
    clearTimeout(hush.current);
    hush.current = setTimeout(() => setSaid(null), SAY_MS);
  }, []);
  const runSpeech: Speech3D | null = said === null ? null : { key: `run-${said}`, tone: "say", text: t(running ? "world.letsRun" : "world.letsWalk") };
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
  return { bindRun, runButton, toggleRun, runSpeech };
}
