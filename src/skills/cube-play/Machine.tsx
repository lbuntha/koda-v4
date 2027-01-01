import { UIButton, UIModal } from "../../components/ui";
import { useEffect, useState } from "react";
import { useSolution } from "./internal/useSolution";
import { Board } from "./CubePlay";
import type { Look } from "./internal/tricks";
import { describeMove } from "./internal/notation";
import { tCube } from "./internal/i18n";

/**
 * The machine solves the child's own cube, as it stands now, on a copy.
 * With `path` it plays the turns the lesson teaches; without it, its own short answer.
 */
export function Machine({ close, moves, path, view }: { close(): void; moves: number[]; path?: number[]; view?: Look }) {
  const [wanted] = useState(() => path ? null : moves);
  const answer = useSolution(wanted);
  const route = path ?? answer?.path;
  const [step, setStep] = useState<number>();
  const [playing, setPlaying] = useState(false);
  const [slow, setSlow] = useState(true);
  const done = !!route && step === route.length;
  useEffect(() => {
    if (!route || !playing) return;
    if (done) { setPlaying(false); return; }
    const timer = window.setTimeout(() => setStep((n) => (n ?? 0) + 1), slow ? 950 : 260);
    return () => window.clearTimeout(timer);
  }, [route, playing, done, step, slow]);

  return <UIModal isOpen title={tCube("machine.title")} onClose={close} maxWidth="max-w-md" tone="plain">
    <div className="cube-demo cube-machine" data-slow={slow}>
    <p>{answer === null && !path ? tCube("machine.failed") : !route ? tCube("machine.preparing") : done ? tCube("machine.turn") : tCube("machine.yours")}</p>
    <Board moves={moves} demo="machine" locked from={view} playback={route && step !== undefined ? route.slice(0, step) : undefined} finish={() => {}}/>
    {route && <p aria-live="polite" className="my-2 rounded-xl bg-surface-muted p-2 font-bold tabular-nums">
      {step ? `${step}/${route.length} · ${describeMove(route[step - 1])}` : tCube("turns", { count: route.length })}
    </p>}
    <div className="flex justify-center gap-2">
      {done && <UIButton size="sm" type="button" onClick={close}>{tCube("machine.mine")}</UIButton>}
      <UIButton size="sm" variant={done ? "secondary" : undefined} type="button" disabled={!route || playing} onClick={() => { setStep(0); setPlaying(true); }}>
        {playing ? tCube("machine.solving") : done ? tCube("machine.replay") : tCube("machine.start")}</UIButton>
      <UIButton size="sm" variant="secondary" type="button" aria-pressed={slow} onClick={() => setSlow(!slow)}>{tCube("machine.slow")}</UIButton>
    </div>
    </div>
  </UIModal>;
}
