import { UIButton } from "../../../components/ui";
import { useEffect, useState } from "react";
import { SkillRound, useSkillRound, playCopy } from "../../kit";
import type { ActivityProps } from "../../types";
import { Board } from "../CubePlay";
import { Machine } from "../Machine";
import { machinePuzzle } from "../solver";
import { useSolution } from "../internal/useSolution";
import { describeMove, showSeconds } from "../internal/notation";
import { tCube } from "../internal/i18n";

type Setup = { mode?: "free" | "speed" | "race"; depth?: number; questionsPerRound?: number };

export function Challenge({params,koda,lesson,onComplete}: ActivityProps<Setup & {question?:Setup}>) {
  const {mode = "free",depth = 25,questionsPerRound:total = 1} = {...params,...params.question};
  const free = mode === "free";
  const event = mode + "-" + depth;
  const pace = Math.max(250, koda.config.get<number>("raceTurnMs",1500));
  const prompt = tCube(`prompt.${mode}`);
  const round = useSkillRound({
    koda, onComplete, intro: free ? playCopy(params).audioPrompt : undefined, levelNumber:lesson?.levelNumber ?? 1, totalQuestions:total,
    nextQuestion(index) {
      const moves = machinePuzzle(depth);
      return {id:`${event}-${index}-`+moves.join("_"), moves, prompt, taskKind:"cube_"+mode, expected:"6",itemCount:6};
    },
  });
  const {moves} = round.question as typeof round.question & {moves:number[]};
  return <SkillRound compactPrompt koda={koda} lesson={lesson} fallbackTitle="Cube Academy" round={round}
    totalQuestions={total} prompt={prompt} hints={[]} onExit={() => koda.ui.exit()} iconName="Box" iconTone="indigo">
    <Attempt key={round.question.id} {...{moves,mode,koda,event,pace}} locked={!!round.feedback}
      helped={() => round.useSupport("walkthrough",1)}
      complete={(title,message) => round.submit({correct:true, given:"6", expected:"6",title,message})}/>
  </SkillRound>;
}

function Attempt({moves,mode,koda,event,pace,locked,helped,complete}: {
  moves:number[]; mode:Setup["mode"]; koda:ActivityProps["koda"]; event:string; pace:number;
  locked:boolean; helped():void; complete(title:string,message:string):void;
}) {
  const race = mode === "race";
  const free = mode === "free";
  const answer = useSolution(race ? moves : null);
  const [start,setStart] = useState<number>();
  const [elapsed,setElapsed] = useState(0);
  const [history,saveMoves] = useState<number[]>([]);
  const [help,setHelp] = useState<number[]>();
  const [guideFrom, setGuideFrom] = useState<number[] | null>(null);
  const guide = useSolution(guideFrom);
  const unchanged = guideFrom?.every((m,i) => i < moves.length || history[i-moves.length] === m);
  const offset = moves.length + history.length - (guideFrom?.length ?? 0);
  const aligned = guideFrom && unchanged && guide && history.slice(guideFrom.length-moves.length).every((m,i) => guide.path[i] === m);
  const hint = aligned && guide ? guide.path[offset] : undefined;
  const [best] = useState(() => koda.personalBests?.read(event));
  const path = answer?.path ?? [];
  const step = Math.min(path.length, Math.floor(elapsed/pace));
  useEffect(() => {
    if (start === undefined || locked) return;
    const id = window.setInterval(() => setElapsed(performance.now()-start), 80);
    return () => window.clearInterval(id);
  },[start,locked]);

  function finish() {
    if (free) { complete(tCube("solved.title.cube"), tCube("solved.message.cube")); return; }
    if (start === undefined) return;
    const ms = performance.now()-start;
    setElapsed(ms);
    const record = koda.personalBests?.record(event,ms);
    const rival = path.length*pace;
    const title = !race ? tCube("solved.title.cube") : ms < rival ? tCube("solved.beat") : tCube("solved.finished");
    complete(title, [tCube("solved.you", { time: showSeconds(ms) }), race && tCube("solved.machine", { time: showSeconds(rival) }),
      record && tCube("solved.best")].filter(Boolean).join(" · "));
  }

  return <div className="mx-auto w-full max-w-md text-center text-ink">
    {!free && <div className="cube-clock mb-2 rounded-2xl bg-surface-muted p-2 text-ink">
      <div className="flex items-center justify-around gap-2">
        <strong className="text-xl tabular-nums">{showSeconds(elapsed)}</strong>
        <span className="text-sm">{best ? tCube("clock.best", { time: showSeconds(best) }) : tCube("clock.first")}</span>
        {start === undefined && <UIButton size="sm" type="button" disabled={race && !answer}
          onClick={() => setStart(performance.now())}>{race && !answer ? tCube("clock.preparing") : race ? tCube("clock.startRace") : tCube("clock.startTimer")}</UIButton>}
      </div>
      {race && answer === null && <p role="alert">{tCube("clock.failed")}</p>}
      {race && answer && <>
        <progress className="w-full accent-indigo-600" aria-label={tCube("clock.turns")} value={step} max={path.length}/>
        <p className="text-sm">{tCube("clock.progress", { n: step, total: path.length, state: step === path.length ? tCube("clock.finished") :
          start === undefined ? tCube("clock.perTurn", { time: showSeconds(pace) }) : describeMove(path[step]) })}</p>
      </>}
    </div>}
    {guideFrom && !locked && <p aria-live="polite" className="mb-2 rounded-xl bg-surface-muted p-2 text-sm font-bold text-ink">
      {guide === undefined ? tCube("guide.finding") : guide === null ? tCube("guide.failed") :
        hint ? tCube("guide.step", { n: offset+1, total: guide.path.length, move: describeMove(hint) }) : tCube("guide.lost")}
    </p>}
    <Board demo="challenge" moves={moves} locked={locked || (!free && start === undefined)}
      koda={koda} nextMove={hint} finish={finish} onHistory={saveMoves}/>
    {free && koda.config.isEnabled("machine_demo",true) && <div className="cube-clock mt-2 flex justify-center gap-2">
      <UIButton size="sm" type="button" disabled={locked} onClick={() => { if (!hint) helped(); setGuideFrom(hint ? null : [...moves,...history]); }}>
        {tCube(hint ? "guide.hide" : guideFrom ? "guide.fresh" : "guide.show")}
      </UIButton>
      <UIButton size="sm" variant="secondary" type="button" disabled={locked} onClick={() => { helped(); setHelp([...moves,...history]); }}>{tCube("machine.watch")}</UIButton>
    </div>}
    {help && <Machine startMoves={help} close={() => setHelp(undefined)}/>}
  </div>;
}
