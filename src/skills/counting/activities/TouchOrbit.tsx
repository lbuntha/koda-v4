import { preKRange } from "../internal/preK";
import { countingExample } from "../internal/countingExamples";
import React, { useCallback, useEffect, useRef, useState } from "react";
import { motion } from "motion/react";
import { ChevronDown } from "lucide-react";
import type { ActivityProps, PrintedQuestion } from "../../types";
import {
  SkillRound,
  SPRING,
  guideSetup,
  useGuide,
  composeHints,
  idleFloat,
  playCopy,
  stagger,
  useMotionOK,
  useSkillRound,
  useSpokenFinish,
  type RoundQuestion,
  isPractice,
  modeAt,
  playChrome,
  countInRange,
  useTogether,
  preferInterests,
  TogetherCue,
  TOGETHER_RING,
  TOGETHER_WAITING,
  adaptRange,
  type Pace,
} from "../../kit";
import { themeSystem } from "../../../lib/themeSystem";
import { PREDEFINED_ASSETS, type PredefinedAsset } from "../internal/data/countingAssets";
import { SvgAsset } from "../../../assets/svg";
import {
  COUNTABLE,
  COUNTABLE_COMPACT,
  COUNT_BADGE,
  SCENE,
} from "../internal/data/countingLayout";
import { isWander, nextTarget, numberWord } from "../internal/guide/countGuide";
import { tc, thing } from "../internal/i18n";
import { useT } from "../../../lib/i18n";

/**
 * Touch each thing and count as you go.
 *
 * The one-to-one lessons: a row, a scatter, or two groups to compare. Tapping is
 * the point — a child who counts by pointing is doing the thing the concept is
 * named after, and the tag numbers stop them counting one twice.
 */

export type OrbitMode = "row" | "scatter" | "compare";
type Layout = "cluster" | "line" | "circle" | "pairs" | "scattered" | "column";

export interface OrbitSetup {
  mode?: OrbitMode;
  countRange?: [number, number];
  /** `scatter`: bounds and spacing, in percent. */
  scatter?: {
    top?: [number, number];
    left?: [number, number];
    rotate?: [number, number];
    minDistance?: number;
  };
  /** `compare`: which outcomes may come up, and by how much they differ. */
  preK?: boolean;
  compareModes?: ("SAME" | "A_MORE" | "B_MORE")[];
  biasedRange?: [number, number];
  diffRange?: [number, number];
  questionsPerRound?: number;
  /**
   * Pause after the final tap before the round reacts, in ms.
   *
   * Display timing rather than pedagogy, so a lesson may tune it — and a test
   * may set it to 0 rather than spending a real second per question waiting for
   * an animation it is not asserting on.
   */
  settleMs?: number;
}

export interface TouchOrbitParams extends OrbitSetup {
  /** Counting nests a level's generator settings under `question`. */
  question?: OrbitSetup;
}

interface Placement {
  top: string;
  left: string;
  rotate: string;
}

interface OrbitQuestion extends RoundQuestion {
  mode: OrbitMode;
  asset: PredefinedAsset;
  count: number;
  /** `scatter` only. */
  places?: Placement[];
  /** `compare` only. */
  compare?: {
    stage?: "more" | "same" | "mixed";
    countA: number;
    countB: number;
    assetA: PredefinedAsset;
    assetB: PredefinedAsset;
    layoutA: Layout;
    layoutB: Layout;
    answer: "A" | "B" | "SAME";
  };
}

const LAYOUTS: Layout[] = ["cluster", "line", "circle", "pairs", "scattered", "column"];

const randomInt = (lo: number, hi: number) => lo + Math.floor(Math.random() * (hi - lo + 1));
const rangeOr = (range: [number, number] | undefined, lo: number, hi: number) =>
  randomInt(range?.[0] ?? lo, range?.[1] ?? hi);
const sample = <T,>(items: readonly T[]): T => items[Math.floor(Math.random() * items.length)];

/**
 * "rocket", in the language on screen. Each form is written out in the
 * catalogs rather than derived: a derived English singular once asked a child
 * to "touch every leave", and the prompt is also what the recorded voice says.
 */
const singular = (asset: PredefinedAsset): string => thing(asset, "one");
const plural = (asset: PredefinedAsset): string => thing(asset, "many");

/**
 * Placements that do not overlap, so nothing hides behind anything else.
 *
 * A jittered grid rather than random sampling. The scene is divided into as many
 * cells as there are objects, the cells are shuffled, and each object sits near
 * the middle of its own cell — so separation is guaranteed by construction, at
 * any screen width and for any count, while the jitter keeps the arrangement
 * from looking like a spreadsheet.
 *
 * The previous version drew random points and rejected ones that were too close.
 * That reads as the obvious approach and it fails in a way that is easy to miss:
 * when it cannot find a legal spot it has to place the object *somewhere*, and
 * the fallback overlaps. Measuring real rendered boxes showed ten overlapping
 * pairs across five questions at one window size and none at another — the bug
 * was invisible on the machine it was written on.
 *
 * Each point is the object's *centre*; the render translates by -50%.
 */
const scatterPlaces = (count: number, setup: OrbitSetup["scatter"]): Placement[] => {
  const [topLo, topHi] = setup?.top ?? [16, 84];
  const [leftLo, leftHi] = setup?.left ?? [12, 88];

  /* Wider than tall, so the grid gets more columns than rows — matching the
     shape of the scene keeps the cells nearer to square, and square cells are
     what leave room for a square object. */
  const cols = Math.max(1, Math.min(count, Math.ceil(Math.sqrt(count * 2))));
  const rows = Math.ceil(count / cols);

  const cellW = (leftHi - leftLo) / cols;
  const cellH = (topHi - topLo) / rows;

  /*
   * How far an object may stray from its cell's centre.
   *
   * An eighth, because two neighbours can each stray *towards* each other: the
   * closest they ever get is `cell - 2 × jitter`, so a jitter of a third leaves
   * them only a third of a cell apart. On an 820px window that was 48px between
   * centres of 80px objects, and they overlapped — a grid does not save you if
   * the jitter is allowed to undo it. An eighth keeps three quarters of the cell
   * as guaranteed clearance, which stays wider than the object at every step of
   * the size ladder.
   */
  const jitterX = cellW / 8;
  const jitterY = cellH / 8;

  const cells: { r: number; c: number }[] = [];
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) cells.push({ r, c });

  // Fisher-Yates, so which cells go unused varies — the last row is not always
  // the empty one, and `.sort(() => Math.random() - 0.5)` is not a shuffle.
  for (let i = cells.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [cells[i], cells[j]] = [cells[j], cells[i]];
  }

  return cells.slice(0, count).map(({ r, c }) => ({
    left: `${leftLo + cellW * (c + 0.5) + (Math.random() * 2 - 1) * jitterX}%`,
    top: `${topLo + cellH * (r + 0.5) + (Math.random() * 2 - 1) * jitterY}%`,
    rotate: `${rangeOr(setup?.rotate, -12, 12)}deg`,
  }));
};

export const buildQuestion = (setup: OrbitSetup & { pace?: Pace }, index: number): OrbitQuestion => {
  /** How the round is going (kit `roundPace`), passed in by the round; never set by a lesson. */
  const pace = setup.pace;
  const locked = Boolean((setup as { seed?: string }).seed);
  const mode = modeAt<OrbitMode>(
    { mode: setup.mode, modes: (setup as { modes?: OrbitMode[] }).modes },
    index,
    "row",
  );
  // What the child likes comes up more often (kit `preferInterests`).
  const assets = preferInterests(PREDEFINED_ASSETS, (a) => a.interests, { skillId: "counting" });
  const asset = sample(assets);
  const base = { id: `q${index}-${Date.now().toString(36)}`, taskKind: `count_objects_${mode}`, asset };

  if (mode === "compare") {
    if (setup.preK) {
      // One-based rounds. Introduce equality before offering all three choices.
      const stage = index <= 2 ? "more" : index === 3 ? "same" : "mixed";
      const large = index === 1 ? 4 : index === 2 ? 3 : randomInt(2, 4);
      const equal = stage === "same" || (stage === "mixed" && Math.random() < 1 / 3);
      const small = equal ? large : index === 1 ? 1 : large - 1;
      const [countA, countB] = Math.random() < 0.5 ? [large, small] : [small, large];
      const answer = equal ? "SAME" : countA > countB ? "A" : "B";
      return {
        ...base, mode, count: countA, expected: answer,
        compare: { stage, countA, countB, assetA: asset, assetB: asset,
          layoutA: "pairs", layoutB: "pairs", answer },
      };
    }
    const outcome = sample(setup.compareModes ?? ["SAME", "SAME", "A_MORE", "B_MORE"]);
    const [dLo, dHi] = setup.diffRange ?? [1, 2];
    let countA = rangeOr(setup.countRange, 3, 8);
    let countB = countA;

    if (outcome === "A_MORE") {
      countA = rangeOr(setup.biasedRange, 4, 8);
      countB = countA - randomInt(dLo, Math.min(dHi, countA - 2));
    } else if (outcome === "B_MORE") {
      countB = rangeOr(setup.biasedRange, 4, 8);
      countA = countB - randomInt(dLo, Math.min(dHi, countB - 2));
    }

    // Different arrangements on purpose: conservation is the idea that moving
    // things around does not change how many there are.
    const [layoutA, layoutB] = [...LAYOUTS].sort(() => Math.random() - 0.5);
    const assetB = Math.random() > 0.5 ? asset : sample(assets);
    const answer = countA === countB ? "SAME" : countA > countB ? "A" : "B";

    return {
      ...base,
      mode,
      count: countA,
      expected: answer,
      compare: { countA, countB, assetA: asset, assetB, layoutA, layoutB, answer },
    };
  }

  const count = setup.preK ? rangeOr(preKRange(mode, index), 1, 5) : countInRange(setup.countRange && adaptRange(setup.countRange, pace, locked), mode === "scatter" ? [5, 8] : [3, 7]);
  return {
    ...base,
    mode,
    count,
    expected: String(count),
    itemCount: count,
    places: mode === "scatter" ? scatterPlaces(count, setup.scatter) : undefined,
  };
};

/** Arrangements, widened for 56px objects — the old maxima were set for 40px. */
const LAYOUT_CLASS: Record<Layout, string> = {
  cluster: "flex flex-wrap gap-2 justify-center max-w-[240px]",
  line: "flex gap-2.5 items-center justify-center flex-wrap max-w-[280px]",
  circle: "flex flex-wrap gap-3 justify-center max-w-[250px]",
  pairs: "grid grid-cols-2 gap-2.5 justify-center",
  scattered: "flex flex-wrap gap-3 justify-center max-w-[260px]",
  column: "flex flex-col gap-2 items-center justify-center",
};

/** One group of things to tap, in whichever arrangement the question chose. */
const TapGroup: React.FC<{
  count: number;
  asset: PredefinedAsset;
  layout: Layout;
  tapped: number[];
  onTap: (index: number) => void;
  tone: "pink" | "cyan";
  /** "Together": the object to tap next here, or -1. */
  glowing?: number;
  /** "Together" is on: objects not yet reached are shown quietly. */
  walking?: boolean;
}> = ({ count, asset, layout, tapped, onTap, tone, glowing = -1, walking = false }) => (
  <div className={LAYOUT_CLASS[layout]}>
    {Array.from({ length: count }, (_, i) => {
      const on = tapped.includes(i);
      return (
        <motion.button
          key={i}
          onClick={() => onTap(i)}
          whileHover={{ scale: 1.08 }}
          whileTap={{ scale: 0.85, rotate: i % 2 === 0 ? -4 : 4 }}
          initial={{ opacity: 0, scale: 0.6 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ ...SPRING.enter, delay: stagger(i) }}
          aria-label={`${tc(on ? "orbit.objectCounted" : "orbit.object", { thing: singular(asset), n: i + 1 })}${
            glowing === i ? `, ${tc("orbit.together.tap")}` : ""
          }`}
          /* Same treatment as the scattered scene: the object is the target, not
             a chip around it, and 56px is what a small hand can hit reliably in
             a two-column comparison. */
          className={`relative ${COUNTABLE_COMPACT} flex items-center justify-center rounded-full ${
            glowing === i ? `${TOGETHER_RING} animate-pulse` : walking && !on ? TOGETHER_WAITING : ""
          }`}
        >
          <span
            className={`block w-full h-full transition-[filter,opacity] duration-200 ${
              on ? "opacity-55 saturate-[0.35]" : "drop-shadow-[0_3px_8px_rgba(0,0,0,0.18)]"
            }`}
          >
            <SvgAsset id={asset.id} size="100%" title={singular(asset)} />
          </span>
          {on && (
            <motion.span
              initial={{ scale: 0, rotate: -20 }}
              animate={{ scale: 1, rotate: 0 }}
              transition={SPRING.celebrate}
              className={`${COUNT_BADGE} text-white ${
                tone === "pink" ? "bg-pink-600" : "bg-cyan-600"
              }`}
            >
              {tapped.indexOf(i) + 1}
            </motion.span>
          )}
        </motion.button>
      );
    })}
  </div>
);

/**
 * What to say to a child who is stuck on this question.
 *
 * Pure and exported so the wording can be tested against the question it is
 * about — a hint that says "you have touched 3" when four are tagged is worse
 * than no hint, and that is exactly the kind of drift a rendered test misses.
 *
 * Written off live tap counts rather than off the question alone: the second
 * rung's job is to tell the child what to do *next*, and next depends on what
 * they have already done.
 */
/** The question in words, as the round says it. */
export const promptFor = (q: OrbitQuestion): string =>
  q.mode === "compare"
    ? q.compare?.stage
      ? tc(q.compare.stage === "more" ? "orbit.moreTap" : q.compare.stage === "same" ? "orbit.sameTap" : "orbit.mixedTap")
      : q.compare!.answer === "SAME"
      ? tc("orbit.promptCompareSame")
      : tc("orbit.promptCompareMore")
    : q.mode === "scatter"
      ? tc("orbit.promptScatter", { thing: singular(q.asset) })
      : tc("orbit.promptRow", { thing: singular(q.asset) });

/**
 * On paper.
 *
 * "Touch every fish" is an instruction to a finger. What survives is the
 * question underneath it — how many are there — and that only works because the
 * fish come with it: see `figureFor`. Without the objects printed this would be
 * the emptiest sheet in the app, which is why counting could not print at all
 * until the figures existed.
 */
export const printedFor = (q: OrbitQuestion): PrintedQuestion => {
  if (q.mode === "compare") {
    const { answer } = q.compare!;
    return {
      text: tc("orbit.printedCompare"),
      answer: tc(answer === "SAME" ? "orbit.printedSame" : answer === "A" ? "orbit.printedFirst" : "orbit.printedSecond"),
    };
  }
  return { text: tc("orbit.printedHowMany", { things: plural(q.asset) }), answer: String(q.count) };
};

/** How the technique goes, in paper words. */
export const methodFor = (q: OrbitQuestion): string[] =>
  q.mode === "compare"
    ? [tc("orbit.methodCompare1"), tc("orbit.methodCompare2"), tc("orbit.methodCompare3")]
    : [tc("orbit.methodCount1"), tc("orbit.methodCount2"), tc("orbit.methodCount3")];

/**
 * The objects, printed to be counted.
 *
 * The skill's own artwork, which is drawn in `currentColor` — so on paper it
 * comes out as black line art rather than as eight colours a school printer
 * would charge for.
 *
 * Laid out in a wrapped row rather than scattered as the round scatters them:
 * on screen the scatter is the difficulty, and on paper it is a page a child
 * cannot mark off in order and an adult cannot check.
 */
export const figureFor = (q: OrbitQuestion): React.ReactNode => {
  const group = (asset: PredefinedAsset, count: number, key: string) => (
    <span key={key} className="inline-flex max-w-[16rem] flex-wrap gap-1.5 rounded border border-slate-300 p-2">
      {Array.from({ length: count }, (_, i) => (
        <SvgAsset key={i} id={asset.id} className="h-6 w-6 text-slate-900" />
      ))}
    </span>
  );

  if (q.mode === "compare") {
    const { assetA, countA, assetB, countB } = q.compare!;
    return (
      <span className="inline-flex items-start gap-4">
        {group(assetA, countA, "a")}
        {group(assetB, countB, "b")}
      </span>
    );
  }
  return group(q.asset, q.count, "one");
};

export function orbitHints(
  question: OrbitQuestion,
  state: { tapped: number; tappedA: number; tappedB: number; kidTip?: string },
): string[] {
  const one = singular(question.asset);
  const many = plural(question.asset);

  if (question.mode === "compare") {
    const c = question.compare!;
    if (c.stage) return composeHints(tc("orbit.pairTip"), tc("orbit.extraTip"),
      c.stage === "more" ? tc("orbit.moreTap") : tc("orbit.equalTip"));
    const counted = state.tappedA > 0 || state.tappedB > 0;
    return composeHints(
      state.kidTip ?? tc("orbit.hintCompareTip"),
      counted
        ? tc("orbit.hintCompareCounted", { a: state.tappedA, b: state.tappedB })
        : tc("orbit.hintCompareStart"),
      // The two counts, not the verdict: counting is the work and deciding
      // which is bigger is the question. A rung that answered it would leave
      // nothing to answer.
      tc("orbit.hintCompareCounts", { a: c.countA, b: c.countB }),
    );
  }

  const left = question.count - state.tapped;
  const next = numberWord(state.tapped + 1);

  if (question.mode === "scatter") {
    return composeHints(
      state.kidTip ?? tc("orbit.hintScatterTip"),
      state.tapped === 0
        ? tc("orbit.hintScatterStart", { thing: one })
        : tc("orbit.hintScatterGoing", { tapped: state.tapped, next }),
      // Reaching the total is the answer here — the round is scored by touching
      // every one, not by naming a number — so the last rung may say it.
      left === 1
        ? tc("orbit.hintScatterLastOne", { thing: one, word: numberWord(question.count) })
        : tc("orbit.hintScatterLeft", { left, things: many, count: question.count }),
    );
  }

  return composeHints(
    state.kidTip ?? tc("orbit.hintRowTip"),
    state.tapped === 0
      ? tc("orbit.hintRowStart", { thing: one, word: numberWord(1) })
      : tc("orbit.hintRowGoing", { tapped: state.tapped, thing: one, next }),
    tc("orbit.hintRowAll", { thing: one, count: question.count }),
  );
}

export const TouchOrbit: React.FC<ActivityProps<TouchOrbitParams>> = ({
  params,
  koda,
  onComplete,
  lesson,
}) => {
  // Re-render when the language changes: every line below reads the catalog.
  useT();
  const setup: OrbitSetup = { ...params, ...params.question };
  const total = setup.questionsPerRound ?? 5;
  /** The lesson's own child-facing copy: the spoken intro, and hint rung one. */
  const copy = playCopy(params);
  /** Practice takes the scaffolding away: no hints, no explanation, no voice. */
  const practising = isPractice(setup as { practice?: boolean });

  const early = Boolean(lesson?.preK && !practising);
  const preK = early && setup.mode === "compare";
  const [tapped, setTapped] = useState<number[]>([]);
  const [tappedA, setTappedA] = useState<number[]>([]);
  const [tappedB, setTappedB] = useState<number[]>([]);
  const [nextStep, setNextStep] = useState<{ kind: string; kidMessage: string } | undefined>();

  /**
   * The count-along: which object was last touched, and what number it made.
   *
   * The point of this activity is one-to-one correspondence — that *this* fish
   * is number four — and a badge that simply appears does not show the child the
   * link being made. Floating the number up out of the object they just touched,
   * at the same moment the voice says it, is the correspondence made visible.
   */
  const [lastTap, setLastTap] = useState<{ index: number; n: number; key: number } | null>(null);
  const tapSeq = useRef(0);
  /** Hops across the scene on this question. One is a shrug; two is a signal. */
  const wanders = useRef(0);
  const motionOK = useMotionOK();
  /*
   * The last number has to be *heard* before the round reacts to it.
   *
   * See `useSpokenFinish`. Cancelled whenever the scene resets, so a clip that
   * resolves late cannot finish a question that is no longer on screen.
   */
  const finishing = useSpokenFinish({ floorMs: setup.settleMs });

  const round = useSkillRound({
    koda,
    resumable: practising,
    totalQuestions: total,
    levelNumber: lesson?.levelNumber ?? 1,
    // The lesson's own spoken instruction, said once as the round opens.
    intro: practising || preK ? undefined : copy.audioPrompt,
    // eslint-disable-next-line react-hooks/exhaustive-deps
    nextQuestion: useCallback((index: number, pace?: Pace) => buildQuestion({ ...setup, pace, preK: early }, index), [params, early]),
    onComplete: (result) => {
      void koda.progress.nextStep().then((r) => setNextStep(r ?? undefined));
      onComplete(result);
    },
  });

  const question = round.question as OrbitQuestion;

  /**
   * The offline coach.
   *
   * Off unless the lesson asks for it, and off in practice — practice is the
   * lesson with the scaffolding taken away, and a tutor that leans in uninvited
   * is the largest piece of scaffolding this activity has. Row mode only: every
   * line it says is about a left-to-right route through a row, and the scatter
   * has no such thing.
   */
  // This preference controls automatic coaching. The worked example is available on request.
  const guideCfg = guideSetup(params);
  const guided =
    !practising &&
    (guideCfg.enabled ?? false) &&
    // A parent's switch, in the Skill Manager beside the badges and the voice.
    // Some children find being interrupted worse than being stuck.
    koda.config.isEnabled("guide_coach", true);

  /*
   * Where the coach points, per mode.
   *
   * A row or a scatter has a next object; a comparison has a next *group*, so
   * the target is a side — 0 for the left, 1 for the right — and the scene
   * rings the whole group rather than one butterfly inside it. Different index
   * spaces, but the same promise: whatever rung two lights is the thing to
   * touch next.
   */
  const guideTarget = preK ? -1 :
    question.mode === "compare"
      ? tappedA.length < (question.compare?.countA ?? 0)
        ? 0
        : tappedB.length < (question.compare?.countB ?? 0)
          ? 1
          : -1
      : nextTarget(question.count, tapped);

  const counted =
    question.mode === "compare" ? tappedA.length + tappedB.length : tapped.length;

  /*
   * "Count together" for a comparison, after a second wrong answer. Counting
   * the row or the scatter cannot go wrong (the last tap finishes it), so only
   * here. Both groups are cleared; the child taps the left group with Koda,
   * then the right, each counted from one, and Koda says both totals. Which
   * side has more is still the child's to say.
   */
  const countA = question.compare?.countA ?? 0;
  const countB = question.compare?.countB ?? 0;
  const togetherOrder = question.mode === "compare" ? Array.from({ length: countA + countB }, (_, i) => i) : [];
  const together = useTogether({
    questionId: question.id,
    order: togetherOrder,
    useSupport: round.useSupport,
    sayStart: () => koda.speech.say(tc("orbit.together.start")),
    sayStep: (n) => koda.speech.say(numberWord(n <= countA ? n : n - countA)),
    // Three short lines rather than one with two numbers in it: each is a
    // fixed sentence the owner can record once in Voice Studio.
    sayDone: async () => {
      if (preK) return void await koda.speech.say(promptFor(question));
      await koda.speech.say(tc("orbit.together.left", { a: countA }));
      await koda.speech.say(tc("orbit.together.right", { b: countB }));
      await koda.speech.say(tc("orbit.together.choose"));
    },
    onStep: () => {
      playChrome(koda, "pop");
      koda.haptics.tap();
    },
  });
  const answerWaits = together.active && !together.done;
  /** A tap during "together": only the glowing object counts. */
  const tapTogether = (side: "A" | "B", i: number) => {
    const overall = side === "A" ? i : countA + i;
    if (!together.tap(overall)) return;
    if (side === "A") setTappedA((prev) => [...prev, i]);
    else setTappedB((prev) => [...prev, i]);
  };

  const hints = practising
    ? []
    : orbitHints(question, {
        tapped: tapped.length,
        tappedA: tappedA.length,
        tappedB: tappedB.length,
        kidTip: copy.kidTip,
      });

  const guide = useGuide({
    koda,
    hintPopup: true,
    enabled: guided,
    setup: guideCfg,
    questionId: question.id,
    rungs: hints,
    target: guideTarget,
    progress: counted,
    /* A comparison is not finished by touching everything — the child still has
       to say which side has more — so only the counting modes are ever done. */
    done: question.mode === "compare" ? false : guideTarget < 0,
    paused: Boolean(round.feedback) || Boolean(round.score) || together.active,
    useSupport: round.useSupport,
  });

  /** One tap, weighed: a step onward, a repeat, or a hop across the scene. */
  const noteTap = (index: number, already: boolean, list: number[]) => {
    if (already) {
      // A second tap on an object that already carries a number is this
      // activity's clearest signal that one-to-one has come apart.
      guide.stumbled();
      return;
    }
    if (question.mode !== "compare" && isWander(list, index)) {
      wanders.current += 1;
      // One hop is a shrug; two in a question is a child with no route through
      // the row, which is how objects get missed.
      if (wanders.current >= 2) guide.stumbled();
      return;
    }
    guide.moved();
  };

  /**
   * Report an answer.
   *
   * In practice the verdict stands on its own — a child working unaided is not
   * being walked through what happened, and an explanation after every question
   * would put the scaffolding back one sentence at a time.
   */
  const submit = (outcome: Parameters<typeof round.submit>[0]) =>
    round.submit(practising ? { ...outcome, message: undefined } : outcome);

  useEffect(() => {
    finishing.cancel();
    setTapped([]);
    setTappedA([]);
    setTappedB([]);
    setLastTap(null);
    wanders.current = 0;
  }, [question.id, finishing]);

  /*
   * Put the work back the way this question started.
   *
   * The same lines the effect above runs when a new question arrives, called
   * from a button instead. A wrong answer keeps the child on the same question,
   * and without this the board they got wrong is still in front of them with no
   * way back except undoing every move by hand.
   */
  const restart = (): void => {
    finishing.cancel();
    setTapped([]);
    setTappedA([]);
    setTappedB([]);
    setLastTap(null);
    wanders.current = 0;
  };



  /**
   * Say the running count aloud — the number word is the point of the tap.
   *
   * Resolves when the word has been said, so the last tap can wait for it. A
   * rejection resolves too: a round must not stall on a sound.
   */
  const countAloud = (n: number): Promise<void> => {
    if (!!practising && koda.config.isEnabled("audio_speech", true)) return Promise.resolve();
    return koda.speech
      .say(numberWord(n), { rate: koda.config.get("speechRate", 1.0) })
      .catch(() => {});
  };

  const tap = (index: number) => {
    /*
     * Weighed before the guard, not after.
     *
     * The line below has always thrown a repeat tap away without a sound, and
     * a repeat tap is the loudest thing this activity ever sees. The coach is
     * the first thing that has wanted to know.
     */
    noteTap(index, tapped.includes(index), tapped);
    if (tapped.includes(index)) return;
    const next = [...tapped, index];
    setTapped(next);
    koda.haptics.tap();
    playChrome(koda, question.mode === "scatter" ? "clink" : "pop");
    const spoken = countAloud(next.length);
    /*
     * The number the child just reached, tied to the object they just touched.
     *
     * `key` is a counter rather than the value, because two taps can produce the
     * same number across questions and React would then reuse the element and
     * skip the animation — the count would go silent visually while the voice
     * kept speaking.
     */
    setLastTap({ index, n: next.length, key: tapSeq.current++ });

    if (next.length === question.count) {
      playChrome(koda, "success");
      koda.haptics.success();
      /*
       * Let the last number land before the round reacts.
       *
       * Submitting here synchronously meant the final item was never actually
       * counted: the praise clip starts by stopping whatever is playing, so it
       * cut "eight" off mid-word, and the feedback panel replaced the scene
       * before the last number had finished floating. The child tapped the
       * eighth rocket and got congratulated *instead of* being told it was
       * eight — losing the one repetition that closes the count.
       */
      const counted = next.length;
      finishing.after(spoken, () => finish(counted));
    }
  };

  /** The round's own reaction, once the count has been seen and heard. */
  const finish = (counted: number) => {
    submit({
      correct: true,
      given: String(counted),
      expected: String(question.count),
      title: tc("greatCounting"),
      message:
        question.mode === "scatter"
          ? tc("orbit.finishScatter", { count: question.count })
          : tc("orbit.finishRow", { count: question.count, things: plural(question.asset) }),
    });
  };

  const tapGroup = (group: "A" | "B", index: number) => {
    const [list, set] = group === "A" ? [tappedA, setTappedA] : [tappedB, setTappedB];
    const on = list.includes(index);
    /* Untapping is how a child corrects themselves here, so it is a move like
       any other rather than a stumble — the groups toggle, unlike the row. */
    noteTap(index, false, list as number[]);
    const next = on ? list.filter((i) => i !== index) : [...list, index];
    set(next);
    playChrome(koda, "pop");
    if (!on) void countAloud(next.length);
  };

  const answerCompare = (choice: "A" | "B" | "SAME") => {
    const c = question.compare!;
    const correct = choice === c.answer;
    playChrome(koda, correct ? "success" : "error");
    correct ? koda.haptics.success() : koda.haptics.tap();

    const message = c.stage
      ? correct
        ? tc(c.answer === "SAME" ? "orbit.sameWin" : "orbit.moreWin")
        : tc("orbit.pairTip")
      : correct
      ? c.answer === "SAME"
        ? tc("orbit.compareSameRight", { a: c.countA })
        : c.answer === "A"
          ? tc("orbit.compareLeftRight", { a: c.countA, b: c.countB })
          : tc("orbit.compareRightRight", { a: c.countA, b: c.countB })
      /* A miss never gives the counts or the answer away: finding them is the
         child's job, and "Count together" walks them through it if needed. */
      : tc("orbit.compareWrong");

    submit({
      correct,
      given: choice,
      expected: c.answer,
      // Picking the wrong side is a direction error, not an arithmetic slip.
      errorKind: correct ? undefined : "reversed",
      title: correct ? tc("greatCounting") : tc("orbit.countAgain"),
      message,
    });
  };

  const prompt = promptFor(question);
  const stage = question.compare?.stage;
  const paired = stage === "same" || round.attempt > 1 || together.done;
  useEffect(() => {
    if (stage && koda.config.isEnabled("audio_speech", true)) void koda.speech.say(prompt);
  }, [question.id, stage, prompt, koda]);

  return (
    <SkillRound
      koda={koda}
      lesson={lesson}
      fallbackTitle={tc("orbit.title")}
      round={round}
      totalQuestions={total}
      prompt={prompt}
      iconName={question.mode === "compare" ? "scale" : "star"}
      iconTone="cyan"
      hints={hints}
      guide={practising ? undefined : guide}
      guideMethod={stage ? hints : copy.stepByStep}
      guideExample={stage ? undefined : countingExample(question.mode)}
      together={practising || question.mode !== "compare" ? undefined : {
        label: tc("together.label"),
        start: () => {
          restart();
          together.start();
        },
      }}
      onStartOver={
        !round.feedback && !together.active && (tapped.length > 0 || tappedA.length > 0 || tappedB.length > 0) ? restart : undefined
      }
      onExit={koda.ui.exit}
      onReadAloud={
        practising
          ? undefined
          : () => {
            round.useSupport("audio_replay");
            void koda.speech.say(prompt);
            }
      }
      recommendation={nextStep}
    >
      {stage && !answerWaits ? (
        <div className="mx-auto w-full max-w-2xl space-y-5 text-center">
          <div className="grid grid-cols-2 gap-3 sm:gap-5">
            {(["A", "B"] as const).map((side) => {
              const first = side === "A";
              const count = first ? countA : countB;
              const singleColumn = paired || count === 1;
              return (
                <motion.button
                  key={side}
                  type="button"
                  aria-label={tc(first ? "orbit.leftMore" : "orbit.rightMore")}
                  onClick={() => answerCompare(side)}
                  whileTap={motionOK ? { scale: 0.97 } : undefined}
                  whileHover={motionOK ? { y: -3 } : undefined}
                  className={`${SCENE} relative isolate flex min-h-[220px] min-w-0 flex-col items-center justify-start overflow-hidden px-1 pb-16 pt-5 shadow-sm ring-2 ring-inset transition-shadow hover:shadow-md focus-visible:outline-4 focus-visible:outline-indigo-500 sm:min-h-[270px] sm:pb-20 ${first ? "ring-pink-300/80" : "ring-cyan-300/80"}`}
                >
                  <span aria-hidden="true" className="absolute inset-x-0 bottom-0 -z-10 h-1/3 bg-gradient-to-t from-emerald-200/70 to-transparent dark:from-emerald-900/40" />
                  <span className={`grid max-w-full place-items-center ${paired ? "" : "my-auto"} ${singleColumn ? "grid-cols-1 gap-1" : "grid-cols-2 gap-1 sm:gap-3"}`}>
                    {Array.from({ length: count }, (_, i) => (
                      <motion.span
                        key={`${question.id}-${paired}-${i}`}
                        initial={motionOK ? { scale: 0.75, opacity: 0 } : false}
                        animate={{ scale: 1, opacity: 1 }}
                        transition={motionOK ? { ...SPRING.enter, delay: paired ? i * 0.15 : stagger(i) } : { duration: 0 }}
                        className={`${COUNTABLE_COMPACT} block max-w-full rounded-full drop-shadow-md ${!paired && count === 3 && i === 2 ? "col-span-2" : ""} ${paired && i >= Math.min(countA, countB) ? "bg-amber-100 ring-2 ring-amber-400" : ""}`}
                      >
                        <SvgAsset id={question.asset.id} size="100%" title={singular(question.asset)} />
                      </motion.span>
                    ))}
                  </span>
                  <span className={`absolute bottom-3 grid size-11 place-items-center rounded-full text-2xl font-black tabular-nums shadow-sm ring-[3px] ring-surface sm:bottom-4 sm:size-13 sm:text-3xl ${first ? "bg-pink-100 text-pink-900" : "bg-cyan-100 text-cyan-900"}`}>
                    {count}
                  </span>
                </motion.button>
              );
            })}
          </div>
          {stage !== "more" && (
            <button type="button" className={themeSystem.button("secondary", "lg")} onClick={() => answerCompare("SAME")}>
              <span aria-hidden="true" className="mr-1 inline-flex items-center gap-2">
                <span className="flex gap-1"><span className="size-3 rounded-full bg-pink-400" /><span className="size-3 rounded-full bg-pink-400" /></span>
                <span className="text-2xl font-black">=</span>
                <span className="flex gap-1"><span className="size-3 rounded-full bg-cyan-500" /><span className="size-3 rounded-full bg-cyan-500" /></span>
              </span>
              {tc("orbit.same")}
            </button>
          )}
        </div>
      ) : question.mode === "compare" ? (
        <div className="space-y-4">
          {answerWaits && <TogetherCue text={tc("orbit.together.tap")} />}
          <div className="grid grid-cols-2 gap-4">
            {(["A", "B"] as const).map((side) => {
              const c = question.compare!;
              const isA = side === "A";
              return (
                <div
                  key={side}
                  /* The two groups get the same meadow the scattered scene has,
                     tinted apart so "left" and "right" are tellable at a glance
                     without reading either label. */
                  /* Both groups share the one play scene; the side is told by
                     the ring and the counter colour, not by a second palette. */
                  /* The coach points at a *group* here, not at one butterfly:
                     the work is "count this side", so lighting a single object
                     inside it would answer a smaller question than the one the
                     child is stuck on. */
                  className={`${SCENE} p-4 sm:p-5 min-h-[200px] sm:min-h-[230px] flex flex-col items-center justify-center gap-3 transition-shadow duration-300 ${
                    guide.target === (isA ? 0 : 1)
                      ? "ring-4 ring-indigo-500 shadow-[0_0_0_6px_rgba(99,102,241,0.15)]"
                      : `ring-2 ${isA ? "ring-pink-300/70" : "ring-cyan-300/70"}`
                  }`}
                >
                  {guide.target === (isA ? 0 : 1) && (
                    <span className="sr-only">{tc("orbit.countThisGroup")}</span>
                  )}
                  <span className="text-sm font-extrabold text-ink/70">
                    {isA ? tc("orbit.left") : tc("orbit.right")}
                  </span>
                  <TapGroup
                    count={isA ? c.countA : c.countB}
                    asset={isA ? c.assetA : c.assetB}
                    layout={isA ? c.layoutA : c.layoutB}
                    tapped={isA ? tappedA : tappedB}
                    onTap={(i) => (together.active ? tapTogether(side, i) : tapGroup(side, i))}
                    tone={isA ? "pink" : "cyan"}
                    walking={together.active}
                    glowing={
                      together.glowing < 0 ? -1
                        : isA ? (together.glowing < countA ? together.glowing : -1)
                          : together.glowing >= countA ? together.glowing - countA : -1
                    }
                  />
                  {/* The running count, big enough to be the thing compared. */}
                  <span className="text-3xl font-black text-ink tabular-nums leading-none h-8">
                    {(isA ? tappedA : tappedB).length || ""}
                  </span>
                </div>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center justify-center gap-3">
            {(
              [
                ["A", tc("orbit.leftMore")],
                ["SAME", tc("orbit.same")],
                ["B", tc("orbit.rightMore")],
              ] as const
            ).map(([choice, label]) => (
              <motion.button
                key={choice}
                onClick={() => answerCompare(choice)}
                disabled={answerWaits}
                whileHover={{ scale: 1.05 }}
                whileTap={{ scale: 0.92 }}
                transition={SPRING.tap}
                className={themeSystem.button("secondary", "lg")}
              >
                {label}
              </motion.button>
            ))}
          </div>
        </div>
      ) : (
        <div className="space-y-4">
          {/*
           * A place, not a panel.
           *
           * This was a white box with a hairline border — correct for a form,
           * wrong for a scene a five-year-old is meant to count things in. The
           * warm sky-to-meadow wash gives the objects somewhere to be, and the
           * ground band gives them something to stand on, which is what makes
           * the drop shadows the artwork already carries read as real.
           */}
          <div
            className={`relative overflow-hidden ${SCENE} ${
              question.mode === "scatter"
                ? "h-[380px] sm:h-[400px] lg:h-[420px]"
                : "flex flex-wrap items-center justify-center gap-4 sm:gap-5 p-5 sm:p-8 min-h-[220px]"
            }`}
          >
            {/* The ground the objects sit on. Decorative, so it is hidden from
                a screen reader rather than announced as an empty region. */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-x-0 bottom-0 h-1/3 bg-gradient-to-t from-emerald-200/70 to-transparent dark:from-emerald-900/40"
            />
            {Array.from({ length: question.count }, (_, i) => {
              const on = tapped.includes(i);
              const place = question.places?.[i];
              /** The one the coach is pointing at. */
              const lit = guide.target === i;
              /* While the coach is walking a child through, everything that is
                 not the next object steps back. Not hidden and not disabled —
                 a child who wants to count their own way still can, and the
                 coach follows them rather than the other way round. */
              const hushed = guide.walking && !lit && !on;
              return (
                <motion.button
                  key={i}
                  onClick={() => tap(i)}
                  /*
                   * Arrives, then breathes. The staggered entry stops the set
                   * appearing as one painted frame, and the idle drift keeps
                   * untouched objects looking touchable — a perfectly still
                   * scene reads as a picture to a young child. A counted object
                   * stops moving, which is itself part of the feedback.
                   */
                  /* Reduced motion means no entrance either. The idle drift
                     already respected it; the staggered arrival did not, so
                     somebody who asked for less movement still got eight objects
                     springing in one after another. */
                  initial={motionOK ? { opacity: 0, scale: 0.6 } : false}
                  animate={{ opacity: 1, scale: 1 }}
                  transition={motionOK ? { ...SPRING.enter, delay: stagger(i) } : { duration: 0 }}
                  whileHover={{ scale: 1.08 }}
                  whileTap={{ scale: 0.85, rotate: i % 2 === 0 ? -6 : 6 }}
                  /* The spotlight is a glow, and a glow is nothing to a screen
                     reader — so the object the coach is pointing at says so. */
                  aria-label={tc(on ? "orbit.objectCounted" : lit ? "orbit.objectNext" : "orbit.object", {
                    thing: singular(question.asset),
                    n: i + 1,
                  })}
                  style={
                    place
                      ? {
                          position: "absolute",
                          top: place.top,
                          left: place.left,
                          // The placement is a centre point, so pull the object
                          // back by half itself before rotating it.
                          transform: `translate(-50%, -50%) rotate(${place.rotate})`,
                        }
                      : undefined
                  }
                  /*
                   * No card, no border. The chip framing made each object read
                   * as a button rather than as a thing to be counted, and at
                   * 64px the target was below what a five-year-old's finger
                   * reliably hits. The counted state is carried by the object
                   * itself — dimmed and settled back — plus the number badge.
                   */
                  className={`relative ${COUNTABLE} flex items-center justify-center rounded-full transition-opacity duration-300 ${
                    hushed ? "opacity-40" : "opacity-100"
                  }`}
                >
                  {/*
                   * The pointing finger, drawn as light.
                   *
                   * The coach's words name the number; this names the object,
                   * and a child who cannot yet read the words still gets the
                   * whole instruction from it. A ring plus an arrow rather than
                   * either alone: the ring says *this one* and survives being
                   * looked at sideways on a tablet, the arrow says *here* from
                   * across a room.
                   */}
                  {lit && (
                    <>
                      <motion.span
                        aria-hidden="true"
                        initial={{ opacity: 0, scale: 0.85 }}
                        animate={
                          motionOK
                            ? { opacity: [0.9, 0.35, 0.9], scale: [1, 1.1, 1] }
                            : { opacity: 0.9, scale: 1 }
                        }
                        transition={
                          motionOK
                            ? { duration: 1.6, repeat: Infinity, ease: "easeInOut" }
                            : { duration: 0 }
                        }
                        className="pointer-events-none absolute -inset-2 rounded-full bg-indigo-400/20 ring-4 ring-indigo-500"
                      />
                      <span
                        aria-hidden="true"
                        className="pointer-events-none absolute -top-9 left-0 right-0 flex justify-center text-indigo-600 dark:text-indigo-300"
                      >
                        <motion.span
                          animate={motionOK ? { y: [0, 6, 0] } : { y: 0 }}
                          transition={
                            motionOK
                              ? { duration: 1.1, repeat: Infinity, ease: "easeInOut" }
                              : { duration: 0 }
                          }
                        >
                          <ChevronDown className="h-7 w-7 drop-shadow-[0_2px_4px_rgba(255,255,255,0.9)]" strokeWidth={3} />
                        </motion.span>
                      </span>
                    </>
                  )}
                  {/*
                   * The dim marks the object as counted and must stay off the
                   * badge. Applied to the button, it faded the number too — and
                   * the number is the one thing on screen the child has to read.
                   */}
                  <motion.span
                    {...idleFloat(i, motionOK && !on)}
                    className={`block w-full h-full transition-[filter,opacity] duration-200 ${
                      on
                        ? "opacity-55 saturate-[0.35]"
                        : "drop-shadow-[0_4px_10px_rgba(0,0,0,0.18)]"
                    }`}
                  >
                    <SvgAsset
                      id={question.asset.id}
                      size="100%"
                      title={singular(question.asset)}
                    />
                  </motion.span>
                  {/*
                    * The count-along number, rising out of the object just
                    * touched. Rendered inside the button so it follows the
                    * object in both the scattered and the row layout without
                    * either of them having to know where anything is.
                    *
                    * Timed to the recorded number word (~1s), so the child sees
                    * "4" and hears "four" as one event rather than two.
                    */}
                  {lastTap?.index === i && (
                    <motion.span
                      key={lastTap.key}
                      aria-hidden="true"
                      initial={{ opacity: 0, scale: 0.3, y: 0 }}
                      animate={{ opacity: [0, 1, 1, 0], scale: [0.3, 1.5, 1.35, 1.2], y: [0, -52, -64, -76] }}
                      transition={{ duration: 1, times: [0, 0.22, 0.62, 1], ease: "easeOut" }}
                      className="pointer-events-none absolute inset-x-0 top-0 text-center text-5xl font-black text-pink-600 drop-shadow-[0_2px_6px_rgba(255,255,255,0.9)] tabular-nums"
                    >
                      {lastTap.n}
                    </motion.span>
                  )}
                  {on && koda.config.isEnabled("counting_badges", true) && (
                    <motion.span
                      initial={{ scale: 0, rotate: -20 }}
                      animate={{ scale: 1, rotate: 0 }}
                      transition={SPRING.celebrate}
                      /*
                       * The number is the lesson, so it has to be the most
                       * legible thing on screen. Amber-on-pale washed out
                       * against the meadow — this is a saturated disc with white
                       * text and a white ring, which holds up over any part of
                       * the scene and over the artwork itself.
                       */
                      className={`${COUNT_BADGE} bg-pink-600 text-white`}
                    >
                      {tapped.indexOf(i) + 1}
                    </motion.span>
                  )}
                </motion.button>
              );
            })}
          </div>

          {/*
           * The running count only.
           *
           * This used to read "Tapped: 0 / 6" on a lesson whose whole task is to
           * work out that there are six — so any child who can read numerals got
           * the answer before touching anything. The total is the thing being
           * learned and must not be printed.
           */}
          <div className="flex items-center justify-center h-16" aria-live="polite">
            {tapped.length > 0 && (
              // Keyed on the value so each new number mounts and pops, rather
              // than the text quietly swapping underneath a child's eyes.
              <motion.span
                key={tapped.length}
                initial={{ scale: 0.5, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                transition={SPRING.enter}
                className="text-5xl font-black text-ink tabular-nums"
              >
                {tapped.length}
              </motion.span>
            )}
            <span className="sr-only">{tc("orbit.counted", { count: tapped.length })}</span>
          </div>
        </div>
      )}
    </SkillRound>
  );
};
