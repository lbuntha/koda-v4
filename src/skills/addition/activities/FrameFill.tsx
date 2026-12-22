import { useAdditionTeaching } from "../internal/teaching";
import { pacedQuestion } from "../internal/pace";
import type { Pace } from "../../kit";
import React, { useCallback, useEffect, useRef, useState } from "react";
import { motion } from "motion/react";
import type { ActivityProps , PrintedQuestion } from "../../types";
import {
  SkillRound,
  SPRING,
  composeHints,
  playCopy,
  stagger,
  useSkillRound,
  type RoundQuestion,
  playChrome,
  guideSetup,
  useGuide,
} from "../../kit";
import { themeSystem } from "../../../lib/themeSystem";
import { ADDEND_A, ADDEND_B } from "../internal/data/additionPalette";
import { FRAME_CELL, SCENE } from "../internal/data/additionLayout";
import { useNudge } from "../internal/ui/useNudge";
import { speechRate, tagLabelsFrom } from "../internal/data/additionChrome";
import { isPractice, modeAt, type PracticeSetup } from "../../kit";
import {
  drawPair,
  numberWord,
  pairKey,
  withoutRepeat,
  type PairSpec,
} from "../internal/data/additionNumbers";
import { ta } from "../internal/i18n";
import { useT } from "../../../lib/i18n";

/**
 * A five- or ten-frame: the first structure a child adds inside.
 *
 * A frame is not decoration around the counters — it is the thing being
 * taught. Five in a row is seen rather than counted, and ten as two rows of
 * five is what makes "how many more to ten" a question with a shape. So the
 * grid stays, and it is the one container on the screen.
 *
 * Four modes, two of which ask a different question from the other two, and
 * the difference is the entire lesson: `five` and `ten` ask for the **total**,
 * `make_five` and `make_ten` ask **how many more were needed**. Getting that
 * backwards is the likeliest bug in this engine, so the prompt, the `expected`
 * and the feedback are all derived from one place.
 */

export type FrameMode = "five" | "ten" | "make_five" | "make_ten";

export interface FrameSetup extends PracticeSetup {
  mode?: FrameMode;
  /** How many arrive already in the frame. */
  aRange?: [number, number];
  /** `five` / `ten`: how many the child adds. */
  bRange?: [number, number];
  addendRange?: [number, number];
  sumMax?: number;
  questionsPerRound?: number;
}

export interface FrameFillParams extends FrameSetup {
  question?: FrameSetup;
}

export interface FrameQuestion extends RoundQuestion {
  mode: FrameMode;
  /** Cells that arrive filled, in the first addend's colour. */
  given: number;
  /** What the child adds. For the make modes this is the answer. */
  added: number;
  /** 5 or 10 — how many cells the frame has. */
  size: 5 | 10;
  /** What the child is asked for: the whole frame, or the part they added. */
  asks: "total" | "added";
}

/** How big the frame is, and what it is for. Held per mode, never inherited. */
const DEFAULT_SPEC: Record<FrameMode, PairSpec> = {
  five: { addendRange: [1, 4], sumMax: 5 },
  ten: { addendRange: [1, 9], sumMax: 10 },
  make_five: { aRange: [1, 4], bRange: [1, 4], sumMin: 5, sumMax: 5 },
  make_ten: { aRange: [1, 9], bRange: [1, 9], sumMin: 10, sumMax: 10 },
};

const SIZE: Record<FrameMode, 5 | 10> = {
  five: 5,
  ten: 10,
  make_five: 5,
  make_ten: 10,
};

/** Only the keys a lesson actually set. An absent key changes nothing. */
const declared = (setup: FrameSetup): PairSpec => {
  const out: PairSpec = {};
  if (setup.addendRange) out.addendRange = setup.addendRange;
  if (setup.aRange) out.aRange = setup.aRange;
  if (setup.bRange) out.bRange = setup.bRange;
  if (setup.sumMax !== undefined) out.sumMax = setup.sumMax;
  return out;
};

export const specFor = (mode: FrameMode, setup: FrameSetup): PairSpec => {
  const spec: PairSpec = { ...DEFAULT_SPEC[mode], ...declared(setup) };
  // A make-question is only a make-question if the two parts reach the frame
  // exactly. A lesson may narrow the ranges; it may not change the target.
  if (mode === "make_five") {
    spec.sumMin = 5;
    spec.sumMax = 5;
  }
  if (mode === "make_ten") {
    spec.sumMin = 10;
    spec.sumMax = 10;
  }
  return spec;
};

export const buildQuestion = (
  setup: FrameSetup,
  index: number,
  seen: Set<string>,
): FrameQuestion => {
  const mode = modeAt<FrameMode>(setup, index, "ten");
  const pair = withoutRepeat(() => drawPair(specFor(mode, setup)), pairKey, seen);
  const asks = mode === "make_five" || mode === "make_ten" ? "added" : "total";

  return {
    id: `q${index}-${Date.now().toString(36)}`,
    taskKind: `frame_${mode}`,
    mode,
    size: SIZE[mode],
    given: pair.a,
    added: pair.b,
    asks,
    // The one place the two questions diverge. Everything else — the prompt,
    // the feedback, the hint — reads it from here rather than re-deciding.
    expected: String(asks === "total" ? pair.sum : pair.b),
    itemCount: pair.sum,
  };
};

export const promptFor = (q: FrameQuestion, template?: string): string => {
  const filled = template
    ?.replaceAll("{a}", String(q.given))
    .replaceAll("{b}", String(q.added))
    .replaceAll("{size}", String(q.size))
    .replaceAll("{sum}", String(q.given + q.added));
  if (filled) return filled;

  return q.asks === "added"
    ? ta("frame.promptAdded", { given: q.given, size: q.size })
    : ta("frame.promptTotal", { added: q.added });
};


/**
 * On paper.
 *
 * The frame is the teaching and the arithmetic is the question, so the sheet
 * prints the arithmetic. A ten-frame drawn in ink would be a nice worksheet and
 * a different one — the child would be filling boxes, not adding — and that is
 * a thing to build deliberately rather than to approximate here.
 */
export const printedFor = (q: FrameQuestion): PrintedQuestion => {
  if (q.asks === "added") {
    // Make five, make ten: the whole is known and a part is missing.
    return {
      text: ta("frame.printedAdded", { given: q.given, size: q.size }),
      answer: String(q.added),
    };
  }
  return { text: `${q.given} + ${q.added} =`, answer: String(q.given + q.added) };
};

/**
 * How this technique goes, for a sheet that has to teach it.
 *
 * Written for paper: no control is named, nothing is tapped, and each line is
 * something a child could do with a pencil or in their head. See `method` on
 * `WorksheetSource` for why this is not the lesson's own `stepByStep`.
 */
export const methodFor = (q: FrameQuestion): string[] => q.asks === "added"
  ? [ta("frame.methodAdded1", { size: q.size }), ta("frame.methodAdded2"), ta("frame.methodAdded3")]
  : [ta("frame.methodTotal1"), ta("frame.methodTotal2"), ta("frame.methodTotal3")];

export function frameHints(
  q: FrameQuestion,
  state: { filled: number; kidTip?: string },
): string[] {
  const empty = q.size - state.filled;
  const placed = state.filled - q.given;

  if (q.asks === "added") {
    return composeHints(
      state.kidTip ?? ta("frame.hintAddedTip"),
      placed <= 0
        ? ta("frame.hintTaken", { given: q.given, empty })
        : ta("frame.hintAddedSoFar", { placed, count: empty }),
      // Stops at the method: the child produces this answer by filling, so
      // naming it would do the filling for them.
      ta("frame.hintFull", { size: q.size }),
    );
  }

  return composeHints(
    state.kidTip ?? ta("frame.hintTotalTip"),
    state.filled <= q.given
      ? ta("frame.hintHolds", { given: q.given, count: q.added })
      : ta("frame.hintProgress", { placed, added: q.added, given: q.given }),
    ta("frame.hintCountOn", {
      given: q.given,
      run: Array.from({ length: q.added }, (_, i) => q.given + i + 1).join(", "),
    }),
  );
}

/**
 * One cell.
 *
 * Labelled exactly as counting's ten-frame labels its cells, so a test driver
 * written for one works on the other and a child moving between the two skills
 * meets the same control.
 *
 * An empty cell takes a counter; a counter the child put in gives it back when
 * tapped again. The counters that arrive with the question are not the child's
 * to remove, so those cells stay inert.
 */
const Cell: React.FC<{
  position: number;
  state: "given" | "added" | "empty";
  onTap?: () => void;
  delay: number;
  /** The one the coach is pointing at. */
  lit?: boolean;
}> = ({ position, state, onTap, delay , lit = false}) => {
  const filled = state !== "empty";
  const role = state === "given" ? ADDEND_A : ADDEND_B;
  return (
    <motion.button
      type="button"
      onClick={onTap}
      disabled={!onTap}
      whileHover={onTap ? { scale: 1.05 } : undefined}
      whileTap={onTap ? { scale: 0.9 } : undefined}
      initial={{ opacity: 0, scale: 0.7 }}
      animate={{ opacity: 1, scale: 1 }}
      transition={{ ...SPRING.enter, delay }}
      aria-label={ta(
        filled ? (lit ? "frame.cellFilledNext" : "frame.cellFilled") : lit ? "frame.cellEmptyNext" : "frame.cellEmpty",
        { position },
      )}
      className={`${FRAME_CELL} rounded-2xl border-2 flex items-center justify-center transition-colors ${
        filled ? `${role.solid} ${role.border} shadow-lg` : "bg-surface/70 border-line"
      } ${lit ? "ring-4 ring-indigo-500 animate-pulse" : ""}`}
    >
      {filled && (
        /* A plain disc, deliberately. A frame works because ten identical
           counters in a fixed 5+5 grid can be read as a quantity without
           counting; a picture with its own outline is what stops that. */
        <motion.span
          initial={{ scale: 0 }}
          animate={{ scale: 1 }}
          transition={SPRING.celebrate}
          className="block w-2/3 aspect-square rounded-full bg-white/95 shadow-inner"
        />
      )}
    </motion.button>
  );
};

/**
 * The frame, drawn for a pencil.
 *
 * The counters already in the frame are printed; the rest of the cells are left
 * empty for the child to fill in, which is the technique — you see five without
 * counting it, and count on from there. A sentence saying "you have 6" cannot do
 * that, and it is the whole reason this lesson uses a frame rather than a sum.
 *
 * Plain SVG in black: strokes print, background fills do not (a browser drops
 * them unless the person ticks "background graphics"), so a filled counter is a
 * solid circle drawn with `currentColor` and never a coloured cell.
 */
export const figureFor = (q: FrameQuestion): React.ReactNode => {
  const rows = q.size === 5 ? 1 : 2;
  const CELL = 26;
  const width = 5 * CELL;
  const height = rows * CELL;

  return (
    <svg
      viewBox={`0 0 ${width + 2} ${height + 2}`}
      width={width + 2}
      height={height + 2}
      role="img"
      aria-label={ta("frame.figureLabel", { size: q.size, given: q.given })}
      className="text-slate-900"
    >
      <g stroke="currentColor" strokeWidth="1.5" fill="none">
        {Array.from({ length: rows * 5 }, (_, i) => (
          <rect
            key={i}
            x={(i % 5) * CELL + 1}
            y={Math.floor(i / 5) * CELL + 1}
            width={CELL}
            height={CELL}
          />
        ))}
      </g>
      {/* The counters that are already there. Filled, so the empty cells read
          as the ones to use. */}
      {Array.from({ length: Math.min(q.given, rows * 5) }, (_, i) => (
        <circle
          key={i}
          cx={(i % 5) * CELL + 1 + CELL / 2}
          cy={Math.floor(i / 5) * CELL + 1 + CELL / 2}
          r={CELL / 3}
          fill="currentColor"
        />
      ))}
    </svg>
  );
};

export const FrameFill: React.FC<ActivityProps<FrameFillParams>> = ({
  params,
  koda,
  onComplete,
  lesson,
}) => {
  // Re-render when the language changes: every line below reads the catalog.
  useT();
  const setup: FrameSetup = { ...params, ...params.question };
  const totalQuestions = setup.questionsPerRound ?? 5;
  const copy = playCopy(params);
  /** Practice takes the scaffolding away: no hints, no explanation, no voice. */
  const practising = isPractice(setup);
  const seen = useRef(new Set<string>());

  const [filled, setFilled] = useState(0);
  const nudge = useNudge(koda);
  const [nextStep, setNextStep] = useState<{ kind: string; kidMessage: string } | undefined>();

  const round = useSkillRound({
    koda,
    resumable: practising,
    totalQuestions,
    levelNumber: lesson?.levelNumber ?? 1,
    intro: practising ? undefined : copy.audioPrompt,
    // eslint-disable-next-line react-hooks/exhaustive-deps
    nextQuestion: useCallback(
      (index: number, pace?: Pace) => pacedQuestion(setup, pace, seen.current,
        used => buildQuestion(setup, index, used)),
      [params],
    ),
    onComplete: (result) => {
      void koda.progress.nextStep().then((r) => setNextStep(r ?? undefined));
      onComplete(result);
    },
  });

  const question = round.question as FrameQuestion;

  /**
   * Report an answer.
   *
   * In practice the verdict stands on its own — a child working unaided is not
   * being walked through what happened, and an explanation after every question
   * would put the scaffolding back one sentence at a time.
   */
  const submit = (outcome: Parameters<typeof round.submit>[0]) =>
    round.submit({
      ...outcome,
      message: practising ? undefined : outcome.correct ? outcome.message : teaching.retry,
    });

  // Each question arrives with its given counters already in the frame.
  useEffect(() => {
    setFilled(question.given);
    nudge.clear();
  }, [question.id, question.given]);

  /*
   * Put the work back the way this question started.
   *
   * The same lines the effect above runs when a new question arrives, called
   * from a button instead. A wrong answer keeps the child on the same question,
   * and without this the board they got wrong is still in front of them with no
   * way back except undoing every move by hand.
   */
  const restart = (): void => {
    setFilled(question.given);
    nudge.clear();
  };



  // Practice says nothing at all, on top of the family's own voice switch.
  const speaks = !practising && koda.config.isEnabled("audio_speech", true);
  const showsTotal = koda.config.isEnabled("running_total_badge", true);
  const scaffold = koda.config.isEnabled("strategy_scaffold", true);



  /** Say where the frame stands now — the point of every tap, either way. */
  const settle = (next: number, sound: Parameters<typeof koda.sound.play>[0]) => {
    setFilled(next);
    nudge.clear();
    koda.haptics.tap();
    playChrome(koda, sound);
    if (speaks) void koda.speech.say(numberWord(next), speechRate(koda));
  };

  const fillNext = () => {
    if (round.feedback || filled >= question.size) return;
    settle(filled + 1, "pop");
  };

  /**
   * Take a counter back out.
   *
   * A frame is read as a shape, so it fills from the front with no holes in it.
   * Tapping a counter therefore clears it and anything placed after it, which
   * for the counter just laid down — the tap this is really for — is simply
   * undoing it.
   */
  const takeBackTo = (position: number) => {
    if (round.feedback || position < question.given) return;
    settle(position, "clink");
  };

  const check = () => {
    if (round.feedback) return;
    const added = filled - question.given;
    if (added <= 0) {
      guide.stumbled();
      nudge.refuse(
        question.asks === "added"
          ? ta("frame.refuseNothing")
          : ta("frame.refuseTap", { count: question.added }),
      );
      return;
    }

    const given = question.asks === "added" ? added : filled;
    const correct = String(given) === question.expected;
    playChrome(koda, correct ? "success" : "error");
    correct ? koda.haptics.success() : koda.haptics.tap();

    submit({
      correct,
      given: String(given),
      errorKind: correct
        ? undefined
        : Math.abs(given - Number(question.expected)) === 1
          ? "off_by_one"
          : "off_by_more",
      title: correct ? ta("thatIsRight") : ta("notQuite"),
      message: correct
        ? question.asks === "added"
          ? ta("frame.rightAdded", { given: question.given, added: question.added, size: question.size })
          : ta("frame.rightTotal", { given: question.given, added: question.added, total: filled })
        : question.asks === "added"
          ? ta("frame.wrongAdded", { given: question.given, added: question.added, size: question.size })
          : ta("aAndBIs", { a: question.given, b: question.added, sum: question.given + question.added }),
    });
  };

  const prompt = promptFor(question, copy.prompts?.default);
  const rows = question.size === 5 ? 1 : 2;
  const emptyLeft = question.size - filled;

  /*
   * The coach: the same ladder, offered rather than waited for.
   *
   * `hints` is built once and handed to both — the Hint button shows it and
   * the coach raises it — so a child meets one set of words however the help
   * arrived, rather than two systems with two vocabularies.
   */
  const hints = practising ? [] : frameHints(question, { filled, kidTip: copy.kidTip });
  /*
   * Two different questions, so two different conditions.
   *
   * `guided` is whether Koda steps in *by itself* — the clock and the stumbles
   * — and that is what the parent's switch turns off. Whether the help *looks
   * like* the coach is not a setting at all: the Hint button shows the same
   * bubble, the same rungs and the same "Got it" either way. It used to fall
   * back to the old hint card when the switch was off, so turning off the
   * interruptions also changed what help looked like, and a child had two
   * panels to learn for one ladder.
   */
  const guideCfg = guideSetup(params);
  const guided =
    !practising && (guideCfg.enabled ?? false) && koda.config.isEnabled("guide_coach", true);
  const teaching = useAdditionTeaching(
    question.mode, question.id, practising, koda, round.useSupport,
    question.asks === "added" ? [question.given, question.size] : [question.given, question.added],
  );
  const guide = useGuide({
    hintPopup: true,
    koda,
    enabled: guided,
    setup: guideCfg,
    questionId: question.id,
    rungs: round.attempt > 1 && teaching.safeHints ? teaching.safeHints : hints,
    /* The next empty space, in reading order — top row first, which is the
       structure the frame exists to make visible. */
    target: filled < question.size ? filled : -1,
    /* What the *learner* has done, not what is on the board: the frame arrives
       with counters already in it, and counting those as progress told the
       coach a child who had touched nothing was mid-flow — so it stepped in at
       five seconds instead of seven. */
    progress: filled - question.given,
    done: false,
    paused: Boolean(round.feedback || round.score || teaching.walkthrough),
    useSupport: round.useSupport,
  });

  return (
    <SkillRound
      koda={koda}
      lesson={lesson}
      fallbackTitle={ta("frame.title")}
      round={round}
      totalQuestions={totalQuestions}
      prompt={prompt}
      iconName={question.size === 5 ? "layers" : "boxes"}
      iconTone="purple"
      tagLabels={tagLabelsFrom(koda)}
      nudge={nudge.message}
      hints={hints}
      guide={practising ? undefined : guide}
      guideExample={teaching.example}
      retryVisual={teaching.retryVisual}
      together={teaching.together}
      guideMethod={copy.stepByStep}
      onStartOver={
        !round.feedback && (filled !== question.given) ? restart : undefined
      }
      onExit={koda.ui.exit}
      onReadAloud={
        practising
          ? undefined
          : () => {
            round.useSupport("audio_replay");
            void koda.speech.say(prompt, speechRate(koda));
            }
      }
      recommendation={nextStep}
    >
      {teaching.walkthrough || <>
      <div className="space-y-4">
        <div className={`${SCENE} p-5 sm:p-7 flex flex-col items-center justify-center gap-4`}>
          {/* The frame itself is the one container on this screen, and it is
              the manipulative rather than a box drawn around one. */}
          <div
            className="grid gap-2 sm:gap-2.5"
            style={{ gridTemplateColumns: "repeat(5, minmax(0, 1fr))", width: "min(100%, 26rem)" }}
          >
            {Array.from({ length: rows * 5 }, (_, i) => {
              const state = i < question.given ? "given" : i < filled ? "added" : "empty";
              return (
                <Cell
                  key={i}
                  position={i + 1}
                  state={state}
                  onTap={
                    round.feedback
                      ? undefined
                      : state === "empty"
                        ? fillNext
                        : state === "added"
                          ? () => takeBackTo(i)
                          : undefined
                  }
                  lit={guide.target === i && state === "empty"}
                  delay={stagger(i)}
                />
              );
            })}
          </div>

          {scaffold && (
            /* What the frame is showing, in numbers, under the frame it is
               showing it in. Off, the child answers from the counters alone. */
            <p className="text-sm font-bold text-ink/60 tabular-nums">
              {ta("frame.inFrame", { given: question.given })}
              {filled > question.given ? ` · ${ta("frame.added", { added: filled - question.given })}` : ""}
              {` · ${emptyLeft > 0 ? ta("frame.empty", { empty: emptyLeft }) : ta("frame.full")}`}
            </p>
          )}

          {showsTotal && (
            <motion.span
              key={filled}
              initial={{ scale: 0.7, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              transition={SPRING.celebrate}
              aria-live="polite"
              className="text-4xl font-black tabular-nums leading-none text-emerald-700 dark:text-emerald-400"
            >
              {question.asks === "added" ? filled - question.given : filled}
            </motion.span>
          )}
        </div>

        <div className="flex items-center justify-center gap-2.5">
          <motion.button
            type="button"
            onClick={check}
            whileHover={{ scale: 1.05 }}
            whileTap={{ scale: 0.94 }}
            transition={SPRING.tap}
            className={themeSystem.button("primary", "lg")}
          >
            {ta("check")}
          </motion.button>
          {filled > question.given && !round.feedback && (
            /* The way out of a mis-tap that does not need the child to work out
               which counter was theirs. */
            <motion.button
              type="button"
              onClick={() => takeBackTo(filled - 1)}
              whileTap={{ scale: 0.92 }}
              transition={SPRING.tap}
              aria-label={ta("frame.undoLabel")}
              className={themeSystem.button("ghost", "sm")}
            >
              {ta("undo")}
            </motion.button>
          )}
        </div>
      </div>
      </>}
    </SkillRound>
  );
};
