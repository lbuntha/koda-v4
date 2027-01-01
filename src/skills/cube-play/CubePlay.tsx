import { UIButton, UIMenu, UIMenuItem, UIModal, UIProgressBar } from "../../components/ui";
import { HOME, PURPLE, WHITE, flipView, goalCount, isDone, isFlipped, puzzleFor, type Goal, type Look, type Puzzle } from "./internal/tricks";
import { piecesPercent, routePercent, follow } from "./internal/progress";
import { stageOf } from "./internal/layers";
import { TrickBox, TrickCard } from "./TrickBox";
import { describeMove } from "./internal/notation";
import { tCube } from "./internal/i18n";
import { Machine } from "./Machine";
import { BookOpen, Bot, CircleHelp, FlipVertical2, Lightbulb, MoreHorizontal, RotateCcw, RotateCw, Undo2, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import type { ActivityProps, KodaSDK } from "../types";
import { SkillRound, useSkillRound, isPractice, composeHints, guideSetup, useGuide, playCopy, TOGETHER_RING } from "../kit";
import { alongMiddle, axis, colours, face, inLayer, matched, names, side, solved, swipe, turn, upright } from "./cube";
import "./cube.css";

type Setup = { technique?: number; mixed?: number[]; depth?: number; questionsPerRound?: number; practice?: boolean; seed?: string };
const freshSeed = () => Math.random().toString(36).slice(2, 10);
const views = [
  { pitch: -18, yaw: -70 }, { pitch: -18, yaw: 70 },
  { pitch: 65, yaw: -20 }, { pitch: -65, yaw: -20 },
  { pitch: -18, yaw: -20 }, { pitch: -18, yaw: 160 },
];
/** Turn to a face, keeping the cube the way up it is. Upside down, left and right, top and bottom change places. */
const viewOf = (i: number, flipped: boolean) => flipped ? flipView(views[[1, 0, WHITE-1, PURPLE-1, 4, 5][i]]) : views[i];
const rotations = ["Y(90deg)", "Y(-90deg)", "X(-90deg)", "X(90deg)", "Y(0deg)", "Y(180deg)"];

export function CubePlay({ params, koda, lesson, onComplete }: ActivityProps<Setup & { question?: Setup }>) {
  const setup = { ...params, ...params.question };
  const practice = isPractice(setup);
  const total = setup.questionsPerRound ?? 3;
  const [history, note] = useState<number[]>([]);
  const [guided, setGuided] = useState(false);
  const [overlay, setOverlay] = useState(false);
  const copy = playCopy(params);
  const seed = useRef(setup.seed ?? freshSeed());
  const furthest = useRef(0);
  const round = useSkillRound({
    koda, onComplete, totalQuestions: total, levelNumber: lesson?.levelNumber ?? 1, resumable: practice,
    intro: practice ? undefined : copy.audioPrompt,
    nextQuestion(index) {
      // Starting again deals new cubes, unless the seed was given.
      if (index === 1 && furthest.current > 1 && !setup.seed) seed.current = freshSeed();
      furthest.current = Math.max(furthest.current, index);
      const puzzle = puzzleFor(setup, index, seed.current);
      const prompt = puzzle.kind === "cube" ? tCube("prompt.match") : tCube(`prompt.${puzzle.kind}`);
      return { id: `cube-${index}-${puzzle.moves.join("_")}`, taskKind: "cube_twist", prompt, expected: "6", itemCount: 6, puzzle };
    },
  });
  const { puzzle, prompt = "" } = round.question as typeof round.question & { puzzle: Puzzle };
  const plan = puzzle.solution;
  const { at, off } = follow(plan, history);
  const aligned = !off.length;
  const next = aligned ? plan[at] : undefined;
  // First with the whole trick, then with its picture clue, then alone.
  const show = practice ? "none" : guided || round.index === 1 || puzzle.isNew ? "full" : round.index === 2 ? "parts" : "none";
  const hints = practice ? [] : composeHints(copy.kidTip ?? tCube("hint.match"),
    aligned ? tCube("hint.centre") : tCube("hint.undo"),
    next ? tCube("hint.try", { move: describeMove(next) }) : tCube("hint.reset"));
  useEffect(() => { note([]); setGuided(false); }, [round.question.id]);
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
    <div className={show !== "none" || puzzle.showMix ? "cube-with-trick" : undefined}>
    <TrickBox puzzle={puzzle} tip={copy.kidTip} show={show} done={at} aligned={aligned}/>
    <Board
      guideLabel={practice ? undefined : tCube(guided ? "guide.hide" : "guide.show")}
      toggleGuide={() => {
        if (!guided) round.useSupport("walkthrough",1);
        setGuided(!guided);
      }}
      cue={guided && !practice ? next ? tCube("guide.step", { n: at+1, total: plan.length, move: describeMove(next) }) :
        round.feedback ? tCube("guide.done") : tCube("guide.detour") : undefined}
      percent={practice ? undefined : routePercent(puzzle.moves, plan, history, puzzle.goal)}
      nextMove={guided && !practice ? next : undefined}
      look={show === "none" ? undefined : puzzle.look} goal={puzzle.goal} from={puzzle.view}
      demo={practice ? "practice" : undefined} key={round.question.id} moves={puzzle.moves} locked={!!round.feedback} koda={koda}
      machinePath={off.length > 8 ? undefined : [...off.slice().reverse().map((m) => -m), ...plan.slice(at)]}
      onMachine={() => round.useSupport("walkthrough",1)}
      onCard={practice || puzzle.parts.length === 0 ? undefined : () => round.useSupport("walkthrough",1)}
      onHistory={h => { note(h); guide.moved(); }} onOverlay={setOverlay}
      finish={() => {
        // The trick stays as it was while the praise is up; the next question clears it.
        round.submit({ correct: true, given: "6", expected: "6", title: tCube(`solved.title.${puzzle.kind}`), message: tCube(`solved.message.${puzzle.kind}`) });
      }}/>
    </div>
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
  /** Offers the trick card in the menu; told when it opens. */
  onCard?(): void;
  /** The machine plays these turns from where the cube stands now. */
  machinePath?: number[];
  /** Told when the machine opens, because it is help. */
  onMachine?(): void;
  guideLabel?: string;
  toggleGuide?(): void;
  cue?: string;
  /** How far along, when a route home is known. Without it, the pieces already home. */
  percent?: number;
  /** Tiles to look for: the piece this trick moves. */
  look?: number[];
  /** Tiles that must be home to finish. Without it, all six faces. */
  goal?: Goal;
  /** Where the child stands. Turns then keep this view, so the piece stays in sight. */
  from?: Look;
  /** The guided turn: its colour glows first, then its arrow. */
  nextMove?: number;
}

export function Board({ moves, locked, finish, demo, playback, koda, onHistory, onOverlay, guideLabel, toggleGuide, cue, nextMove, look, goal, from, percent, onCard, machinePath, onMachine }: BoardProps) {
  const home = from ?? HOME;
  const [machine, showMachine] = useState(false);
  const [help, showHelp] = useState(false);
  const [card, showCard] = useState(false);
  const watching = demo === "watch" || demo === "solved" || demo === "machine";
  const [initial] = useState(() => moves.reduce(turn, solved));
  const [current, setCube] = useState(initial);
  const cube = demo === "solved" ? solved : playback ? playback.reduce(turn, initial) : current;
  const [history, updateHistory] = useState<number[]>([]);
  function setHistory(h: number[]) { updateHistory(h); onHistory?.(h); }
  useEffect(() => { onOverlay?.(help || machine || card); },[help,machine,card,onOverlay]);
  const [selected, select] = useState(5);
  const [view, setView] = useState<Look>(home);
  const [orbiting, setOrbiting] = useState(false);
  // A guide that walks around the cube takes the child along.
  useEffect(() => { if (from) setView(from); }, [from]);
  const flipped = isFlipped(view);
  // Dot products of the rotated face normals with a fixed upper-left light.
  const pitch = view.pitch * Math.PI/180;
  const yaw = view.yaw * Math.PI/180;
  const depthLight = .72*Math.cos(pitch) + .65*Math.sin(pitch);
  const lighting = [
    -.32*Math.cos(yaw) - depthLight*Math.sin(yaw),
    -.65*Math.cos(pitch) + .72*Math.sin(pitch),
    -.32*Math.sin(yaw) + depthLight*Math.cos(yaw),
  ];
  const drag = useRef<{ id: number; x: number; y: number; start: Look; tile?: number } | null>(null);
  const last = useRef(0);
  // A swipe along the middle turns nothing. Say so once, or the cube seems broken.
  const [still, setStill] = useState(false);
  useEffect(() => {
    if (!still) return;
    const timer = window.setTimeout(() => setStill(false), 4000);
    return () => window.clearTimeout(timer);
  }, [still]);
  function middleSwipe() {
    drag.current = null;
    if (still) return;
    setStill(true);
    if (koda?.config.isEnabled("audio_speech",true)) void koda.speech.say(tCube("hint.middle"),{rate:koda.config.get("speechRate",1)});
  }
  const count = matched(cube);
  const done = isDone(cube, goal);
  const progress = done ? 100 : percent ?? piecesPercent(cube);
  const nextFace = nextMove && Math.abs(nextMove);
  const arrowGlow = (move: number) => nextFace === selected && nextMove === move ? TOGETHER_RING : "";
  function twist(move: number, undo = false) {
    if (locked || done) return;
    if (koda?.config.isEnabled("haptic_feedback",true)) koda.haptics.tap();
    if (koda?.config.isEnabled("sound_chimes",true) && koda.sound.isEnabled()) koda.sound.play("pop");
    last.current = move;
    const next = turn(cube, move);
    setCube(next);
    setHistory(undo ? history.slice(0,-1) : [...history, move]);
    select(Math.abs(move));
    if (isDone(next, goal)) finish();
  }
  function startOver() {
    last.current = 0; setHistory([]); setCube(initial); setView(home); select(5);
  }
  // The lesson's own board keeps its rarer buttons in one menu, to leave the room to the cube.
  const hasMenu = !demo;
  return <div className="cube-play mx-auto w-full max-w-md text-center text-ink">
    <div className="cube-frame">
    <div className="cube-stage" data-menu={hasMenu} onPointerDown={e => {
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
        if (move) { drag.current = null; setStill(false); twist(move); }
        else if (alongMiddle(cube[d.tile].position, dx, dy, view.pitch, view.yaw)) middleSwipe();
      } else {
        setOrbiting(true);
        // Upside down, the cube still follows the finger.
        const over = isFlipped(d.start) ? 180 : 0;
        setView({ pitch: Math.max(over-85, Math.min(over+85, d.start.pitch-dy*.6)), yaw: d.start.yaw+dx*(over ? -.6 : .6) });
      }
    }} onPointerUp={e => {
      const d = drag.current;
      if (d?.id !== e.pointerId) return;
      if (d.tile != null && Math.hypot(e.clientX-d.x,e.clientY-d.y)<8) select(face(cube[d.tile].position)+1);
      drag.current = null;
      setOrbiting(false);
    }} onLostPointerCapture={e => { if (drag.current?.id === e.pointerId) { drag.current = null; setOrbiting(false); } }}>
      <div className="cube-model" data-orbiting={orbiting} data-flipped={flipped} style={{transform: `perspective(calc(var(--tile) * 16)) rotateX(${view.pitch}deg) rotateY(${view.yaw}deg)`}}>
        {rotations.map(rotation => <div key={rotation} aria-hidden="true" className="cube-core"
          style={{ transform: `rotate${rotation} translateZ(calc(var(--tile) * 1.48))` }}/>)}
        {cube.map(({position:p, colour}, i) => {
          const f = face(p);
          const m = demo === "solved" ? -1 : playback ? playback[playback.length-1] : last.current;
          const moving = m && inLayer(p,m);
          return <div key={i+"-"+(playback?.length ?? history.length)+(demo==="solved"?"shown":"")} data-tile={i} data-look={look?.includes(i)} className="cube-tile" style={{
            transform: `translate3d(${p.map(v => v*50+"%").slice(0,2).join(",")},calc(var(--tile) * ${p[2]/2})) rotate${rotations[f]}`,
            backgroundColor: colours[colour], outline: i%9===4 && f+1===selected ? "3px solid #172554" : undefined,
            animationName: moving ? "cube-turn" : undefined,
            ...{"--shade": Math.max(0, .19 - .21 * lighting[axis(f+1)] * side(f+1)), "--from": moving ? `${"xyz"[axis(m)]} ${-90*side(m)*Math.sign(m)}deg` : "none"},
          }}>{i%9===4 && <b style={{ rotate: `${upright(f, view)}deg` }}>{tCube(`letters.${names[colour]}`)}</b>}</div>;
        })}
      </div>
      {still && <p role="status" className="cube-still">{tCube("hint.middle")}</p>}
      <div className="cube-status">
        <div className="cube-far">
          {koda && <div className="cube-progress">
            <strong>{tCube("progress.percent", { n: progress })}</strong>
            <UIProgressBar className="flex-1" size="sm" onColor value={progress} max={100} label={tCube("progress.label")}/>
          </div>}
          <p aria-live="polite">{cue ?? <>{goal ? tCube(goal.up ? "purpleUp" : "pieces", { count: goalCount(cube, goal), total: goal.count.length }) : tCube("faces", { count })}{!watching && <> · {tCube("turns", { count: history.length })}</>}</>}</p>
        </div>
        {guideLabel && <button type="button" aria-label={guideLabel}
          onPointerDown={e => e.stopPropagation()} onClick={toggleGuide} disabled={locked}>
          {cue ? <X size={18}/> : <><Lightbulb size={16}/>{guideLabel}</>}
        </button>}
      </div>
    </div>
    {hasMenu && <div className="cube-more"><UIMenu align="end" className="w-48" trigger={({ toggle, isOpen }) =>
      <button type="button" aria-label={tCube("more")} aria-haspopup="menu" aria-expanded={isOpen} disabled={locked} onClick={toggle}><MoreHorizontal size={20}/></button>}>
      {({ close }) => {
        const pick = (act: () => void) => () => { close(); act(); };
        return <>
          <UIMenuItem icon={<CircleHelp size={18}/>} onSelect={pick(() => showHelp(true))}>{tCube("tutorial.title")}</UIMenuItem>
          {(!koda || koda.config.isEnabled("machine_demo",true)) &&
            <UIMenuItem icon={<Bot size={18}/>} onSelect={pick(() => { onMachine?.(); showMachine(true); })}>{tCube("machine.title")}</UIMenuItem>}
          {onCard && <UIMenuItem icon={<BookOpen size={18}/>} onSelect={pick(() => { onCard(); showCard(true); })}>{tCube("card.title")}</UIMenuItem>}
          <UIMenuItem icon={<RotateCcw size={18}/>} disabled={!history.length} onSelect={pick(startOver)}>{tCube("reset")}</UIMenuItem>
        </>;
      }}
    </UIMenu></div>}
    {demo === "challenge" && <div className="cube-more">
      <button type="button" aria-label={tCube("flip")} aria-haspopup="false" disabled={locked} onClick={() => setView(flipView(view))}><FlipVertical2 size={20}/></button>
    </div>}
    </div>
    {machine && <Machine moves={[...moves, ...history]} path={machinePath} view={view} close={() => showMachine(false)}/>}
    {card && <TrickCard stage={stageOf(cube)} close={() => showCard(false)}/>}
    {help && <Tutorial koda={koda} close={() => showHelp(false)}/>}
    {!watching && <>
    <div className="cube-controls">
    <div className="cube-palette grid grid-cols-6 gap-1">
      {names.map((name,i) => <button type="button" key={name} aria-pressed={selected===i+1} disabled={locked}
        className={nextFace === i+1 && selected !== nextFace ? TOGETHER_RING : ""}
        style={{background: colours[i]}} onClick={() => { select(i+1); setView(from ?? viewOf(i, flipped)); }}>{tCube(`colours.${name}`)}</button>)}
    </div>
    <div className="cube-actions mt-2 flex justify-center gap-2">
      <UIButton size="sm" type="button" disabled={locked} className={arrowGlow(-selected)} aria-label={describeMove(-selected)} onClick={() => twist(-selected)}><RotateCcw size={22}/></UIButton>
      <UIButton size="sm" type="button" disabled={locked} className={arrowGlow(selected)} aria-label={describeMove(selected)} onClick={() => twist(selected)}><RotateCw size={22}/></UIButton>
      <UIButton size="sm" variant="secondary" type="button" disabled={locked || !history.length} onClick={() => twist(-history[history.length-1],true)}><Undo2 size={20} aria-hidden="true"/>{tCube("undo")}</UIButton>
      {!hasMenu && <UIButton size="sm" variant="secondary" type="button" disabled={locked} onClick={startOver}>{tCube("reset")}</UIButton>}
    </div>
    </div>
    </>}
  </div>;
}
