/**
 * The trace player — where a child writes or draws one item.
 *
 * Steps mode walks the writing steps (watch → … → from memory) with the help
 * each step allows. My way lets the child choose the help; Just draw (for
 * drawings) scores nothing. Scoring, the ladder and the coach are the pure
 * modules beside this one; this file is only the screen.
 * See docs/TRACE_STUDIO_BUILD_PLAN.md §3.
 */

import { ActivityDone } from "../../lib/streak";
import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { ArrowLeft, ArrowRight, Check, CircleDot, Columns3, Eraser, Eye, Flag, Ghost, Grid3x3, Hash, ListOrdered, MoveRight, Palette, RotateCcw, Route, SlidersHorizontal, Sparkles, Undo2, ChevronDown, Volume2 } from "lucide-react";
import { useT } from "../../lib/i18n";
import { UIBadge, UIButton, UIKidMessage, UIModal, UITextarea } from "../../components/ui";
import { themeSystem } from "../../lib/themeSystem";
import { PracticeRoundCompleteModal } from "../../skills/kit/chrome/RoundCompleteModal";
import { isVoiceEnabled, playSound } from "../../utils/audio";
import { say, stop as stopVoice } from "../../library/voice";
import type { AgeBand, Sensitivity, StepId, TraceItem } from "../geometry/types";
import { colorsAfter, isGuidedStep, lookOf, modeOf } from "../geometry/types";
import { strokePolyline } from "../geometry/bezier";
import { ColorPlayer } from "../paint/ColorPlayer";
import { needsColoring } from "../home";
import { isPartByPart, partsOf } from "../geometry/parts";
import type { InkPoint } from "../score/capture";
import { cleanInk } from "../score/capture";
import type { AttemptResult, Feedback } from "../score/score";
import { prepareItem, scoreAttempt } from "../score/score";
import { radius } from "../score/tolerance";
import { applyTransform } from "../score/fitInk";
import type { Point } from "../geometry/types";
import type { CoachState, Suggestion } from "../progress/coach";
import { aidsFor, coachAttempt, coachStroke, initialCoach } from "../progress/coach";
import type { LadderEvent, StepPlan } from "../progress/ladder";
import { RECHECK_DAYS, applyAttempt, defaultPlan, isRecheckDue, passes as passesBar, ruleFor } from "../progress/ladder";
import { TraceRecorder } from "../learning";
import type { AgeRange } from "../../lib/ages";
import { TraceProgress } from "../progress/store";
import { paidSteps, stepXp } from "../progress/reward";
import { ScoringAPI } from "../../lib/scoring";
import type { ReportReason } from "../data/api";
import { reportProblem } from "../data/shelf";
import type { PlayMode, Switch, Switches } from "./help";
import { SWITCHES, myWayScoring, stepSwitches } from "./help";
import type { Scene, SceneInk } from "./render";
import { badge, COLORS, drawPracticeCopy, drawScene, drawWatch } from "./render";
import { PRACTICE_COPIES, slateFrames, slatePoint } from "./practiceSlate";

interface Props {
  item: TraceItem;
  onExit(): void;
  onAwardXp?(xp: number): void;
  ageBand?: AgeBand;
  /** The item's own writing-step plan (from the Studio); default by kind. */
  plan?: StepPlan;
  /** Studio test: play exactly this step, save no progress, report the result. */
  forceStep?: StepId;
  onResult?(step: StepId, result: { accepted: boolean; score: number }): void;
  /** The published collection this item was opened from — sent with a report. */
  source?: { collectionId: string; rev: number };
  /** Where this item sits in its collection, and what comes after it — for the screen that ends an item. */
  place?: TracePlace;
  /** What passing one step pays at three stars — the collection's setting; the app's XP per level when absent. */
  xpPerStep?: number | null;
  /** Leave Trace for the home screen. Omitted: the end screen offers no Home. */
  onGoHome?(): void;
  /** Who the collection is for, carried into the learning log. */
  ages?: AgeRange | null;
}

export interface TracePlace {
  n: number;
  total: number;
  /** The next item: later in this collection, or the start of the next one. None when nothing is left. */
  next?: { n: number; newCollection: boolean; open(): void };
}

/** How long a pass's praise stays up before moving on — the same as a skill round's (see SkillRound). */
const PRAISE_MS = 2300;

type Translate = ReturnType<typeof useT>["t"];

const SWITCH_ICON: Record<Switch, React.ReactNode> = {
  ghost: <Ghost className="h-5 w-5" />,
  strokes: <Route className="h-5 w-5" />,
  arrows: <MoveRight className="h-5 w-5" />,
  numbers: <Hash className="h-5 w-5" />,
  startDot: <CircleDot className="h-5 w-5" />,
  grid: <Grid3x3 className="h-5 w-5" />,
};
const MODE_ICON: Record<PlayMode, React.ReactNode> = {
  steps: <ListOrdered className="h-4 w-4" />,
  myWay: <SlidersHorizontal className="h-4 w-4" />,
  practice: <Columns3 className="h-4 w-4" />,
  justDraw: <Palette className="h-4 w-4" />,
};

const LOOSER: Record<Sensitivity, Sensitivity> = { strict: "balanced", balanced: "relaxed", relaxed: "relaxed" };

export function faultText(t: Translate, f: Feedback, item: TraceItem, unguided = false): string {
  const vars = { n: badge(f.order, item), m: f.expected !== undefined ? badge(f.expected, item) : "" };
  // Copy and From memory have no green dot or arrows on the slate: point to the model instead.
  if (unguided && (f.fault === "start" || f.fault === "direction")) return t(`trace.faultFree.${f.fault}`, vars);
  if (f.fault === "direction" && f.shape === "loop") return t("trace.fault.directionLoop", vars);
  if (f.fault === "checkpoint" && f.shape === "loop") return t("trace.fault.checkpointLoop", vars);
  if (f.fault === "checkpoint" && f.shape === "hook") return t("trace.fault.checkpointHook", vars);
  return t(`trace.fault.${f.fault}`, vars);
}

interface InkEntry extends SceneInk {
  raw: InkPoint[];
  hidden?: boolean;
}

export function TracePlayer({ item, onExit, onAwardXp, ageBand = "B", plan: planProp, forceStep, onResult, source, place, xpPerStep, onGoHome, ages }: Props) {
  const { t } = useT();
  const plan = useMemo(() => planProp ?? defaultPlan(item), [item, planProp]);
  const sandbox = forceStep !== undefined;
  const mode = modeOf(item.kind);
  useSyncExternalStore(TraceProgress.subscribe, TraceProgress.version);
  const storedProgress = TraceProgress.get(item.id);
  // A collection revision can remove the step this learner was practising.
  const progress = plan.steps.some(({ id }) => id === storedProgress.step)
    ? storedProgress
    : { ...storedProgress, step: plan.canDoAt, passes: 0, fails: 0 };
  const [recheck, setRecheck] = useState(() => isRecheckDue(TraceProgress.get(item.id)));
  /* This item in the learning log (see ../learning.ts). None for a Studio test run. */
  const [recorder] = useState(() => (sandbox ? null : new TraceRecorder(item, { collectionId: source?.collectionId, ages })));
  useEffect(() => () => recorder?.abandon(), [recorder]);

  const [play, setPlay] = useState<PlayMode>("steps");
  const [copiesDone, setCopiesDone] = useState(0);
  const [mySwitches, setMySwitches] = useState<Switches>(() => stepSwitches(progress.step));
  const [drill, setDrill] = useState<number | null>(null);
  const [watchOnly, setWatchOnly] = useState<number | null>(null);
  const [coach, setCoach] = useState<CoachState>(initialCoach);
  const [message, setMessage] = useState<{ text: string; tone: "good" | "fix" | "info" } | null>(null);
  const [sheet, setSheet] = useState(false);
  /** The item is finished — it can be written, or a check-up passed — so the end screen is up. */
  const [finished, setFinished] = useState<{ stars: number; xp: number; coins: number } | null>(null);
  /** The publisher's colour step: drawn now, so colour it in to finish. "ask" shows the hand-over card. */
  const [colorStep, setColorStep] = useState<"ask" | "on" | null>(null);
  const [outcome, setOutcome] = useState<{
    result: AttemptResult | null;
    event: LadderEvent | null;
    counted: boolean;
    /** The step was passed this many times of the times it needs (when it needs more than one). */
    passes?: { done: number; of: number };
    /** What this try paid: something only when it passed a step. */
    xp?: number;
  } | null>(null);
  /** The card that opens each step: what it is, where it sits in the journey, and Start. */
  const [intro, setIntro] = useState(forceStep === undefined);
  const [suggestion, setSuggestion] = useState<Suggestion | null>(null);
  /** After checking a Copy / From memory attempt: the child's ink moved onto the model, shown over the answer. */
  const [review, setReview] = useState<Point[][] | null>(null);
  const [reporting, setReporting] = useState<{ reason: ReportReason | null; note: string; sent: boolean } | null>(null);
  const [memoryLeft, setMemoryLeft] = useState(0);
  const [inkCount, setInkCount] = useState(0);
  const [done, setDone] = useState<Set<number>>(new Set());

  // The item being written: the whole item, or one stroke of it while drilling.
  const active = useMemo<TraceItem>(() => {
    if (drill === null) return item;
    const stroke = [...item.strokes].sort((a, b) => a.order - b.order)[drill];
    return { ...item, id: `${item.id}#drill`, strokes: [{ ...stroke, order: 1, join: "lift" }] };
  }, [item, drill]);
  const prepared = useMemo(() => prepareItem(active), [active]);
  const practiceAvailable = !sandbox && item.kind === "letter";
  const practising = play === "practice";
  const rowDone = practising && copiesDone === PRACTICE_COPIES;
  const activeCopy = practising ? Math.min(copiesDone, PRACTICE_COPIES - 1) : null;
  const fadedCopy = practising && copiesDone > 0;

  const step: StepId =
    drill !== null ? "guided" : forceStep ? forceStep : play === "steps" ? (recheck ? plan.canDoAt : progress.step) : play === "myWay" ? myWayScoring(mySwitches).step : "guided";
  // The intro card is on screen only in Steps, for the item itself (not a drill), before the attempt.
  const introShown = intro && play === "steps" && drill === null && !sandbox;
  const watching = watchOnly !== null || (play === "steps" && drill === null && step === "watch" && !introShown);
  const guided = isGuidedStep(step);
  const current = guided && play !== "justDraw" ? prepared.findIndex((_, i) => !done.has(i)) : -1;
  const aids = current >= 0 && !(step === "copy" || step === "memory") ? aidsFor(coach, prepared[current].stroke.order) : [];
  const sensitivity = aids.includes("widerBand") ? LOOSER[item.sensitivity] : item.sensitivity;
  const opts = { step, sensitivity, ageBand };

  const switches: Switches =
    play === "myWay" && drill === null
      ? mySwitches
      : play === "justDraw"
        ? { ghost: mySwitches.ghost, strokes: false, arrows: false, numbers: false, startDot: false, grid: true }
        : memoryLeft > 0
          ? { ...stepSwitches("memory"), ghost: true }
          : stepSwitches(fadedCopy ? "faded" : step);

  /* ------------------------------------------------------------ canvas */
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const practiceRef = useRef({ activeCopy, copiesDone });
  practiceRef.current = { activeCopy, copiesDone };
  const inkRef = useRef<InkEntry[]>([]);
  const drawingRef = useRef<InkPoint[] | null>(null);
  const watchRef = useRef({ progress: 0 });
  const sceneRef = useRef<Omit<Scene, "ink" | "pulse"> | null>(null);

  const reviewing = review !== null && outcome !== null;
  sceneRef.current = {
    item: active,
    prepared,
    // Reveal the answer — numbered strokes with arrows — under the child's ink.
    switches: reviewing ? { ...switches, ghost: false, strokes: true, arrows: true, numbers: true, startDot: false } : switches,
    current: reviewing ? -1 : current,
    done,
    aids,
    radii: prepared.map((p) => radius(p.stroke.width, opts)),
    assist: play === "justDraw" || fadedCopy ? 0 : step === "big" ? 0.5 : step === "guided" ? 0.25 : 0,
    dotted: fadedCopy || step === "faded" || (play === "myWay" && !mySwitches.strokes),
    dimOthers: aids.includes("numbersDim"),
  };

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const resize = () => {
      const dpr = window.devicePixelRatio || 1;
      canvas.width = Math.round(canvas.clientWidth * dpr);
      canvas.height = Math.round(canvas.clientHeight * dpr);
    };
    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(canvas);
    let frame = 0;
    const loop = (now: number) => {
      const ctx = canvas.getContext("2d");
      const scene = sceneRef.current;
      if (ctx && scene && canvas.width && canvas.height) {
        const practice = practiceRef.current;
        const frames = slateFrames(canvas.width, canvas.height, practice.activeCopy);
        const shown = reviewRef.current;
        const ink: SceneInk[] = shown
          ? shown.ink.map((points) => ({ points, state: shown.accepted ? "ok" : "pending" }))
          : inkRef.current.filter((e) => !e.hidden);
        if (drawingRef.current) ink.push({ points: drawingRef.current, state: "pending" });
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        for (const frame of frames) {
          ctx.save();
          ctx.translate(frame.x, frame.y);
          ctx.beginPath();
          ctx.rect(0, 0, frame.size, frame.size);
          ctx.clip();
          const s = frame.size / 1000;
          const completed = practice.activeCopy !== null && frame.copy < practice.copiesDone;
          if (completed || (practice.activeCopy !== null && frame.copy !== practice.activeCopy)) {
            drawPracticeCopy(ctx, scene.item, scene.prepared, completed, s);
          } else if (watchingRef.current) {
            drawWatch(ctx, scene.item, scene.prepared, watchRef.current.progress, s, watchOnlyRef.current ?? undefined);
          } else {
            drawScene(ctx, { ...scene, ink, pulse: (Math.sin(now / 260) + 1) / 2 }, s);
          }
          if (frames.length > 1 && frame.copy === practice.activeCopy && !completed) {
            const border = 7 * s;
            ctx.strokeStyle = COLORS.band;
            ctx.lineWidth = border;
            ctx.strokeRect(border / 2, border / 2, frame.size - border, frame.size - border);
          }
          ctx.restore();
        }
      }
      frame = requestAnimationFrame(loop);
    };
    frame = requestAnimationFrame(loop);
    return () => {
      cancelAnimationFrame(frame);
      ro.disconnect();
    };
  }, []);

  const reviewRef = useRef<{ ink: Point[][]; accepted: boolean } | null>(null);
  reviewRef.current = reviewing ? { ink: review!, accepted: Boolean(outcome?.result?.accepted) } : null;
  const watchingRef = useRef(watching);
  watchingRef.current = watching;
  const watchOnlyRef = useRef(watchOnly);
  watchOnlyRef.current = watchOnly;

  /* ------------------------------------------------------------ watch */
  const [watchKey, setWatchKey] = useState(0);
  const [watchDone, setWatchDone] = useState(false);
  useEffect(() => {
    if (!watching) return;
    setWatchDone(false);
    const reduce = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    const count = watchOnly !== null ? 1 : prepared.length;
    // Longer strokes take longer; a pause between strokes; reduced motion jumps stroke by stroke.
    const lengths = (watchOnly !== null ? [prepared[watchOnly]] : prepared).map((p) => Math.max(0.35, (p.dot ? 120 : p.length) / 650));
    let start = 0;
    let frame = 0;
    const tick = (now: number) => {
      if (!start) start = now;
      const elapsed = (now - start) / 1000;
      let acc = 0;
      let value = count;
      for (let i = 0; i < count; i++) {
        const dur = reduce ? 0.01 : lengths[i];
        const pause = reduce ? 0.8 : 0.35;
        if (elapsed < acc + dur) {
          value = i + (elapsed - acc) / dur;
          break;
        }
        if (elapsed < acc + dur + pause) {
          value = i + 1;
          break;
        }
        acc += dur + pause;
      }
      watchRef.current.progress = value;
      if (value >= count) setWatchDone(true);
      else frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [watching, watchKey, watchOnly, prepared]);

  /* ------------------------------------------------------------ attempts */
  const resetAttempt = useCallback(() => {
    inkRef.current = [];
    drawingRef.current = null;
    setInkCount(0);
    setDone(new Set());
    setOutcome(null);
    setMessage(null);
    setReview(null);
  }, []);

  const changeMode = (next: PlayMode) => {
    setPlay(next);
    setCopiesDone(0);
    setDrill(null);
    setWatchOnly(null);
    setSuggestion(null);
    setCoach(initialCoach);
    setMemoryLeft(0);
    resetAttempt();
  };

  // A pass moves on by itself after the praise, as a right answer does in a skill round; the button is there to go sooner.
  useEffect(() => {
    if (!outcome?.result?.accepted || play === "justDraw" || finished) return;
    const id = window.setTimeout(resetAttempt, PRAISE_MS);
    return () => window.clearTimeout(id);
  }, [outcome, play, finished, resetAttempt]);

  // The item says its name once when it opens, if it has a recording and Koda's voice is on.
  const sayIt = useCallback(() => {
    if (item.voice) void say(item.voiceText ?? item.title, item.script === "khmer" ? "km" : "en", item.voice);
  }, [item.voice, item.voiceText, item.title, item.script]);
  useEffect(() => {
    if (sandbox || !item.voice || !isVoiceEnabled()) return;
    sayIt();
    return () => stopVoice();
  }, [sandbox, item.id, item.voice, sayIt]);

  // From memory: show the item for 3 seconds, then hide it.
  useEffect(() => {
    if (play !== "steps" || drill !== null || step !== "memory" || outcome || introShown) return;
    setMemoryLeft(3);
    const id = window.setInterval(() => setMemoryLeft((s) => (s <= 1 ? (window.clearInterval(id), 0) : s - 1)), 1000);
    return () => window.clearInterval(id);
  }, [play, drill, step, outcome, introShown]);

  // A new step opens with its card.
  const lastStep = useRef(step);
  useEffect(() => {
    if (lastStep.current !== step && play === "steps" && drill === null && !sandbox) setIntro(true);
    lastStep.current = step;
  }, [step, play, drill, sandbox]);
  const bar = ruleFor(plan, step)?.pass ?? 0;

  const finish = (result: AttemptResult | null) => {
    if (practising) {
      if (result?.accepted) {
        playSound(copiesDone + 1 === PRACTICE_COPIES ? "levelup" : "success");
        setCopiesDone((done) => Math.min(done + 1, PRACTICE_COPIES));
        resetAttempt();
      }
      return;
    }
    let event: LadderEvent | null = null;
    let counted = false;
    let passes: { done: number; of: number } | undefined;
    let xp = 0;
    if (result) {
      const c = coachAttempt(coach, result.accepted);
      setCoach(c.state);
      if (c.suggestion) setSuggestion(c.suggestion);
    }
    if (sandbox && drill === null) {
      soundFor(result, null);
      if (result) onResult?.(step, { accepted: result.accepted, score: result.score });
      setOutcome({ result, event: null, counted: false });
      return;
    }
    if (drill !== null) {
      if (result?.accepted) {
        setDrill(null);
        resetAttempt();
        setMessage({ text: t("trace.coach.drillDone"), tone: "good" });
      } else setOutcome({ result, event: null, counted: false });
      return;
    }
    if (result && play !== "justDraw") {
      const ladderStep = play === "steps" ? step : myWayScoring(mySwitches).counts && progress.step === plan.canDoAt ? plan.canDoAt : null;
      if (ladderStep) {
        const attempt = { step: ladderStep, accepted: result.accepted, score: result.score, fault: result.feedback?.fault };
        const r = applyAttempt(progress, plan, attempt, Date.now(), recheck && play === "steps");
        recorder?.attempt(ladderStep, { passed: passesBar(plan, attempt), score: result.score, fault: attempt.fault });
        TraceProgress.set(item.id, { ...r.progress, title: item.title, kind: item.kind });
        event = r.event;
        counted = true;
        if (recheck) setRecheck(false);
        const times = ruleFor(plan, ladderStep).times;
        if (event === "stay" && r.progress.passes > 0 && times > 1) passes = { done: r.progress.passes, of: times };
      }
      xp = stepXp(event, result.stars, xpPerStep, ScoringAPI.current(), paidSteps(plan, colorsAfter(item)));
      if (xp > 0) onAwardXp?.(xp);
    }
    const milestone = event === "canDo" || event === "learned" || event === "rechecked" ? event : null;
    const ends = !sandbox && result !== null && milestone !== null;
    let coins = 0;
    // Counted here, once, even when a colour step follows: the item is learned now.
    // The learning log too — the colour step does not record it again.
    if (ends) {
      ActivityDone.announce();
      coins = recorder?.complete(milestone, result.stars, xp) ?? 0;
    }
    // The end screen brings its own fanfare.
    if (ends && needsColoring(item, TraceProgress.get(item.id))) {
      // Not finished yet: the colour step comes first, and its own end screen closes the item.
      playSound("levelup");
      setColorStep("ask");
    } else if (ends) {
      setFinished({ stars: result.stars, xp, coins });
    }
    else soundFor(result, event);
    setOutcome({ result, event, counted, passes, xp });
  };

  /** One sound per attempt, by how it went against this step's bar. */
  const soundFor = (result: AttemptResult | null, event: LadderEvent | null) => {
    if (!result || play === "justDraw") return;
    if (event === "canDo" || event === "learned" || event === "rechecked" || event === "up") playSound("levelup");
    else if (result.accepted && result.score >= bar) playSound("success");
    else if (result.accepted) playSound("clink");
    else playSound("hint");
  };

  const score = (entries: InkEntry[]) => {
    const strokes = practising ? entries.filter((entry) => entry.state !== "rejected") : entries;
    return scoreAttempt(active, cleanInk(strokes.map((entry) => entry.raw)), opts);
  };

  const penUp = () => {
    const raw = drawingRef.current;
    drawingRef.current = null;
    if (!raw || raw.length === 0) return;
    const entry: InkEntry = { raw, points: raw, state: "pending" };
    inkRef.current = [...inkRef.current, entry];
    setInkCount(inkRef.current.length);
    if (play === "justDraw") {
      entry.state = "ok";
      return;
    }
    if (!guided) return; // copy / memory: written freely, checked on "Check"

    const result = score(inkRef.current);
    const accepted = new Set(result.strokes.flatMap((s, i) => (s.accepted ? [i] : [])));
    const gained = [...accepted].filter((i) => !done.has(i));
    if (gained.length > 0) {
      entry.state = "ok";
      // On screen the accepted ink settles onto the path itself, so the finished drawing comes out clean.
      // Scoring keeps the hand's own ink (`raw`).
      if (gained.length === 1) {
        entry.points = strokePolyline(prepared[gained[0]].stroke);
        entry.stroke = gained[0]; // drawn in that stroke's layer, so a solid shape in front covers it
      }
      let c = coach;
      for (const i of gained) c = coachStroke(c, prepared[i].stroke.order, null, prepared[i].stroke.shape).state;
      setCoach(c);
      setDone(accepted);
      setMessage(null);
      if (accepted.size === prepared.length) {
        finish(result);
        return;
      }
      // A stroke done: brighter the closer it stayed to the path.
      const best = Math.max(...gained.map((i) => result.strokes[i].score));
      playSound(best >= 90 ? "clink" : "pop");
      return;
    }
    // A failed try: say why, fade the ink away — and a gentle sound, never a buzzer.
    entry.state = "rejected";
    playSound("hint");
    const failed = result.strokes.find((s) => !s.accepted && s.fault && s.tries > 0);
    // A wrong stroke on a counted step is a wrong answer in the log; a drill's is practice.
    if (failed?.fault && play === "steps" && drill === null) recorder?.strokeMissed(step, failed.fault);
    if (failed?.fault) {
      const at = prepared.findIndex((p) => p.stroke.order === failed.order);
      const c = coachStroke(coach, failed.order, failed.fault, prepared[at]?.stroke.shape ?? "free");
      setCoach(c.state);
      if (!practising && c.suggestion) setSuggestion(c.suggestion);
      const fb: Feedback =
        failed.fault === "order" && failed.drewInstead !== undefined
          ? { fault: "order", order: failed.drewInstead, expected: failed.order, shape: prepared[at]?.stroke.shape ?? "free" }
          : { fault: failed.fault, order: failed.order, shape: prepared[at]?.stroke.shape ?? "free" };
      setMessage({ text: faultText(t, fb, active), tone: "fix" });
    }
    window.setTimeout(() => {
      entry.hidden = true;
    }, 700);
  };

  const check = () => {
    const entries = inkRef.current;
    if (entries.length === 0) return;
    const result = score(entries);
    let c = coach;
    for (const s of result.strokes) {
      const shape = prepared.find((p) => p.stroke.order === s.order)?.stroke.shape ?? "free";
      c = coachStroke(c, s.order, s.accepted ? null : (s.fault ?? "missing"), shape).state;
    }
    setCoach(c);
    for (const e of entries) e.state = result.accepted ? "ok" : "pending";
    if (result.transform) {
      const tr = result.transform;
      setReview(cleanInk(entries.map((e) => e.raw)).map((s) => s.map((p) => applyTransform(p, tr))));
    }
    finish(result);
  };

  const undo = () => {
    // Guided: only the last visible stroke of ink; scoring re-runs from what is left.
    const visible = inkRef.current.filter((e) => !e.hidden);
    const last = visible[visible.length - 1];
    if (!last) return;
    inkRef.current = inkRef.current.filter((e) => e !== last);
    setInkCount(inkRef.current.length);
    if (guided && play !== "justDraw") {
      const result = score(inkRef.current.filter((e) => e.state !== "rejected"));
      setDone(new Set(result.strokes.flatMap((s, i) => (s.accepted ? [i] : []))));
    }
  };

  /* ------------------------------------------------------------ pointer */
  const canDraw = !watching && !outcome && !rowDone && memoryLeft === 0 && !introShown;
  const toUnits = (e: { clientX: number; clientY: number }): InkPoint => {
    const r = canvasRef.current!.getBoundingClientRect();
    const frame = slateFrames(r.width, r.height, activeCopy).find((f) => f.copy === (activeCopy ?? 0))!;
    return { ...slatePoint(frame, { x: e.clientX - r.left, y: e.clientY - r.top }), t: performance.now() };
  };
  const onPointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!canDraw) return;
    if (drawingRef.current) return; // a second finger or the palm: ignore while a pen is down
    const point = toUnits(e);
    if (point.x < 0 || point.x > 1000 || point.y < 0 || point.y > 1000) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    drawingRef.current = [point];
  };
  const onPointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const d = drawingRef.current;
    if (!d) return;
    const events = coalesced(e.nativeEvent);
    for (const ev of events) d.push(toUnits(ev));
  };

  /* ------------------------------------------------------------ actions */
  const watched = () => {
    if (watchOnly !== null) {
      setWatchOnly(null);
      return;
    }
    if (sandbox) {
      onResult?.("watch", { accepted: true, score: 100 });
      setWatchKey((k) => k + 1);
      return;
    }
    const r = applyAttempt(progress, plan, { step: "watch", accepted: true, score: 100 });
    TraceProgress.set(item.id, { ...r.progress, title: item.title, kind: item.kind });
    resetAttempt();
    setMessage({ text: t("trace.event.up", { step: t(`trace.step.${r.progress.step}`) }), tone: "info" });
  };

  const takeSuggestion = () => {
    if (!suggestion) return;
    if (suggestion.kind === "drill") {
      recorder?.support("walkthrough");
      const idx = prepared.findIndex((p) => p.stroke.order === suggestion.order);
      setDrill(idx >= 0 ? idx : null);
      resetAttempt();
    } else if (suggestion.kind === "watch") {
      recorder?.support("reveal");
      const idx = prepared.findIndex((p) => p.stroke.order === suggestion.order);
      setWatchOnly(idx >= 0 ? idx : 0);
      setWatchKey((k) => k + 1);
    } else onExit();
    setSuggestion(null);
  };

  const eventText = (event: LadderEvent | null) => {
    if (!event || event === "stay") return null;
    if (event === "canDo") return t(mode === "writing" ? "trace.event.canWrite" : "trace.event.canDraw");
    if (event === "up") return t("trace.event.up", { step: t(`trace.step.${TraceProgress.get(item.id).step}`) });
    return t(`trace.event.${event}`);
  };

  // Part by part: say which part is being drawn ("2 of 6 · Add the roof").
  const parts = isPartByPart(active) && current >= 0 && !watching ? partsOf(prepared.map((p) => p.stroke)) : [];
  const nowPart = parts.find((p) => p.strokes.includes(current));
  const partHint = nowPart && parts.length > 1 ? t("trace.partHint", { n: nowPart.index + 1, total: parts.length, title: nowPart.title ?? t("trace.partNext") }) : null;

  const hint =
    practising
      ? t(rowDone ? "trace.practice.complete" : "trace.practice.hint")
      : drill !== null
      ? t("trace.hint.drill")
      : play === "myWay"
        ? t("trace.hint.myWay")
        : play === "justDraw"
          ? t("trace.hint.justDraw")
          : recheck
            ? t("trace.checkUpIntro")
            : partHint ?? t(`trace.hint.${step}`);

  const stepIndex = plan.steps.findIndex((s) => s.id === progress.step);
  const status =
    progress.status === "canDo" ? (mode === "writing" ? "canWrite" : "canDraw") : progress.status === "learning" ? null : progress.status;

  /* ------------------------------------------------------------ view */
  // A switch the look turns off on every stroke is not offered.
  const looks = item.strokes.map((s) => lookOf(item, s));
  const helpList = play === "justDraw" ? (["ghost"] as Switch[]) : SWITCHES.filter((sw) => !(sw === "numbers" && looks.every((l) => l.hideNumbers)) && !(sw === "arrows" && looks.every((l) => l.hideArrows)));
  const locked = play === "steps" || practising || drill !== null;
  const modes: PlayMode[] = ["steps", "myWay", ...(practiceAvailable ? ["practice" as const] : mode === "drawing" ? ["justDraw" as const] : [])];

  // How a try went, in the same message a skill's quiz answers with.
  const celebrated = outcome?.event === "up" || outcome?.event === "canDo" || outcome?.event === "learned" || outcome?.event === "rechecked";
  const outcomeTone = celebrated ? "celebrate" : outcome?.result?.accepted ? "correct" : "hint";
  const outcomeTitle = !outcome
    ? ""
    : (eventText(outcome.event) ??
      (outcome.passes
        ? t("trace.flow.onceMore", { done: outcome.passes.done, total: outcome.passes.of })
        : outcome.result?.accepted
          ? t("trace.result.pass")
          : t("round.notYet")));
  const outcomeNote = !outcome
    ? null
    : outcome.event === "canDo"
      ? t("trace.flow.checkUpIn", { days: RECHECK_DAYS[0] })
      : !outcome.counted && play === "myWay"
        ? t("trace.practiceOnly")
        : reviewing && !outcome.result?.accepted
          ? t("trace.reviewNote")
          : null;
  const outcomeText = !outcome
    ? undefined
    : [outcome.result?.feedback ? faultText(t, outcome.result.feedback, active, !guided) : t("trace.good"), outcomeNote].filter(Boolean).join(" ");
  const outcomeXp = outcome?.xp ?? 0;

  const options = (
    <>
      {!sandbox && (
        <div className="grid grid-cols-3 gap-1 rounded-2xl bg-surface-muted p-1" role="radiogroup" aria-label={t("trace.mode.label")}>
          {modes.map((m) => (
            <button
              key={m}
              role="radio"
              aria-checked={play === m}
              onClick={() => changeMode(m)}
              className={`flex min-w-0 flex-col items-center gap-0.5 rounded-xl px-1 py-2 text-xs font-semibold transition @min-[20rem]/aside:flex-row @min-[20rem]/aside:justify-center @min-[20rem]/aside:gap-1.5 @min-[20rem]/aside:text-sm ${
                play === m ? "bg-surface text-indigo-700 shadow-sm dark:text-indigo-300" : "text-body hover:text-ink"
              }`}
            >
              {MODE_ICON[m]}
              {t(`trace.mode.${m}`)}
            </button>
          ))}
        </div>
      )}

      <div>
        <div className="grid grid-cols-2 gap-1 @min-[13rem]/aside:grid-cols-3 @min-[26rem]/aside:grid-cols-6">
          {helpList.map((sw) => (
            <button
              key={sw}
              type="button"
              role="switch"
              aria-checked={switches[sw]}
              aria-label={`${t(`trace.switch.${sw}`)} · ${switches[sw] ? t("trace.on") : t("trace.off")}`}
              disabled={locked}
              onClick={() => {
                setMySwitches((x) => ({ ...x, [sw]: !x[sw] }));
                resetAttempt();
              }}
              className={`flex flex-col items-center gap-1 rounded-2xl px-1 py-2 text-[11px] font-semibold leading-tight transition disabled:cursor-default ${
                switches[sw] ? "bg-indigo-50 text-indigo-700 dark:bg-indigo-900/50 dark:text-indigo-200" : "text-muted"
              } ${locked ? "" : "hover:bg-indigo-100 dark:hover:bg-indigo-900/40"}`}
            >
              {SWITCH_ICON[sw]}
              <span className="truncate">{t(`trace.switch.${sw}`)}</span>
            </button>
          ))}
        </div>
        {locked && !sandbox && <p className="mt-2 px-1 text-xs text-muted">{t("trace.switchesLocked")}</p>}
      </div>
    </>
  );
  const report = (
    <>
      {!sandbox && (
        <div className="flex justify-end">
          <UIButton
            size="sm"
            variant="ghost"
            icon={<Flag />}
            onClick={() => setReporting(reporting ? null : { reason: null, note: "", sent: false })}
          >
            {t("trace.report.button")}
          </UIButton>
        </div>
      )}
      {reporting && (
        <div className="flex flex-col gap-3 rounded-3xl bg-surface p-4 ring-1 ring-line">
          {reporting.sent ? (
            <p role="status" className="text-base text-emerald-800 dark:text-emerald-200">
              {t("trace.report.thanks")}
            </p>
          ) : (
            <>
              <p className="text-sm font-semibold text-ink">{t("trace.report.title")}</p>
              <div role="radiogroup" className="flex flex-wrap gap-2">
                {(["strokes_wrong", "too_hard", "not_for_children", "other"] as ReportReason[]).map((r) => (
                  <button
                    key={r}
                    role="radio"
                    aria-checked={reporting.reason === r}
                    onClick={() => setReporting({ ...reporting, reason: r })}
                    className={themeSystem.button(reporting.reason === r ? "primary" : "secondary", "sm")}
                  >
                    {t(`trace.report.reason.${r}`)}
                  </button>
                ))}
              </div>
              <UITextarea
                aria-label={t("trace.report.note")}
                placeholder={t("trace.report.note")}
                maxLength={400}
                value={reporting.note}
                onChange={(e) => setReporting({ ...reporting, note: e.target.value })}
                className="min-h-16"
              />
              <div>
                <UIButton
                  size="sm"
                  icon={<Flag />}
                  disabled={!reporting.reason}
                  onClick={async () => {
                    if (!reporting.reason) return;
                    await reportProblem({ itemId: item.id, collectionId: source?.collectionId, rev: source?.rev, reason: reporting.reason, note: reporting.note.trim() });
                    setReporting({ ...reporting, sent: true });
                  }}
                >
                  {t("trace.report.send")}
                </UIButton>
              </div>
            </>
          )}
        </div>
      )}
    </>
  );

  if (colorStep === "on")
    return <ColorPlayer key={`${item.id}#color`} item={item} afterTrace plan={plan} source={source} place={place} xpPerStep={xpPerStep} ages={ages} onExit={onExit} onAwardXp={onAwardXp} onGoHome={onGoHome} />;

  return (
    <div className="@container mx-auto flex w-full max-w-6xl flex-col gap-4 pb-8">
      {!sandbox && (
        <header className="flex items-start gap-3">
          <RoundIcon label={t("trace.action.backToList")} onClick={onExit}>
            <ArrowLeft className="h-5 w-5" />
          </RoundIcon>
          <div className="flex min-w-0 flex-1 flex-col gap-1.5">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="truncate text-xl font-bold leading-tight text-ink" lang={item.script === "khmer" ? "km" : undefined}>
                {item.title}
              </h1>
              {item.voice && (
                <button
                  type="button"
                  aria-label={t("trace.action.listen")}
                  title={t("trace.action.listen")}
                  onClick={sayIt}
                  className="grid h-9 w-9 shrink-0 place-items-center rounded-full border border-line bg-surface text-indigo-600 transition hover:border-indigo-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 dark:text-indigo-300"
                >
                  <Volume2 className="h-5 w-5" />
                </button>
              )}
              {status && (
                <UIBadge variant="success" className="gap-1">
                  <Check className="h-3.5 w-3.5" />
                  {t(`trace.status.${status}`)}
                </UIBadge>
              )}
              {recheck && play === "steps" && <UIBadge>{t("trace.checkUp")}</UIBadge>}
            </div>
            {play === "steps" && (
              <StepTrack
                steps={plan.steps.map((x) => t(`trace.step.${x.id}`))}
                at={stepIndex}
                allDone={progress.status !== "learning"}
                label={t("trace.stepProgress", { n: stepIndex + 1, total: plan.steps.length })}
              />
            )}
          </div>
          {practiceAvailable && (
            <UIButton
              size="sm"
              variant={practising ? "primary" : "ghost"}
              icon={<Columns3 className="h-4 w-4" />}
              aria-pressed={practising}
              onClick={() => changeMode(practising ? "steps" : "practice")}
            >
              {t("trace.mode.practice")}
            </UIButton>
          )}
          <div className="@3xl:hidden">
            <RoundIcon label={t("trace.flow.moreOptions")} onClick={() => setSheet(true)}>
              <SlidersHorizontal className="h-5 w-5" />
            </RoundIcon>
          </div>
          <UIModal isOpen={sheet} onClose={() => setSheet(false)} title={t("trace.flow.moreOptions")} tone="plain">
            <div className="flex flex-col gap-4">
              {options}
              {report}
            </div>
          </UIModal>
        </header>
      )}

      <div className={`grid items-start gap-5 ${practising ? "" : "@3xl:grid-cols-[minmax(0,1fr)_300px] [@media(orientation:landscape)_and_(max-height:640px)]:grid-cols-1"}`}>
        {/* The slate, as large as the screen allows */}
        <section className={`flex min-w-0 flex-col items-center gap-3 ${practising ? "" : "[@media(orientation:landscape)_and_(max-height:640px)]:flex-row [@media(orientation:landscape)_and_(max-height:640px)]:justify-center"}`}>
          {practising ? (
            <div className="flex flex-wrap items-center justify-center gap-x-4 gap-y-1 text-center">
              <p className="text-base font-medium text-body">{hint}</p>
              <p role="status" className="rounded-full bg-emerald-50 px-3 py-1 text-sm font-bold text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-200">
                {t("trace.practice.progress", { done: copiesDone, total: PRACTICE_COPIES })}
              </p>
            </div>
          ) : (
            <p className={`w-full text-center text-base font-medium text-body [@media(orientation:landscape)_and_(max-height:640px)]:hidden ${introShown || outcome ? "invisible" : ""}`}>{hint}</p>
          )}
          <div className={`relative aspect-square shrink-0 ${practising
            ? "w-full max-w-96 @min-[36rem]:aspect-[3/1] @min-[36rem]:max-w-[54rem]"
            : "w-[min(100%,calc(100dvh_-_22rem))] rail:w-[min(100%,calc(100dvh_-_16rem))] [@media(orientation:landscape)_and_(max-height:640px)]:w-[calc(100dvh_-_8rem)]"}`}>
            <canvas
              ref={canvasRef}
              aria-label={t("trace.slate")}
              className="absolute inset-0 block h-full w-full touch-none rounded-3xl bg-surface-muted ring-1 ring-line"
              style={{ cursor: canDraw ? "crosshair" : "default" }}
              onPointerDown={onPointerDown}
              onPointerMove={onPointerMove}
              onPointerUp={penUp}
              onPointerCancel={penUp}
            />
            {memoryLeft > 0 && (
              <div className="pointer-events-none absolute inset-x-0 top-3 flex justify-center">
                <span className="rounded-full bg-indigo-600 px-4 py-1.5 text-sm font-semibold text-white shadow-lg">{t("trace.remember", { s: memoryLeft })}</span>
              </div>
            )}
            {introShown && !outcome && (
              <StepIntro
                steps={plan.steps.map((x) => ({ id: x.id, name: t(`trace.step.${x.id}`) }))}
                at={plan.steps.findIndex((x) => x.id === step)}
                allDone={progress.status !== "learning"}
                title={recheck ? t("trace.checkUp") : t(`trace.step.${step}`)}
                text={hint}
                start={t(step === "watch" ? "trace.flow.watch" : "trace.flow.start")}
                onStart={() => setIntro(false)}
              />
            )}
            {message && !outcome && (
              <div role="status" className="pointer-events-none absolute inset-x-3 bottom-3 flex justify-center">
                <span
                  className={`max-w-full rounded-2xl px-4 py-2 text-center text-sm font-semibold text-white shadow-lg motion-safe:animate-[trace-pop_200ms_ease-out] ${
                    message.tone === "fix" ? "bg-rose-600" : message.tone === "good" ? "bg-emerald-600" : "bg-indigo-600"
                  }`}
                >
                  {message.text}
                </span>
              </div>
            )}
          </div>

          {/* Actions: big round touch targets, the main one wide — a column beside the slate on a short landscape screen */}
          <div className="relative flex min-h-12 w-full max-w-xl items-center justify-center gap-2.5 [@media(orientation:landscape)_and_(max-height:640px)]:w-auto [@media(orientation:landscape)_and_(max-height:640px)]:flex-col [@media(orientation:landscape)_and_(max-height:640px)]:[&>button]:flex-none">
            {rowDone ? (
              <MainButton onClick={() => changeMode("practice")} icon={<RotateCcw />}>
                {t("trace.practice.again")}
              </MainButton>
            ) : watching ? (
              <>
                <RoundIcon label={t("trace.action.watchAgain")} onClick={() => setWatchKey((k) => k + 1)}>
                  <RotateCcw className="h-5 w-5" />
                </RoundIcon>
                <MainButton onClick={watched} disabled={!watchDone} icon={<Check />}>
                  {watchOnly !== null ? t("trace.action.continue") : t("trace.action.watched")}
                </MainButton>
              </>
            ) : outcome ? (
              // Laid over the row rather than in it, growing upwards, so the screen keeps its height.
              <div className="absolute inset-x-0 bottom-0 z-10 motion-safe:animate-[trace-pop_200ms_ease-out] [@media(orientation:landscape)_and_(max-height:640px)]:static [@media(orientation:landscape)_and_(max-height:640px)]:w-72">
                <UIKidMessage
                  tone={outcomeTone}
                  title={outcomeTitle}
                  message={outcomeText}
                  xpEarned={outcomeXp}
                  actionLabel={outcome.result?.accepted ? t("trace.action.next") : t("trace.action.tryAgain")}
                  onAction={resetAttempt}
                />
              </div>
            ) : (
              <>
                {play !== "justDraw" && (
                  <RoundIcon
                    label={t("trace.action.watchAgain")}
                    onClick={() => {
                      setWatchOnly(current >= 0 ? current : 0);
                      setWatchKey((k) => k + 1);
                    }}
                  >
                    <Eye className="h-5 w-5" />
                  </RoundIcon>
                )}
                <RoundIcon label={t("trace.action.undo")} onClick={undo} disabled={inkCount === 0}>
                  <Undo2 className="h-5 w-5" />
                </RoundIcon>
                <RoundIcon label={t("trace.action.clear")} onClick={resetAttempt} disabled={inkCount === 0}>
                  <Eraser className="h-5 w-5" />
                </RoundIcon>
                {!guided && play !== "justDraw" && (
                  <MainButton onClick={check} disabled={inkCount === 0} icon={<Check />}>
                    {t("trace.action.check")}
                  </MainButton>
                )}
              </>
            )}
          </div>
        </section>

        {/* How to practise, help, and what the coach suggests */}
        <aside className="@container/aside flex min-w-0 flex-col gap-3">
          {!practising && <p className="hidden text-base font-medium text-body [@media(orientation:landscape)_and_(max-height:640px)]:block">{hint}</p>}
          {suggestion && (
            <div className="flex flex-col gap-3 rounded-3xl border-2 border-indigo-200 bg-indigo-50 p-4 dark:border-indigo-800 dark:bg-indigo-900/40">
              <p className="flex items-start gap-2 text-base font-semibold text-ink">
                <Sparkles className="mt-0.5 h-5 w-5 shrink-0 text-indigo-600 dark:text-indigo-300" />
                {suggestion.kind === "rest" ? t("trace.coach.rest") : t(`trace.coach.${suggestion.kind}`, { n: badge(suggestion.order, item) })}
              </p>
              <div className="flex flex-wrap gap-2">
                <UIButton size="sm" onClick={takeSuggestion}>
                  {suggestion.kind === "rest" ? t("trace.action.backToList") : t("trace.action.continue")}
                </UIButton>
                <UIButton size="sm" variant="ghost" onClick={() => setSuggestion(null)}>
                  {t("trace.action.notNow")}
                </UIButton>
              </div>
            </div>
          )}

          {/* Copy: the model beside the empty grid */}
          {step === "copy" && play === "steps" && drill === null && !watching && (
            <div className="flex flex-col items-center gap-2 rounded-3xl bg-surface p-3 ring-1 ring-line">
              <ModelPreview item={item} />
            </div>
          )}

          <details
            className="group hidden rounded-3xl bg-surface ring-1 ring-line @3xl:block"
            open={sandbox || play === "myWay" || play === "justDraw" || undefined}
          >
            <summary className="flex cursor-pointer list-none items-center gap-2 px-4 py-3 text-sm font-semibold text-body">
              <SlidersHorizontal className="h-4 w-4 text-indigo-600" />
              <span className="flex-1">{t("trace.flow.moreOptions")}</span>
              <ChevronDown className="h-4 w-4 text-muted transition group-open:rotate-180" />
            </summary>
            <div className="flex flex-col gap-3 px-3 pb-3">
              {options}
            </div>
          </details>

          <div className="hidden flex-col gap-3 @3xl:flex">
            {report}
          </div>
        </aside>
      </div>

      <UIModal isOpen={colorStep === "ask"} onClose={() => setColorStep("on")} title={t("trace.colorStep.title")} tone="plain">
        <div className="flex flex-col items-center gap-4 text-center">
          <Palette className="h-12 w-12 text-indigo-600 dark:text-indigo-300" />
          <p className="text-base text-body">{t("trace.colorStep.text")}</p>
          <UIButton icon={<Palette className="h-5 w-5" />} onClick={() => setColorStep("on")}>
            {t("trace.colorStep.go")}
          </UIButton>
        </div>
      </UIModal>

      {finished && (
        <PracticeRoundCompleteModal
          levelNumber={place?.n ?? 1}
          totalLessons={place?.total}
          levelTitle={item.title}
          stars={Math.max(1, finished.stars)}
          xpWon={finished.xp}
          coinsEarned={finished.coins}
          nextLevelNumber={place?.next?.n}
          pathComplete={!place?.next || place.next.newCollection}
          onNextLevel={() => (place?.next ? place.next.open() : onExit())}
          onPracticeAgain={() => {
            setFinished(null);
            resetAttempt();
          }}
          onBackToLessons={onExit}
          onGoHome={onGoHome}
        />
      )}
    </div>
  );
}

/* ------------------------------------------------------------ pieces */

/** A large, round, touch-sized icon button with a tooltip. */
function RoundIcon({ label, onClick, disabled, children }: { label: string; onClick(): void; disabled?: boolean; children: React.ReactNode }) {
  return (
    <UIButton type="button" variant="secondary" size="step" aria-label={label} title={label} onClick={onClick} disabled={disabled} className="!rounded-full">
      {children}
    </UIButton>
  );
}

/** The one thing to press next. */
function MainButton({ onClick, disabled, icon, children }: { onClick(): void; disabled?: boolean; icon?: React.ReactNode; children: React.ReactNode }) {
  return (
    <UIButton type="button" size="lg" onClick={onClick} disabled={disabled} icon={icon} className="min-w-0 max-w-xs flex-1">
      <span className="truncate">{children}</span>
    </UIButton>
  );
}

/** Where the child is on the writing steps: a slim segmented bar and its name. */
function StepTrack({ steps, at, allDone, label }: { steps: string[]; at: number; allDone: boolean; label: string }) {
  return (
    <div className="flex flex-col gap-1" aria-label={label}>
      <div className="flex gap-1">
        {steps.map((s, i) => (
          <span
            key={s}
            title={s}
            className={`h-1.5 flex-1 rounded-full ${allDone || i < at ? "bg-emerald-500" : i === at ? "bg-indigo-600" : "bg-line"}`}
          />
        ))}
      </div>
      <span className="text-xs font-medium text-muted">
        <span className="hidden @md:inline">{label} · </span>
        <span className="font-semibold text-body">{steps[Math.max(0, at)]}</span>
      </span>
    </div>
  );
}

/** The card that opens a step: the journey so far, this step, and one button to begin. */
function StepIntro({
  steps,
  at,
  allDone,
  title,
  text,
  start,
  onStart,
}: {
  steps: { id: string; name: string }[];
  at: number;
  allDone: boolean;
  title: string;
  text: string;
  start: string;
  onStart(): void;
}) {
  return (
    <div className="absolute inset-0 flex items-center justify-center rounded-3xl bg-surface/85 p-4 backdrop-blur-sm">
      <div className="flex w-full max-w-sm flex-col items-center gap-4 text-center motion-safe:animate-[trace-pop_220ms_ease-out]">
        <ol className="flex flex-wrap justify-center gap-1.5">
          {steps.map((s, i) => (
            <li
              key={s.id}
              title={s.name}
              className={`flex h-8 min-w-8 items-center justify-center rounded-full px-2 text-xs font-bold ${
                allDone || i < at ? "bg-emerald-500 text-white" : i === at ? "bg-indigo-600 text-white ring-4 ring-indigo-200 dark:ring-indigo-900" : "bg-surface-muted text-muted"
              }`}
            >
              {allDone || i < at ? <Check className="h-4 w-4" /> : i + 1}
            </li>
          ))}
        </ol>
        <div className="flex flex-col gap-1">
          <h2 className="text-2xl font-bold text-ink">{title}</h2>
          <p className="text-base text-body">{text}</p>
        </div>
        <div className="flex w-full justify-center">
          <MainButton onClick={onStart} icon={<ArrowRight />}>
            {start}
          </MainButton>
        </div>
      </div>
    </div>
  );
}

/** The item drawn small, for the copy step. */
function ModelPreview({ item }: { item: TraceItem }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const dpr = window.devicePixelRatio || 1;
    canvas.width = Math.round(canvas.clientWidth * dpr);
    canvas.height = canvas.width;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const prepared = prepareItem(item);
    drawWatch(ctx, item, prepared, prepared.length, canvas.width / 1000);
  }, [item]);
  return <canvas ref={ref} aria-hidden="true" className="aspect-square w-full max-w-64 rounded-xl border border-line" />;
}

/** The pointer's in-between positions — or the event itself where a browser returns none (some do, and so do synthetic events). */
function coalesced(e: PointerEvent): PointerEvent[] {
  const list = e.getCoalescedEvents?.();
  return list && list.length ? list : [e];
}
