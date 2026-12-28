import { UIButton, UIModal } from "../../components/ui";
import { drill } from "./internal/techniques";
import { describeMove } from "./internal/notation";
import { tCube } from "./internal/i18n";
import { Machine } from "./Machine";
import { Bot, CircleHelp, Lightbulb, RotateCcw, RotateCw, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import type { ActivityProps, KodaSDK } from "../types";
import { SkillRound, useSkillRound, isPractice, composeHints, guideSetup, useGuide, playCopy, TOGETHER_RING } from "../kit";
import { axis, colours, face, inLayer, matched, names, scramble, side, solved, swipe, turn } from "./cube";
import "./cube.css";

type Setup = { technique?: number; mixed?: number[]; depth?: number; questionsPerRound?: number; practice?: boolean };
const home = { pitch: -26, yaw: -34 };
const views = [
  { pitch: -18, yaw: -70 }, { pitch: -18, yaw: 70 },
  { pitch: 65, yaw: -20 }, { pitch: -65, yaw: -20 },
  { pitch: -18, yaw: -20 }, { pitch: -18, yaw: 160 },
];
const rotations = ["Y(90deg)", "Y(-90deg)", "X(-90deg)", "X(90deg)", "Y(0deg)", "Y(180deg)"];

export function CubePlay({ params, koda, lesson, onComplete }: ActivityProps<Setup & { question?: Setup }>) {
  const setup = { ...params, ...params.question };
  const practice = isPractice(setup);
  const total = setup.questionsPerRound ?? 3;
  const [history, note] = useState<number[]>([]);
  const [guided, setGuided] = useState(false);
  const [overlay, setOverlay] = useState(false);
  const copy = playCopy(params);
  const prompt = copy.targetObjective ?? tCube("prompt.match");
  const round = useSkillRound({
    koda, onComplete, totalQuestions: total, levelNumber: lesson?.levelNumber ?? 1, resumable: practice,
    intro: practice || setup.technique !== undefined ? undefined : copy.audioPrompt,
    nextQuestion(index) {
      const indexOfDrill = setup.mixed?.[index-1] ?? setup.technique;
      const task = indexOfDrill === undefined ? undefined : drill(indexOfDrill);
      const depth = practice ? [1, 2, 5][(index-1)%3] : setup.depth ?? 1;
      const moves = task?.moves ?? scramble(depth, index);
      return { id: `cube-${index}-${moves.join("_")}`, taskKind: "cube_twist", prompt, expected: "6", itemCount: 6, moves, task };
    },
  });
  const { moves, task } = round.question as typeof round.question & { moves: number[]; task?: ReturnType<typeof drill> };
  const plan = task?.solution ?? moves.slice().reverse().map(m => -m);
  const aligned = history.every((move,i) => move === plan[i]);
  const next = aligned ? plan[history.length] : undefined;
  const hints = practice ? [] : composeHints(copy.kidTip ?? tCube("hint.match"),
    aligned ? tCube("hint.centre") : tCube("hint.undo"),
    next ? tCube("hint.try", { move: describeMove(next) }) : tCube("hint.reset"));
  const cfg = guideSetup(params);
  const guide = useGuide({
    koda, hintPopup:true, setup:cfg, questionId:round.question.id, rungs:hints,
    enabled: !practice && !!cfg.enabled && koda.config.isEnabled("guide_coach",false),
    target: Math.abs(next ?? 0)-1, progress:history.length, done:!!round.feedback,
    paused:overlay || guided || !!round.feedback || !!round.score, useSupport:round.useSupport,
  });
  return <SkillRound compactPrompt koda={koda} lesson={lesson} fallbackTitle="3D Cube Play" round={round}
    totalQuestions={total} prompt={prompt} onExit={() => koda.ui.exit()} iconName="Box" iconTone="cyan"
    hints={hints} guide={practice ? undefined : guide}
    onReadAloud={practice || !koda.config.isEnabled("audio_speech",true) ? undefined : () => {
      round.useSupport("audio_replay");
      void koda.speech.say(copy.audioPrompt ?? prompt,{rate:koda.config.get("speechRate",1)});
    }}>
    <Board
      guideLabel={task && !practice ? tCube(guided ? "guide.hide" : "guide.show") : undefined}
      toggleGuide={() => {
        if (!guided) round.useSupport("walkthrough",1);
        setGuided(!guided);
      }}
      cue={guided && task && !practice ? next ? tCube("guide.step", { n: history.length+1, total: plan.length, move: describeMove(next) }) :
        round.feedback ? tCube("guide.done") : tCube("guide.detour") : undefined}
      nextMove={guided && !practice ? next : undefined}
      demo={practice ? "practice" : undefined} key={round.question.id} moves={moves} locked={!!round.feedback} koda={koda}
      onHistory={h => { note(h); guide.moved(); }} onOverlay={setOverlay}
      finish={() => { note([]); setGuided(false); round.submit({ correct: true, given: "6", expected: "6", title: tCube("solved.title"), message: tCube("solved.message") }); }}/>
  </SkillRound>;
}

function Tutorial({ close, koda }: { close(): void; koda?: KodaSDK }) {
  const [phase, setPhase] = useState<"watch" | "solved" | "try" | "done">("watch");
  useEffect(() => {
    if (phase !== "watch") return;
    const timer = window.setTimeout(() => setPhase("solved"), 1800);
    return () => window.clearTimeout(timer);
  }, [phase]);
  useEffect(() => {
    if (!koda?.config.isEnabled("audio_speech",true)) return;
    void koda.speech.say(tCube(`tutorial.say.${phase}`),{rate:koda.config.get("speechRate",1)});
  }, [phase, koda]);
  const watching = phase === "watch" || phase === "solved";
  return <UIModal isOpen title={tCube("tutorial.title")} onClose={close} maxWidth="max-w-md" tone="plain">
    <div className="cube-demo">
    <p>{tCube("tutorial.about")}</p>
    <p aria-live="polite" className="font-bold">
      {tCube(`tutorial.say.${phase}`)}
    </p>
    <Board key={watching ? "watch" : "try"} moves={[1]} demo={phase} locked={watching || phase==="done"}
      finish={() => setPhase("done")}/>
    <div className="mt-3 flex justify-center gap-3">
      <UIButton size="sm" variant="secondary" type="button" onClick={() => setPhase("watch")}>{tCube("tutorial.replay")}</UIButton>
      <UIButton size="sm" type="button" onClick={() => watching ? setPhase("try") : close()}>
        {tCube(watching ? "tutorial.tryIt" : "tutorial.play")}
      </UIButton>
    </div>
    </div>
  </UIModal>;
}

interface BoardProps {
  moves: number[];
  locked: boolean;
  finish(): void;
  demo?: string;
  playback?: number[];
  koda?: KodaSDK;
  onHistory?(moves: number[]): void;
  onOverlay?(open: boolean): void;
  guideLabel?: string;
  toggleGuide?(): void;
  cue?: string;
  /** The guided turn: its colour glows first, then its arrow. */
  nextMove?: number;
}

export function Board({ moves, locked, finish, demo, playback, koda, onHistory, onOverlay, guideLabel, toggleGuide, cue, nextMove }: BoardProps) {
  const [machine, showMachine] = useState(false);
  const [help, showHelp] = useState(false);
  const watching = demo === "watch" || demo === "solved" || demo === "machine";
  const [initial] = useState(() => moves.reduce(turn, solved));
  const [current, setCube] = useState(initial);
  const cube = demo === "solved" ? solved : playback ? playback.reduce(turn, initial) : current;
  const [history, updateHistory] = useState<number[]>([]);
  function setHistory(h: number[]) { updateHistory(h); onHistory?.(h); }
  useEffect(() => { onOverlay?.(help || machine); },[help,machine,onOverlay]);
  const [selected, select] = useState(5);
  const [view, setView] = useState(home);
  const [orbiting, setOrbiting] = useState(false);
  // Dot products of the rotated face normals with a fixed upper-left light.
  const pitch = view.pitch * Math.PI/180;
  const yaw = view.yaw * Math.PI/180;
  const depthLight = .72*Math.cos(pitch) + .65*Math.sin(pitch);
  const lighting = [
    -.32*Math.cos(yaw) - depthLight*Math.sin(yaw),
    -.65*Math.cos(pitch) + .72*Math.sin(pitch),
    -.32*Math.sin(yaw) + depthLight*Math.cos(yaw),
  ];
  const drag = useRef<{ id: number; x: number; y: number; start: typeof home; tile?: number } | null>(null);
  const last = useRef(0);
  const count = matched(cube);
  const nextFace = nextMove && Math.abs(nextMove);
  const arrowGlow = (move: number) => nextFace === selected && nextMove === move ? TOGETHER_RING : "";
  function twist(move: number, undo = false) {
    if (locked || count === 6) return;
    if (koda?.config.isEnabled("haptic_feedback",true)) koda.haptics.tap();
    if (koda?.config.isEnabled("sound_chimes",true) && koda.sound.isEnabled()) koda.sound.play("pop");
    last.current = move;
    const next = turn(cube, move);
    setCube(next);
    setHistory(undo ? history.slice(0,-1) : [...history, move]);
    select(Math.abs(move));
    if (matched(next) === 6) finish();
  }
  return <div className="cube-play mx-auto w-full max-w-md text-center text-ink">
    <div className="cube-stage" onPointerDown={e => {
      if (drag.current || locked) return;
      const tile = (e.target as HTMLElement).dataset.tile;
      drag.current = { id: e.pointerId, x: e.clientX, y: e.clientY, start: view, tile: tile == null ? undefined : Number(tile) };
      e.currentTarget.setPointerCapture(e.pointerId);
    }} onPointerMove={e => {
      const d = drag.current;
      if (!d || d.id !== e.pointerId) return;
      const dx = e.clientX-d.x, dy = e.clientY-d.y;
      if (d.tile != null && d.tile % 9 !== 4) {
        if (koda && !koda.config.isEnabled("swipe_turns",true)) return;
        if (Math.hypot(dx,dy) < (koda?.config.get("swipeDistance",18) ?? 18)) return;
        const move = swipe(cube[d.tile].position, dx, dy, view.pitch, view.yaw);
        if (move) { drag.current = null; twist(move); }
      } else {
        setOrbiting(true);
        setView({ pitch: Math.max(-85, Math.min(85, d.start.pitch-dy*.6)), yaw: d.start.yaw+dx*.6 });
      }
    }} onPointerUp={e => {
      const d = drag.current;
      if (d?.id !== e.pointerId) return;
      if (d.tile != null && Math.hypot(e.clientX-d.x,e.clientY-d.y)<8) select(face(cube[d.tile].position)+1);
      drag.current = null;
      setOrbiting(false);
    }} onLostPointerCapture={e => { if (drag.current?.id === e.pointerId) { drag.current = null; setOrbiting(false); } }}>
      <div className="cube-model" data-orbiting={orbiting} style={{transform: `perspective(calc(var(--tile) * 16)) rotateX(${view.pitch}deg) rotateY(${view.yaw}deg)`}}>
        {rotations.map(rotation => <div key={rotation} aria-hidden="true" className="cube-core"
          style={{ transform: `rotate${rotation} translateZ(calc(var(--tile) * 1.48))` }}/>)}
        {cube.map(({position:p, colour}, i) => {
          const f = face(p);
          const m = demo === "solved" ? -1 : playback ? playback[playback.length-1] : last.current;
          const moving = m && inLayer(p,m);
          return <div key={i+"-"+(playback?.length ?? history.length)+(demo==="solved"?"shown":"")} data-tile={i} className="cube-tile" style={{
            transform: `translate3d(${p.map(v => v*50+"%").slice(0,2).join(",")},calc(var(--tile) * ${p[2]/2})) rotate${rotations[f]}`,
            backgroundColor: colours[colour], outline: i%9===4 && f+1===selected ? "3px solid #172554" : undefined,
            animationName: moving ? "cube-turn" : undefined,
            ...{"--shade": Math.max(0, .19 - .21 * lighting[axis(f+1)] * side(f+1)), "--from": moving ? `${"xyz"[axis(m)]} ${-90*side(m)*Math.sign(m)}deg` : "none"},
          }}>{i%9===4 && tCube(`letters.${names[colour]}`)}</div>;
        })}
      </div>
      {!demo && (!koda || koda.config.isEnabled("machine_demo",true)) && <button className="cube-help cube-bot" type="button" disabled={locked}
        onPointerDown={e => e.stopPropagation()} onClick={() => showMachine(true)}><Bot size={17}/>{tCube("machine.title")}</button>}
      {!demo && <button className="cube-help" type="button" disabled={locked}
        onPointerDown={e => e.stopPropagation()} onClick={() => showHelp(true)}><CircleHelp size={16}/>{tCube("tutorial.title")}</button>}
      {guideLabel && <button className="cube-guide-toggle" type="button" aria-label={guideLabel}
        onPointerDown={e => e.stopPropagation()} onClick={toggleGuide} disabled={locked}>
        {cue ? <X size={18}/> : <><Lightbulb size={16}/>{guideLabel}</>}
      </button>}
      <span className={guideLabel ? "cube-guidance" : ""} aria-live="polite">{cue ?? <>{tCube("faces", { count })}{!watching && <> · {tCube("turns", { count: history.length })}</>}</>}</span>
    </div>
    {machine && <Machine close={() => showMachine(false)}/>}
    {help && <Tutorial koda={koda} close={() => showHelp(false)}/>}
    {!watching && <>
    <div className="cube-controls">
    <div className="cube-palette grid grid-cols-6 gap-1">
      {names.map((name,i) => <button type="button" key={name} aria-pressed={selected===i+1} disabled={locked}
        className={nextFace === i+1 && selected !== nextFace ? TOGETHER_RING : ""}
        style={{background: colours[i]}} onClick={() => { select(i+1); setView(views[i]); }}>{tCube(`colours.${name}`)}</button>)}
    </div>
    <div className="cube-actions mt-2 flex justify-center gap-2">
      <UIButton size="sm" type="button" disabled={locked} className={arrowGlow(-selected)} aria-label={describeMove(-selected)} onClick={() => twist(-selected)}><RotateCcw size={22}/></UIButton>
      <UIButton size="sm" type="button" disabled={locked} className={arrowGlow(selected)} aria-label={describeMove(selected)} onClick={() => twist(selected)}><RotateCw size={22}/></UIButton>
      <UIButton size="sm" variant="secondary" type="button" disabled={locked || !history.length} onClick={() => twist(-history[history.length-1],true)}>{tCube("undo")}</UIButton>
      <UIButton size="sm" variant="secondary" type="button" disabled={locked} onClick={() => {
        last.current = 0; setHistory([]); setCube(initial); setView(home); select(5);
      }}>{tCube("reset")}</UIButton>
    </div>
    </div>
    </>}
  </div>;
}
