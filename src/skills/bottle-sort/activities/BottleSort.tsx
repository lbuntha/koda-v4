import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { GlassScene } from "../internal/GlassScene";
import type { ActivityProps, SoundType } from "../../types";
import {
  SkillRound, TOGETHER_RING, TogetherCue, composeHints, isPractice, playCopy, useMotionOK, useSkillRound, useTogether,
  type Pace, type RoundQuestion,
} from "../../kit";
import { isCorked, isDeadlock, isPointless, isSolvedRack, legalPours, pour, pourSteps, refuseReason } from "../internal/pour";
import { rackFor, stepsFor } from "../internal/racks";
import { GLYPH, colourName, cssColour, shapeOf } from "../internal/paint";
import { tb } from "../internal/i18n";
import { useT } from "../../../lib/i18n";
import { specFor } from "../internal/specs";
import { UNIFORM, bottleDone, goalFor, labelFor, numbered, type Goal } from "../internal/goal";
import { minimumPours, nextPlan, solveRack, type Plan } from "../internal/solve";
import { olderFor } from "../internal/older";
import { LabShelf, labWall } from "../internal/LabShelf";
import type { PourShape } from "../../../utils/audio";
import { PIVOT_Y, POUR_ANGLE, aimPour, streamPath } from "../internal/bottle";
import { topRun, type Bottle, type Pour, type Rack } from "../internal/types";
import { bottleGuideMethod, useBottleGuide } from "../internal/useBottleGuide";

interface BottleSortSetup {
  /** One rack spec, or several for a practice round to cycle through. */
  spec?: string;
  specs?: string[];
  questionsPerRound?: number;
  practice?: boolean;
  /** The same puzzles for everyone (a race, a test). */
  seed?: string;
  /** This sitting's own shuffle, so playing the lesson again is a new puzzle. */
  deal?: string;
  pace?: Pace;
  /** The child is on the older side for this lesson. */
  older?: boolean;
  /** Show how many segments a picked bottle will pour. */
  showRunCount?: boolean;
}

export interface BottleSortParams extends BottleSortSetup {
  question?: BottleSortSetup;
}

export interface BottleSortQuestion extends RoundQuestion {
  rack: Bottle[];
  hues: number[];
  /** Pours used to scramble: the upper bound on the solution. */
  scramble: number;
  /** Pours allowed, on the lessons that set one. Absent means unlimited. */
  budget?: number;
  /** What finished means here, and what may be poured onto what. */
  goal: Goal;
  /** The spec, so a segment can be labelled the way its lesson names it. */
  specId: string;
}

/** How long one layer takes to pour. */
const LAYER_MS = 150;

const wait = (ms: number) => new Promise<void>((r) => { setTimeout(r, ms); });

/*
 * A bottle in the shape the genre uses: a straight-sided cylinder with a short
 * neck and a darker collar, not a tapered wine bottle. Straight sides matter —
 * colour bands read as equal measures of liquid only when the width is
 * constant, which is the whole point of a bottle you sort by eye.
 */
const NECK_TOP = 7, NECK_H = 10, SHOULDER_H = 14, LAYER_H = 22, W = 60;
const NECK_L = 20, NECK_R = 40;
const BASE_CURVE = 9;
function geometry(cap: number) {
  const neckBottom = NECK_TOP + NECK_H;
  const bodyTop = neckBottom + SHOULDER_H;
  // The base curves below the straight sides, so the straight part is short by
  // exactly that much — otherwise the lowest band stops above the curve and the
  // bottle looks like it is standing in an empty glass foot.
  const bodyH = cap * LAYER_H - BASE_CURVE;
  const bodyBottom = bodyTop + bodyH;
  const outline = `M${NECK_L} ${NECK_TOP} v${NECK_H}`
    + ` C${NECK_L} ${neckBottom + 6} 6 ${bodyTop - 8} 6 ${bodyTop}`
    + ` v${bodyH} q0 9 9 9 h30 q9 0 9 -9 v-${bodyH}`
    + ` C54 ${bodyTop - 8} ${NECK_R} ${neckBottom + 6} ${NECK_R} ${neckBottom}`
    + ` V${NECK_TOP}`;
  // Liquid fills to the true inside of the base, not to where the sides stop.
  const liquidBottom = bodyBottom + BASE_CURVE;
  return { outline, body: `${outline} Z`, neckBottom, bodyTop, bodyBottom, liquidBottom, height: liquidBottom + 6 };
}

/**
 * Bubbles, which are what make a coloured band read as liquid.
 *
 * Placed from the segment's own index so they do not move about between
 * renders, and drawn only where there is liquid to hold them.
 */
function bubblesFor(seedIndex: number, y: number) {
  const spots = [
    { cx: 20, r: 2.0, delay: 0 },
    { cx: 38, r: 1.4, delay: 1.3 },
    { cx: 29, r: 1.1, delay: 2.4 },
  ];
  return spots.map((b, k) => ({ ...b, key: `${seedIndex}-${k}`, from: y + LAYER_H - 3, to: y + 3 }));
}

export function buildQuestion(params: BottleSortParams, index: number): BottleSortQuestion {
  const setup = { ...params, ...params.question };
  // A practice round cycles specs so the pace it measures spans the techniques
  // taught, rather than five draws of the same rack.
  const cycle = setup.specs?.length ? setup.specs : [setup.spec ?? "one-pour"];
  const spec = specFor(cycle[(index - 1) % cycle.length]) ?? specFor("one-pour")!;
  const goal = goalFor(spec);
  const { rack, hues, scramble } = rackFor(spec, setup.seed ?? setup.deal ?? "bottle-sort", index,
    stepsFor(spec, index, { pace: setup.pace, older: setup.older, locked: Boolean(setup.seed) }));
  // A budget is only meaningful against the *shortest* solution, so it is
  // measured, not guessed. If the search runs out of room the rack still has to
  // be playable, and undoing the scramble is always a solution — so that bound
  // stands in, with room to spare rather than a budget nobody could meet.
  let budget: number | undefined;
  if (spec.budget) {
    const shortest = minimumPours(rack, goal).moves;
    budget = shortest === null ? scramble + 2 : shortest + (spec.budget === "minimum+2" ? 2 : 0);
  }
  return {
    budget,
    goal,
    specId: spec.id,
    id: `bottle-sort-${spec.id}-${index}`,
    taskKind: `sort_${spec.id}`,
    // The goal is the lesson from 25 on, so the prompt has to say it.
    prompt: goal.kind === "order"
      ? tb("prompt.order", { order: goal.order.map((c) => labelFor(goal, spec, c)).join(", ") })
      : goal.kind === "group"
        ? tb("prompt.group")
        : spec.colours === 2 ? tb("prompt.both") : tb("prompt.all", { count: String(spec.colours) }),
    // The answer is the property, not a signature of the dealt rack: a hint can
    // add a bottle mid-round and the goal has to survive that.
    expected: goal.kind === "uniform" ? "every bottle one colour" : "every bottle finished",
    itemCount: rack.length,
    rack,
    hues,
    scramble,
  };
}

/**
 * The hint ladder, per the kit's contract in `kit/round/hints.ts`.
 *
 * It used to return the same two lines whatever the lesson and whatever the
 * rack, which made the button useless from about level 11 on: a child stuck on
 * a cork was told to look for a bottle to empty. Now each rung does its own
 * job — the lesson's words, then this rack, then the actual move — and the
 * middle rung leads with whichever rule is the reason they are stuck.
 */
/**
 * The next pour on a real way to finish. `null` when this rack can no longer be
 * finished (or not in the pours left): then the way on is a step back.
 */
export const suggestedPour = (plan: Plan, goal: Goal = UNIFORM, left = Infinity): Pour | null => {
  if (plan.gaveUp) return legalPours(plan.rack, goal).find((move) => !isPointless(plan.rack, move.from, move.to, goal)) ?? null;
  return plan.path && plan.path.length <= left ? plan.path[0] ?? null : null;
};

export function bottleHints(
  rack: Rack,
  state: { kidTip?: string; budget?: number; poured?: number; goal?: Goal; plan?: Plan } = {},
): string[] {
  const goal = state.goal ?? UNIFORM;
  const corked = rack.findIndex((b, i) => b.lockedBy !== undefined && isCorked(rack, i));
  const oneWay = rack.findIndex((b) => b.oneWay);
  const empty = rack.findIndex((b) => b.seg.length === 0);
  const left = state.budget === undefined ? undefined : state.budget - (state.poured ?? 0);

  // Rung 2: what to do *here*, read off this rack. The rule that is actually
  // biting comes first, and it names the bottles rather than describing them.
  const here = corked >= 0
    ? tb("hint.corked", { n: String(corked + 1), by: String((rack[corked].lockedBy ?? 0) + 1) })
    : oneWay >= 0
      ? tb("hint.oneWay", { n: String(oneWay + 1) })
      : left !== undefined && left <= 2
        ? tb("hint.left", { count: left })
        : empty < 0
          ? tb("hint.noneEmpty")
          : tb("hint.free", { n: String(empty + 1) });

  // Rung 3: the worked step. The glow shows which bottles, so the sentence is
  // the same every time and can be a recorded voice.
  const move = suggestedPour(state.plan ?? nextPlan(null, rack, goal), goal, left);

  return composeHints(
    state.kidTip ?? tb("hint.kidTip"),
    here,
    move ? tb("hint.try") : tb("hint.stuck"),
  );
}

/** Few bottles stand big; a full shelf still fits a phone, in even rows. */
const bottleWidth = (count: number) =>
  count <= 3 ? "w-[88px] sm:w-28" : count <= 6 ? "w-[72px] sm:w-[84px]" : "w-16 sm:w-20";
const shelfWidth = (count: number) =>
  count <= 4 ? "" : count <= 6 ? "max-w-[250px] sm:max-w-none" : "max-w-[300px] sm:max-w-[380px]";

export const promptFor = (q: BottleSortQuestion): string => q.prompt ?? tb("prompt.fallback");

export const BottleSort: React.FC<ActivityProps<BottleSortParams>> = ({ params, koda, onComplete, lesson }) => {
  useT();
  const setup = useMemo(() => ({ ...params, ...params.question }), [params]);
  const copy = playCopy(params);
  const practising = isPractice(setup);
  const total = setup.questionsPerRound ?? 3;

  const speechEnabled = koda.config.isEnabled("audio_speech", true);
  const hintsEnabled = koda.config.isEnabled("move_hints", true);
  const showRunCount = !!setup.showRunCount;
  // Two switches, and they are not the same thing: the OS preference belongs to
  // the child, the feature belongs to the adult setting the skill up.
  const motionOK = useMotionOK();
  const animate = motionOK && koda.config.isEnabled("pour_animation", true);
  // Bubbles are ambient motion, so they follow the same preference.
  const bubbles = motionOK;
  const speechRate = koda.config.get("speechRate", 0.95);

  const [rack, setRack] = useState<Rack>([]);
  const [dealt, setDealt] = useState<Rack>([]);
  const [history, setHistory] = useState<Rack[]>([]);
  const [picked, setPicked] = useState<number | null>(null);
  /** Pours spent on this rack. Only the budget lessons show it. */
  const [poured, setPoured] = useState(0);
  /** Why the last pour was refused, for a screen reader. Nothing pops up. */
  const [refusal, setRefusal] = useState<string | null>(null);
  /** The taps Koda walks through with the child: from, to, from, to… */
  const [walk, setWalk] = useState<number[]>([]);
  /** Goes up when a bottle moves on its own, so the glass follows it. */
  const [beat, setBeat] = useState(0);
  /** The pour being drawn, and the stream that connects the two mouths. */
  const [pouring, setPouring] = useState<{ from: number; to: number; dir: number; angle: number; dx: number; dy: number } | null>(null);
  const [stream, setStream] = useState<{ d: string; colour: string; spine: string; length: number; end: { x: number; y: number }; fading?: boolean } | null>(null);
  const [celebrating, setCelebrating] = useState(false);
  const rackRef = useRef<HTMLDivElement | null>(null);
  const mouths = useRef(new Map<number, SVGCircleElement>());
  const bottles = useRef(new Map<number, HTMLButtonElement>());
  const alive = useRef(true);
  // Set true on *mount*, not just false on unmount. StrictMode mounts, unmounts
  // and remounts in development, so a cleanup-only guard latches false forever
  // and every pour bails after its first await — the bottle stays tilted in
  // mid-air with no stream, which is exactly what it did.
  useEffect(() => {
    alive.current = true;
    return () => { alive.current = false; };
  }, []);

  const [deal] = useState(() => Math.random().toString(36).slice(2));
  const older = useMemo(() => olderFor(lesson?.id), [lesson?.id]);

  const round = useSkillRound({
    koda,
    totalQuestions: total,
    levelNumber: lesson?.levelNumber ?? 1,
    intro: practising ? undefined : copy.audioPrompt,
    resumable: practising,
    answerSoundDelayMs: (correct) => (correct ? 560 : 240),
    nextQuestion: useCallback((index: number, pace?: Pace) => buildQuestion({ ...setup, deal, older, pace }, index), [setup, deal, older]),
    onComplete,
  });
  const question = round.question as BottleSortQuestion;
  const spec = specFor(question.specId)!;

  // Keyed on the question id alone. `question.rack` is a fresh array on every
  // build, so depending on it re-ran this effect mid-play — wiping the undo
  // history and putting the liquid back while the child was pouring.
  useEffect(() => {
    setRack(question.rack);
    setDealt(question.rack);
    setHistory([]);
    setPicked(null);
    setPoured(0);
    setRefusal(null);
    setWalk([]);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [question.id]);

  useEffect(() => () => koda.speech.stop(), [koda]);

  const chime = (type: SoundType, shape?: PourShape) => {
    if (koda.config.isEnabled("sound_chimes", true) && koda.sound.isEnabled()) koda.sound.play(type, shape);
  };
  const buzz = (kind: "tap" | "success" | "error") => {
    if (!koda.config.isEnabled("haptic_feedback", true)) return;
    if (kind === "tap") koda.haptics.tap();
    else if (kind === "success") koda.haptics.success();
    else koda.haptics.pulse("error");
  };

  /** A bottle moves by itself: a small shake for "no", a hop for "done". */
  const nudgeBottle = (index: number, frames: Keyframe[], ms: number, delay = 0) => {
    if (!animate) return;
    bottles.current.get(index)?.animate?.(frames, { duration: ms, delay, easing: "ease-out" });
    setBeat((n) => n + 1);
  };
  const shake = (index: number) => nudgeBottle(index, [0, -5, 5, -3, 0].map((x) => ({ transform: `translateX(${x}px)` })), 280);
  const hop = (index: number, delay = 0) => nudgeBottle(index, [0, -14, 0, -4, 0].map((y) => ({ transform: `translateY(${y}px)` })), 460, delay);

  /**
   * A pour that is not allowed: the bottle shakes its head, and scores nothing.
   *
   * Trying a pour to see what happens is the method, so it is never a wrong
   * answer and never a message box. Koda steps in only for the one main
   * mistake — pouring onto something that does not match.
   */
  const refuse = (why: string, index: number, mismatch = false) => {
    setRefusal(why);
    chime("error");
    buzz("error");
    shake(index);
    setPicked(null);
    if (mismatch) guide.stumbled();
  };

  /**
   * The rack from a keyboard.
   *
   * Enter and Space are left to the button, which already fires a click and so
   * runs `tap` — adding a second path here would pour twice on a real
   * keyboard. What a plain button cannot do is move between bottles without
   * tabbing through all eight, or let go of a bottle once it is picked up,
   * which is what the arrows and Escape are for.
   */
  const onRackKey = (e: React.KeyboardEvent) => {
    if (round.feedback || pouring || celebrating) return;
    const focused = [...bottles.current.entries()].find(([, node]) => node === document.activeElement);
    const here = focused ? focused[0] : 0;
    const last = rack.length - 1;

    const go = (to: number) => {
      e.preventDefault();
      bottles.current.get(Math.max(0, Math.min(last, to)))?.focus();
    };

    switch (e.key) {
      // Wraps, because a rack is a ring of choices rather than a list with
      // ends, and running off the last bottle to reach the first is a step a
      // child should not have to count.
      case "ArrowRight": case "ArrowDown": return go(here === last ? 0 : here + 1);
      case "ArrowLeft": case "ArrowUp": return go(here === 0 ? last : here - 1);
      case "Home": return go(0);
      case "End": return go(last);
      case "Escape":
        if (picked === null) return;
        e.preventDefault();
        setPicked(null);
        setRefusal(null);
        return;
      default:
    }
  };

  const tap = (index: number) => {
    if (round.feedback || pouring || celebrating) return;
    // Working through it together: only the glowing bottle answers.
    if (together.active && !together.done && !together.tap(index)) return;
    if (picked === null) {
      const why = refuseReason(rack, index, index === 0 ? 1 : 0, question.goal);
      // Only the reasons that are about the source itself stop a pick-up.
      if (why === tb("refuse.corked") || why === tb("refuse.empty") || why === tb("refuse.oneWay")) {
        refuse(why, index);
        return;
      }
      setPicked(index);
      setRefusal(null);
      chime("clink");
      guide.moved();
      return;
    }
    if (picked === index) { setPicked(null); return; }

    const why = refuseReason(rack, picked, index, question.goal);
    if (why) { refuse(why, index, rack[index].seg.length < rack[index].cap); return; }

    const from = picked;
    const next = pour(rack, from, index, question.goal);
    // Counted here rather than inside the animation, so a pour costs the same
    // whether or not it is drawn. Undo puts it back.
    const spent = poured + 1;
    setPoured(spent);
    setHistory((h) => [...h, rack]);
    setPicked(null);
    setRefusal(null);
    guide.moved();
    void runPour(from, index, next, spent);
  };

  /**
   * Tips the bottle, runs the stream, and lets the liquid arrive.
   *
   * Every judgement below happens on `next`, which `pour` already decided — so
   * the animation can only change how long the same outcome takes to appear.
   * With motion off it is applied in one step, and the resulting rack is
   * identical either way.
   */
  /** Resolves when `el` has finished transforming, or when `ms` has passed. */
  const settled = (el: HTMLElement | undefined, ms: number) =>
    new Promise<void>((resolve) => {
      if (!el) { setTimeout(resolve, ms); return; }
      let done = false;
      const finish = () => {
        if (done) return;
        done = true;
        el.removeEventListener("transitionend", onEnd);
        resolve();
      };
      const onEnd = (e: TransitionEvent) => { if (e.propertyName === "transform") finish(); };
      el.addEventListener("transitionend", onEnd);
      // A transition that never fires — reduced motion, a backgrounded tab —
      // must not strand the pour.
      setTimeout(finish, ms + 140);
    });

  const runPour = async (from: number, to: number, next: Rack, spent?: number) => {
    const finish = () => {
      setRack(next);
      void judge(next, spent);
    };
    const steps = pourSteps(rack, from, to, question.goal);
    /** The sound lasts as long as the stream, and climbs as this bottle fills. */
    const sound: PourShape = {
      seconds: 0.3 + steps.length * LAYER_MS / 1000,
      from: rack[to].seg.length / rack[to].cap,
      to: next[to].seg.length / next[to].cap,
    };
    if (!animate) { chime("pour", sound); finish(); return; }

    let dir: 1 | -1 = to >= from ? 1 : -1;
    let angle = dir * POUR_ANGLE;
    let dx = dir * 34, dy = -26;
    const srcBox = bottles.current.get(from)?.getBoundingClientRect();
    const srcMouth = mouths.current.get(from)?.getBoundingClientRect();
    const dstMouth = mouths.current.get(to)?.getBoundingClientRect();
    if (srcBox && srcMouth && dstMouth) {
      // Leave room for the entire tilted bottle at either edge of a phone.
      const bounds = rackRef.current?.getBoundingClientRect();
      if (bounds?.width) {
        const left = dstMouth.left - bounds.left;
        const right = bounds.right - dstMouth.right;
        if (Math.min(left, right) < srcBox.height + 16) dir = left > right ? 1 : -1;
      }
      const aim = aimPour(srcBox, srcMouth, dstMouth, dir);
      angle = aim.angle; dx = aim.dx; dy = aim.dy;
    }

    setPouring({ from, to, dir, angle, dx, dy });

    // Wait for the tilt to actually finish, not for a timer that guesses when.
    // A CSS transition only starts on the frame after React applies the style,
    // so a 340ms sleep measured the lip while the bottle still had a frame or
    // two to travel — the stream anchored about 11px short of the mouth and
    // then sat there, detached, for the whole pour.
    await settled(bottles.current.get(from), 340);
    if (!alive.current) return;

    const box = rackRef.current?.getBoundingClientRect();
    const a = mouths.current.get(from)?.getBoundingClientRect();
    const b = mouths.current.get(to)?.getBoundingClientRect();
    if (box && a && b) {
      const mouth = { x: a.left + a.width / 2 - box.left, y: a.top + a.height / 2 - box.top };
      const into = { x: b.left + b.width / 2 - box.left, y: b.top + b.height / 2 - box.top };
      // Liquid leaves the lip, not the middle of the mouth: with the bottle
      // tilted the mouth is nearly side-on, and the low outer edge is the only
      // part of it the liquid ever touches. Starting from the centre was why
      // the stream appeared to grow out of the neck rather than off the rim.
      const lip = { x: mouth.x + dir * a.width * 0.3, y: mouth.y + a.height * 0.22 };
      // Ending just below the rim reads as going in rather than stopping on it.
      const target = { x: into.x, y: into.y + 3 };
      setStream({
        colour: cssColour(question.hues, topRun(rack[from]).colour),
        end: target,
        ...streamPath(lip, target),
      });
    }

    chime("pour", sound);

    // The stream has to reach the other mouth before liquid appears in it, or
    // the destination fills from nothing while the ribbon is still falling.
    await wait(70);
    if (!alive.current) return;

    // Segments leave close enough together to read as one continuous stream,
    // but far enough apart that a run of three is still visibly three.
    for (const step of steps) {
      await wait(LAYER_MS);
      if (!alive.current) return;
      setRack(step);
    }

    // Let the last of the liquid land, and let the stream run dry rather than
    // blink out — a ribbon that disappears mid-frame is the single thing that
    // most made the pour read as stepped rather than poured.
    setStream((s) => (s ? { ...s, fading: true } : s));
    await wait(200);
    if (!alive.current) return;
    setStream(null);
    setPouring(null);
    await wait(280);
    if (!alive.current) return;
    finish();
  };

  /** The scoring contract, applied once the liquid has landed. */
  const judge = async (next: Rack, spent?: number) => {
    if (isSolvedRack(next, question.goal)) {
      if (animate) {
        // Let the child see the finished shelf: every bottle hops, one after another.
        setCelebrating(true);
        next.forEach((_, i) => hop(i, i * 70));
        await wait(460 + next.length * 70);
        if (!alive.current) return;
        setCelebrating(false);
      }
      chime("success");
      buzz("success");
      koda.speech.stop();
      round.submit({ correct: true, given: "every bottle one colour", expected: question.expected, title: tb("sorter.sortedTitle"), message: tb("sorter.sortedMessage") });
      return;
    }
    const finished = next.findIndex((b, i) => b.seg.length > 0 && bottleDone(question.goal, b) && !bottleDone(question.goal, rack[i]));
    if (finished >= 0) { chime("hint"); hop(finished); } else chime("clink");
    buzz("tap");
    if (isDeadlock(next, question.goal)) {
      koda.speech.stop();
      round.submit({ correct: false, given: "no pours left", expected: question.expected, errorKind: "miscounted_items", title: tb("sorter.noPoursTitle"), message: tb("sorter.noPoursMessage") });
      setRack(dealt);
      setHistory([]);
      setPoured(0);
      return;
    }
    // Spending the budget without sorting the rack ends the attempt the same
    // way a deadlock does: scored once, rack back as dealt. Checked after the
    // solved test above, so a pour that finishes on the very last of the
    // budget still counts as sorted.
    if (spent !== undefined && question.budget !== undefined && spent >= question.budget) {
      koda.speech.stop();
      round.submit({ correct: false, given: `${spent} pours`, expected: question.expected, errorKind: "miscounted_items", title: tb("sorter.outOfTitle"), message: tb("sorter.outOfMessage") });
      setRack(dealt);
      setHistory([]);
      setPoured(0);
    }
  };

  /**
   * Undo and start-over change the rack, not the score.
   *
   * The plan says to record them as support, but the shared `SupportKind`
   * union has no term for a reversal — hint, audio_replay, reveal, walkthrough
   * — and filing them under `hint` would put a step backwards into the hint
   * statistics, which is worse than not counting them. What matters either way
   * is that neither submits an answer, and neither does. Adding a kind is a
   * change to the shared learning vocabulary, to propose rather than assume.
   */
  const stepBack = (action: () => void) => {
    chime("pop");
    action();
    setRefusal(null);
    setPicked(null);
    guide.moved();
  };

  const helps = !practising && hintsEnabled;
  // Searched only for a settled rack: the half-poured ones on the way are not positions.
  const planRef = useRef<Plan | null>(null);
  if (helps && rack.length && !pouring && !celebrating) planRef.current = nextPlan(planRef.current, rack, question.goal);
  const plan = helps ? planRef.current : null;
  const hints = plan
    ? bottleHints(plan.rack, { kidTip: copy.kidTip, budget: question.budget, poured, goal: question.goal, plan })
    : [];
  const move = plan && suggestedPour(plan, question.goal, question.budget === undefined ? undefined : question.budget - poured);

  const say = (key: string) => {
    if (speechEnabled && koda.config.isEnabled("guide_voice", true)) return koda.speech.say(tb(key), { rate: speechRate });
  };
  /**
   * "Let's do it together": from the rack as it was dealt, Koda lights the way
   * for up to three pours and the child makes them. The end is always left to
   * the child, so Koda never finishes the puzzle.
   */
  const together = useTogether({
    questionId: question.id,
    order: walk,
    useSupport: round.useSupport,
    sayStart: () => say("together.start"),
    sayStep: (n) => (n < walk.length ? say(n % 2 ? "together.to" : "together.from") : undefined),
    sayDone: () => say("together.done"),
  });
  const guiding = together.active && !together.done;
  const startTogether = () => {
    const taps = (solveRack(dealt, question.goal).path ?? []).flatMap((p) => [p.from, p.to]);
    setRack(dealt);
    setHistory([]);
    setPoured(0);
    setPicked(null);
    setWalk(taps.slice(0, Math.min(6, taps.length - 1)));
    together.start();
  };
  const preview = hintsEnabled && !practising && picked !== null
    && (spec.id === "one-pour" || spec.id === "two-pours");
  const target = useMemo(() => {
    if (!dealt.length || spec.mode !== "plain" || spec.colours !== 3 || question.budget !== undefined) return null;
    return solveRack(dealt, question.goal).path?.length ?? null;
  }, [dealt, spec, question.goal, question.budget]);
  const guide = useBottleGuide({
    params,
    koda,
    practising,
    questionId: question.id,
    rungs: hints,
    round,
    progress: poured,
    target: move ? (picked === move.from ? move.to : move.from) : -1,
  });

  return (
    <SkillRound koda={koda} lesson={lesson} fallbackTitle={tb("sorter.title")} round={round} totalQuestions={total}
      prompt={promptFor(question)} onExit={() => koda.ui.exit()} hints={hints}
      guide={practising ? undefined : guide} guideMethod={bottleGuideMethod(params)}
      together={practising ? undefined : { label: tb("together.label"), start: startTogether }}
      iconName="FlaskConical" iconTone="cyan"
      onReadAloud={practising || !speechEnabled ? undefined : () => {
        round.useSupport("audio_replay");
        void koda.speech.say(promptFor(question), { rate: speechRate });
      }}>
      <section aria-label={tb("sorter.rack")} className="mx-auto flex w-full max-w-[640px] flex-col gap-4">
        <p className="sr-only" aria-live="polite">
          {tb("sorter.sortedCount", { done: String(rack.filter((b) => bottleDone(question.goal, b)).length), total: String(rack.length) })}
        </p>

        {refusal && <p role="status" className="sr-only">{refusal}</p>}
        {guiding && <TogetherCue text={tb(together.counted.length % 2 ? "together.to" : "together.from")} />}
        {together.done && !round.feedback && <TogetherCue text={tb("together.done")} />}
        {target !== null && !together.active && (
          <p aria-live="polite" className="text-center text-sm font-semibold text-indigo-700 dark:text-indigo-200">
            {tb("sorter.challenge", { target: String(target), count: String(poured) })}
          </p>
        )}
        {/* eslint-disable-next-line jsx-a11y/no-noninteractive-element-interactions */}
        <div ref={rackRef} onKeyDown={onRackKey} style={labWall}
          className="relative flex justify-center overflow-hidden rounded-3xl px-2 pb-6 pt-14 shadow-inner sm:pb-8 sm:pt-16">
          <GlassScene rack={rack} picked={picked} tilt={pouring?.angle} beat={beat} />
          {stream && (
            <svg key={`${pouring?.from}-${pouring?.to}`}
              className="pointer-events-none absolute inset-0 z-[4] h-full w-full overflow-visible" aria-hidden="true">
              <defs>
                <path id="bs-flow" d={stream.spine} fill="none" />
                {/* Revealed along its own length, so the liquid travels out of
                    the lip and falls into the other bottle. A top-down wipe
                    used to uncover the whole near-horizontal first half of the
                    arc in a single frame, which is what made the stream look
                    like it was simply switched on. A mask, not a clip, because
                    clipping ignores stroke geometry. */}
                <mask id="bs-fall" maskUnits="userSpaceOnUse">
                  {/* The same dash does both ends of the pour. Running the
                      offset down to 0 reveals the arc from the lip forward;
                      running it on to -length retracts it from the lip while
                      the tail keeps falling into the bottle, which is how a
                      pour actually stops. Fading the whole ribbon out at once
                      was the last thing that read as a switch rather than
                      liquid. */}
                  <path key={stream.fading ? "drain" : "fall"}
                    d={stream.spine} fill="none" stroke="#fff" strokeWidth="18" strokeLinecap="round"
                    strokeDasharray={stream.length}
                    strokeDashoffset={animate && !stream.fading ? stream.length : 0}>
                    {animate && (
                      <animate attributeName="stroke-dashoffset"
                        from={stream.fading ? 0 : stream.length} to={stream.fading ? -stream.length : 0}
                        dur={stream.fading ? "0.19s" : "0.16s"} fill="freeze"
                        calcMode="spline" keySplines={stream.fading ? "0.4 0 1 1" : "0.35 0 0.7 1"} keyTimes="0;1" />
                    )}
                  </path>
                </mask>
              </defs>
              <g mask="url(#bs-fall)">
                <path d={stream.d} fill={stream.colour} opacity=".95" data-stream="" />
                {/* The surface of the falling liquid. A dash running down the
                    spine is what reads as flow: without it the ribbon is a
                    rope, however fast the liquid behind it arrives. */}
                {animate && (
                  <path d={stream.spine} fill="none" stroke="#fff" strokeOpacity=".45" strokeWidth="1.6"
                    strokeLinecap="round" strokeDasharray="5 9">
                    <animate attributeName="stroke-dashoffset" from="14" to="0" dur="0.3s" repeatCount="indefinite" />
                  </path>
                )}
                {/* Where it lands. Liquid falling onto liquid throws a little
                    back up, and without it the stream just ended in mid-air at
                    the mouth — the eye reads an arrival, or it reads a pasted
                    shape. Drops arc out and fall back, and a ring spreads on
                    the surface underneath them. */}
                {animate && !stream.fading && (
                  <g>
                    <ellipse cx={stream.end.x} cy={stream.end.y} rx="1" ry="0.5"
                      fill="none" stroke="#fff" strokeOpacity=".5" strokeWidth="1.2">
                      <animate attributeName="rx" values="1;7" dur="0.42s" repeatCount="indefinite" />
                      <animate attributeName="ry" values="0.5;2.4" dur="0.42s" repeatCount="indefinite" />
                      <animate attributeName="stroke-opacity" values=".5;0" dur="0.42s" repeatCount="indefinite" />
                    </ellipse>
                    {[-1, 1, -1].map((side, n) => (
                      <circle key={n} r={1.5 - n * 0.25} fill={stream.colour} opacity=".85">
                        <animate attributeName="cx" dur="0.4s" begin={`${n * 0.13}s`} repeatCount="indefinite"
                          values={`${stream.end.x};${stream.end.x + side * (4 + n)};${stream.end.x + side * (6 + n)}`} />
                        {/* Up, then down: the drop is thrown, not slid. */}
                        <animate attributeName="cy" dur="0.4s" begin={`${n * 0.13}s`} repeatCount="indefinite"
                          values={`${stream.end.y};${stream.end.y - 5 - n};${stream.end.y + 2}`} />
                        <animate attributeName="opacity" values=".85;.7;0" dur="0.4s"
                          begin={`${n * 0.13}s`} repeatCount="indefinite" />
                      </circle>
                    ))}
                  </g>
                )}
                {/* Bubbles carried down with it, staggered so the stream never
                    shows a gap. */}
                {animate && [0, 0.11, 0.22, 0.33, 0.44].map((begin) => (
                  <circle key={begin} r="1.6" fill="#fff" opacity=".5">
                    <animateMotion dur="0.55s" begin={`${begin}s`} repeatCount="indefinite">
                      <mpath href="#bs-flow" />
                    </animateMotion>
                  </circle>
                ))}
              </g>
            </svg>
          )}
          <div className={`flex flex-wrap items-end justify-center gap-x-3 gap-y-5 ${shelfWidth(rack.length)}`}>
          {rack.map((b, i) => {
            const geo = geometry(b.cap);
            const bodyHeight = b.cap * LAYER_H;
            const middle = geo.liquidBottom - bodyHeight / 2;
            const tilted = pouring?.from === i;
            const shown = b.shown ?? b.seg.length;
            // Hidden segments sit underneath, so they are the low indices.
            const buried = b.seg.length - shown;
            const incoming = preview && picked !== null
              ? pour(rack, picked, i, question.goal)[i].seg.slice(b.seg.length) : [];
            const sorted = b.seg.length > 0 && bottleDone(question.goal, b);
            return (
              <div key={i} className="flex flex-col items-center">
              <button type="button" onClick={() => tap(i)}
                ref={(node) => { if (node) bottles.current.set(i, node); else bottles.current.delete(i); }}
                data-bottle={i} data-picked={picked === i} data-sorted={sorted}
                // Announces "pressed" when a bottle is picked up, so the
                // selection is audible and not only a raised bottle.
                aria-pressed={picked === i}
                aria-label={tb("sorter.bottle", {
                  n: String(i + 1),
                  cap: String(b.cap),
                  contents: b.seg.length ? b.seg.map((c, k) => (k < buried ? tb("sorter.hidden") : numbered(spec) ? labelFor(question.goal, spec, c) : colourName(c))).join(", ") : tb("sorter.emptyBottle"),
                })
                  + (incoming.length ? ` ${tb("sorter.preview", { n: String(incoming.length) })}` : "")
                  + (showRunCount && picked === i ? ` ${tb("sorter.willPour", { n: String(topRun(b).n) })}` : "")
                  // A child using the label instead of the picture has to be
                  // told the same rules the badges show.
                  + (b.lockedBy !== undefined && isCorked(rack, i) ? ` ${tb("sorter.corkedUntil", { n: String(b.lockedBy + 1) })}` : "")
                  + (b.oneWay ? ` ${tb("sorter.receivesOnly")}` : "")
                  + (guide.target === i ? ` ${tb("sorter.guideFocus")}` : "")}
                data-pouring={pouring?.from === i || undefined}
                style={pouring?.from === i
                  ? { transform: `translate(${pouring.dx}px, ${pouring.dy}px) rotate(${pouring.angle}deg)`, transformOrigin: `50% ${PIVOT_Y * 100}%`, zIndex: 6 }
                  : pouring?.to === i ? { zIndex: 5 }
                  : picked === i && animate && !pouring
                    ? { transform: "perspective(480px) translate3d(0,-8px,26px) rotateX(-6deg)", zIndex: 2 }
                    : undefined}
                className={`relative block ${bottleWidth(rack.length)} min-w-11 cursor-pointer rounded-xl leading-none focus:outline-none ${pouring ? "" : "focus-visible:ring-2 focus-visible:ring-indigo-500"} ${together.glowing === i && !pouring ? TOGETHER_RING : guide.target === i && !together.active ? "outline outline-4 outline-offset-4 outline-sky-400" : ""} ${picked === i && !pouring && !animate ? "-translate-y-2" : ""} ${animate ? "transition-transform duration-[340ms] ease-in-out" : ""}`}>
                <svg viewBox={`0 0 ${W} ${geo.height}`} className="h-auto w-full" aria-hidden="true">
                  <defs>
                    <clipPath id={`bs-clip-${i}`}><path d={geo.body} /></clipPath>
                    {/* Glass turns away at both edges, so a band is darker there. */}
                    <linearGradient id={`bs-sheen-${i}`} x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0" stopColor="#fff" stopOpacity=".22" />
                      <stop offset=".35" stopColor="#fff" stopOpacity=".05" />
                      <stop offset="1" stopColor="#000" stopOpacity=".07" />
                    </linearGradient>
                    <linearGradient id={`bs-round-${i}`} x1="0" y1="0" x2="1" y2="0">
                      <stop offset="0" stopColor="#000" stopOpacity=".26" />
                      <stop offset=".22" stopColor="#fff" stopOpacity=".22" />
                      <stop offset=".58" stopColor="#000" stopOpacity="0" />
                      <stop offset="1" stopColor="#000" stopOpacity=".24" />
                    </linearGradient>
                  </defs>

                  {/* Depth, without a filter. The Observation skill learned
                      what `feDropShadow` on every object costs a phone, so this
                      is two plain shapes: a contact shadow that sits the bottle
                      on the shelf rather than floating it, and a sheen down the
                      glass. Both are outside the liquid clip — they are the
                      glass, not what is in it. */}
                  <ellipse cx="30" cy={geo.liquidBottom + 3} rx="21" ry="2.6"
                    className="fill-amber-950/30" />
                  <path d={geo.body} className="fill-white/60" />
                  <path d={geo.body} fill={`url(#bs-round-${i})`} opacity=".55" />
                  {!pouring && Array.from({ length: b.cap - b.seg.length }, (_, slot) => {
                    const y = geo.liquidBottom - (b.seg.length + slot + 1) * LAYER_H;
                    const colour = incoming[slot];
                    return colour === undefined
                      ? <path key={slot} d={`M44 ${y} h7`} stroke="#64748b" strokeWidth="1.6" strokeLinecap="round" />
                      : <g key={slot} data-preview={i}>
                          <rect x="9" y={y + 1} width="42" height={LAYER_H - 2} rx="6"
                            fill={cssColour(question.hues, colour)} fillOpacity=".32" stroke="currentColor" strokeDasharray="3 3" />
                          <path d={`M30 ${y + 5} v11 m-5 -5 l5 5 5 -5`} stroke="currentColor" strokeWidth="2" fill="none" />
                        </g>;
                  })}

                  {/* Two groups, not one. `clip-path` resolves in the user
                      space the element's own `transform` establishes, so a clip
                      and a rotation on the same <g> rotate together: the tilted
                      bottle's liquid was being clipped to a spun copy of the
                      body outline, which let it draw outside the glass. The
                      clip stays still on the outer group; only the liquid
                      counter-rotates inside it. */}
                  <g clipPath={`url(#bs-clip-${i})`}>
                  <g transform={tilted
                    ? `rotate(${-pouring.angle} 30 ${middle}) translate(30 ${middle}) scale(4 ${0.31 + 46 / bodyHeight}) translate(-30 ${-middle})`
                    : undefined}>
                    {b.seg.map((colour, k) => {
                      const y = geo.liquidBottom - (k + 1) * LAYER_H;
                      if (k < buried) {
                        return (
                          <g key={k}>
                            <rect x="0" y={y} width={W} height={LAYER_H} className="fill-slate-300 dark:fill-slate-700" />
                            {/* A question mark, so a covered segment reads as
                                "not known yet" rather than as a grey colour the
                                child is meant to sort. */}
                            <text x="30" y={y + LAYER_H / 2 + 5} textAnchor="middle"
                              className="fill-slate-500 text-[14px] font-bold dark:fill-slate-400">?</text>
                          </g>
                        );
                      }
                      const arriving = pouring?.to === i && k === b.seg.length - 1;
                      const draining = pouring?.from === i && k === b.seg.length - 1;
                      return (
                        <g key={k}>
                          <rect x="0" y={y} width={W} height={LAYER_H} fill={cssColour(question.hues, colour)}>
                            {animate && arriving && (
                              <>
                                <animate attributeName="y" from={y + LAYER_H} to={y} dur="0.11s" fill="freeze"
                                  calcMode="spline" keySplines="0.2 0.8 0.3 1" keyTimes="0;1" />
                                <animate attributeName="height" from="0" to={LAYER_H} dur="0.11s" fill="freeze"
                                  calcMode="spline" keySplines="0.2 0.8 0.3 1" keyTimes="0;1" />
                              </>
                            )}
                            {/* The band leaving the tilted bottle thins out as
                                it goes, so the two ends of the stream move
                                together instead of the source snapping empty. */}
                            {animate && draining && (
                              <animate attributeName="height" from={LAYER_H} to={LAYER_H * 0.55} dur="0.11s" fill="freeze" />
                            )}
                          </rect>
                          {/* Curved boundaries keep equal measures visible. */}
                          {!pouring && k === b.seg.length - 1 && (
                            <ellipse cx="30" cy={y} rx="24" ry="4" fill={cssColour(question.hues, colour)} />
                          )}
                          <ellipse cx="30" cy={y} rx="24" ry={pouring ? 1 : 4} fill="white" opacity=".3" />
                          <path d={`M6 ${y} q24 8 48 0`} stroke="#fff" strokeOpacity=".6" fill="none" />
                          <rect x="0" y={y} width={W} height={LAYER_H} fill={`url(#bs-round-${i})`} />
                          {!tilted && bubbles && bubblesFor(k, y).map((bub) => (
                            <circle key={bub.key} cx={bub.cx} cy={bub.from} r={bub.r} fill="#fff" opacity=".45">
                              <animate attributeName="cy" from={bub.from} to={bub.to} dur="3.6s" begin={`${bub.delay}s`} repeatCount="indefinite" />
                              <animate attributeName="opacity" values=".05;.5;0" dur="3.6s" begin={`${bub.delay}s`} repeatCount="indefinite" />
                            </circle>
                          ))}
                          {/* A shape says which colour; a number says which
                              *order*. From level 25 the order is the lesson, so
                              the segment wears the thing being sorted — 1 2 3 4,
                              or the fraction — and the shape would only be
                              another name for the same colour. */}
                          {tilted ? null : !numbered(spec) ? (
                            <path d={GLYPH[shapeOf(colour)]} transform={`translate(30 ${y + LAYER_H / 2})`} fill="#fff" fillOpacity=".92" />
                          ) : (
                            <text x="30" y={y + LAYER_H / 2 + 5} textAnchor="middle"
                              className="fill-white text-[13px] font-bold tabular-nums">
                              {labelFor(question.goal, spec, colour)}
                            </text>
                          )}
                        </g>
                      );
                    })}
                  </g>
                    {/* Gloss, over the liquid: it is the glass in front of it. */}
                    <rect x="11" y={geo.bodyTop + 4} width="6" height={b.cap * LAYER_H - 18} rx="3" fill="#fff" opacity=".42" />
                    <rect x="46" y={geo.bodyTop + 10} width="2.6" height={b.cap * LAYER_H - 30} rx="1.3" fill="#fff" opacity=".2" />
                    <rect x="24" y={NECK_TOP + 8} width="3" height={NECK_H + 6} rx="1.5" fill="#fff" opacity=".35" />
                    {/* The sheen: brightest where the glass turns toward the
                        light, fading before it reaches the far edge. */}
                    <rect x="6" y={geo.bodyTop} width="48" height={b.cap * LAYER_H} fill={`url(#bs-sheen-${i})`} />
                  </g>

                  <path d={geo.outline} fill="none" strokeWidth="1.5" strokeLinecap="round"
                    className={sorted ? "stroke-emerald-500" : picked === i ? "stroke-indigo-500" : "stroke-slate-400 dark:stroke-slate-500"} />
                  {/* The mouth. Read as an opening seen slightly from above,
                      not a cap: a glass rim ring, a genuinely darker bore
                      inside it, and a highlight where the light catches the
                      near edge. Earlier tries were a black disc, then a
                      swollen cap, then a rim so pale the bottle looked shut. */}
                  <g className={sorted ? "text-emerald-500" : picked === i ? "text-indigo-500" : "text-slate-500 dark:text-slate-400"}>
                    {/* Glass thickness below the lip, where the neck widens out. */}
                    <rect x={NECK_L - 0.5} y={NECK_TOP + 4.5} width={NECK_R - NECK_L + 1} height="3.5" rx="1.2"
                      fill="currentColor" opacity=".35" />
                    {/* The rim, drawn as a ring: outer edge, then the bore. */}
                    <ellipse cx="30" cy={NECK_TOP + 1} rx={(NECK_R - NECK_L) / 2 + 1.6} ry="3"
                      fill="currentColor" opacity=".7" />
                    <ellipse cx="30" cy={NECK_TOP + 0.2} rx={(NECK_R - NECK_L) / 2 + 1.6} ry="2.9"
                      className="fill-slate-100" />
                    <ellipse cx="30" cy={NECK_TOP + 0.4} rx={(NECK_R - NECK_L) / 2 - 1.8} ry="1.7"
                      className="fill-slate-400 dark:fill-slate-900" opacity=".8" />
                    {/* Down the bore: darker at the back, so it reads as depth. */}
                    <ellipse cx="30" cy={NECK_TOP - 0.1} rx={(NECK_R - NECK_L) / 2 - 2.4} ry="1.1"
                      className="fill-slate-600 dark:fill-slate-950" opacity=".55" />
                    <ellipse cx="26.5" cy={NECK_TOP - 1} rx="2.6" ry=".8" fill="#fff" opacity=".75" />
                  </g>
                  {/* Level 9 asks the child to notice a run travels as one, so
                      the count appears the moment they commit to it. */}
                  {showRunCount && picked === i && topRun(b).n > 0 && (
                    <text x="30" y={geo.bodyTop - 8} textAnchor="middle" data-run-count={topRun(b).n}
                      className="fill-indigo-600 text-[13px] font-bold dark:fill-indigo-300">{topRun(b).n}</text>
                  )}
                  {/* A rule the child cannot see is a rule that feels unfair.
                      A corked bottle wears its cork until the bottle it waits
                      on is finished; a receive-only bottle wears the arrow
                      that says liquid goes in and never comes out. Both sit on
                      the shoulder, where a bottle has headroom whatever it
                      holds, on a disc so they stay legible over liquid. Both
                      are in the accessible name too, and the refusal explains
                      itself if the child tries anyway. */}
                  {b.lockedBy !== undefined && isCorked(rack, i) && (
                    <g data-locked={i}>
                      <circle cx="30" cy={geo.bodyTop + 9} r="11" className="fill-white/85 dark:fill-slate-900/85" />
                      <g className="text-rose-600 dark:text-rose-400">
                        <path d={`M26 ${geo.bodyTop + 6} v-2.5 a4 4 0 0 1 8 0 v2.5`} fill="none"
                          stroke="currentColor" strokeWidth="2.2" />
                        <rect x="23.5" y={geo.bodyTop + 6} width="13" height="9.5" rx="2" fill="currentColor" />
                      </g>
                    </g>
                  )}
                  {b.oneWay && (
                    <g data-one-way={i}>
                      <circle cx="30" cy={geo.bodyTop + 9} r="11" className="fill-white/85 dark:fill-slate-900/85" />
                      <path d={`M30 ${geo.bodyTop + 3} v9 M25.5 ${geo.bodyTop + 8} l4.5 4.5 4.5 -4.5`}
                        fill="none" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round"
                        className="stroke-sky-600 dark:stroke-sky-400" />
                    </g>
                  )}
                  {sorted && (
                    <g fill="#fff" stroke="#059669" strokeWidth="1.1">
                      {animate && !pouring && history.length > 0 && history[history.length - 1][i] && !bottleDone(question.goal, history[history.length - 1][i]) && (
                        <animateTransform attributeName="transform" type="translate"
                          values="0 8;0 -3;0 0" dur=".55s" />
                      )}
                      <path d="M49 3 Q50 10 56 11 Q50 12 49 19 Q48 12 42 11 Q48 10 49 3Z" />
                      <path d="M12 12 Q13 17 17 18 Q13 19 12 24 Q11 19 7 18 Q11 17 12 12Z" />
                    </g>
                  )}
                  <circle r="0.4" cx="30" cy={NECK_TOP} fill="none" data-mouth={i}
                    ref={(node) => { if (node) mouths.current.set(i, node); else mouths.current.delete(i); }} />
                </svg>
              </button>
              <LabShelf n={i + 1} />
              </div>
            );
          })}
          </div>
        </div>

        {question.budget !== undefined && (
          <p data-budget={question.budget} aria-live="polite"
            className={`text-center text-sm font-semibold tabular-nums ${
              poured >= question.budget ? "text-rose-600 dark:text-rose-400"
                : poured >= question.budget - 2 ? "text-indigo-600 dark:text-indigo-300"
                : "text-slate-600 dark:text-slate-300"}`}>
            {tb("sorter.pours", { poured: String(poured), budget: String(question.budget) })}
          </p>
        )}

        <div className="flex justify-center gap-2">
          <button type="button" data-action="undo" disabled={!history.length || !!round.feedback || guiding}
            onClick={() => stepBack(() => { setRack(history[history.length - 1]); setHistory((h) => h.slice(0, -1)); setPoured((n) => Math.max(0, n - 1)); })}
            className="min-h-11 rounded-xl border border-slate-300 px-4 text-sm font-semibold text-slate-700 disabled:opacity-40 dark:border-slate-600 dark:text-slate-200">
            {tb("sorter.undo")}
          </button>
          <button type="button" data-action="reset" disabled={!!round.feedback || guiding}
            onClick={() => stepBack(() => { setRack(dealt); setHistory([]); setPoured(0); })}
            className="min-h-11 rounded-xl border border-slate-300 px-4 text-sm font-semibold text-slate-700 disabled:opacity-40 dark:border-slate-600 dark:text-slate-200">
            {tb("sorter.startOver")}
          </button>
        </div>
      </section>
    </SkillRound>
  );
};
