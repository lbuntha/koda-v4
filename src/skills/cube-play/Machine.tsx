import { UIButton, UIModal } from "../../components/ui";
import { useEffect, useState } from "react";
import { machinePuzzle } from "./solver";
import { useSolution } from "./internal/useSolution";
import { Board } from "./CubePlay";
import { describeMove, showSeconds } from "./internal/notation";
import { tCube } from "./internal/i18n";

type Run = { path: number[]; searchMs: number; step: number; started: number; elapsed?: number };

export function Machine({ close, startMoves }: { close(): void; startMoves?: number[] }) {
  const [moves, setMoves] = useState(() => startMoves ?? machinePuzzle());
  const [request,setRequest] = useState<number[] | null>(null);
  const answer = useSolution(request);
  const pending = request && answer === undefined;
  useEffect(() => {
    if (answer) {
      setRun({...answer, started:performance.now(), step:0});
      setRequest(null);
    }
  },[answer]);
  const [run, setRun] = useState<Run>();
  const [trial, setTrial] = useState<"off" | "playing" | "won">("off");
  const [slow, setSlow] = useState(false);
  const playing = run && run.elapsed === undefined;
  const delay = slow ? 950 : 260;
  useEffect(() => {
    if (!run || !playing) return;
    const timer = window.setTimeout(() => {
      setRun(run.step < run.path.length
        ? { ...run, step: run.step + 1 }
        : { ...run, elapsed: performance.now() - run.started });
    }, run.step === 0 ? 0 : delay);
    return () => window.clearTimeout(timer);
  }, [run, playing, delay]);

  function start() {
    if (run) setRun({...run, step:0, started:performance.now(), elapsed:undefined});
    else setRequest([...moves]);
  }
  const move = run?.path[run.step-1];
  return <UIModal isOpen title={tCube("machine.title")} onClose={close} maxWidth="max-w-md" tone="plain">
    <div className="cube-demo cube-machine" data-slow={slow}>
    <p>{trial === "won" ? tCube("machine.won") : trial === "playing" ? tCube("machine.yours") :
      pending ? tCube("machine.preparing") : answer === null ? tCube("machine.failed") :
      moves.length !== 6 ? tCube("machine.fullCube") : tCube("machine.sixTurns")}</p>
    <Board key={trial === "off" ? moves.join() : "trial"} moves={moves}
      demo={trial === "off" ? "machine" : "trial"} locked={trial !== "playing"}
      playback={trial === "off" && run ? run.path.slice(0,run.step) : undefined}
      finish={() => setTrial("won")}/>
    {trial === "off" && <>
      {run && <div className="my-2 rounded-xl bg-surface-muted p-2 tabular-nums">
        <strong>{tCube("machine.search", { ms: run.searchMs.toFixed(1), turns: tCube("turns", { count: run.path.length }) })}</strong>
        <p aria-live="polite">{run.elapsed !== undefined ? tCube("machine.playback", { time: showSeconds(run.elapsed) }) :
          move ? `${run.step}/${run.path.length} · ${describeMove(move)}` : tCube("machine.ready")}</p>
      </div>}
      <div className="flex justify-center gap-2">
        <UIButton size="sm" type="button" disabled={!!playing || !!pending} onClick={start}>{playing ? tCube("machine.solving") : run ? tCube("machine.replay") : tCube("machine.start")}</UIButton>
        <UIButton size="sm" variant="secondary" type="button" disabled={!!playing || !!pending} aria-pressed={slow} onClick={() => setSlow(!slow)}>{tCube("machine.slow")}</UIButton>
      </div>
    </>}
    <div className="mt-2 flex justify-center gap-2">
      <UIButton size="sm" variant="secondary" type="button" disabled={!!playing || !!pending} onClick={() => {
        setRequest(null); setMoves(machinePuzzle(moves.length > 6 ? 25 : 6)); setRun(undefined); setTrial("off");
      }}>{tCube("machine.fresh")}</UIButton>
      {trial === "off" && <UIButton size="sm" variant="secondary" type="button" disabled={!!playing || !!pending} onClick={() => {
        setRequest(null); setMoves(machinePuzzle(moves.length > 6 ? 6 : 25)); setRun(undefined);
      }}>{moves.length > 6 ? tCube("machine.short") : tCube("machine.full")}</UIButton>}
      {trial === "off" && <UIButton size="sm" variant="secondary" type="button" disabled={!!playing || !!pending} onClick={() => setTrial("playing")}>{tCube("machine.tryCube")}</UIButton>}
      {trial !== "off" && <UIButton size="sm" variant="secondary" type="button" onClick={() => setTrial("off")}>{tCube("machine.show")}</UIButton>}
    </div>
    </div>
  </UIModal>;
}
