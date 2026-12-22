import { usePracticeSetup } from "../internal/practice";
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
  useSkillRound,
  type RoundQuestion,
  playChrome,
  guideSetup,
  useGuide,
} from "../../kit";
import { themeSystem } from "../../../lib/themeSystem";
import { ADDEND_A, ADDEND_B, CHANGE, TOTAL } from "../internal/data/additionPalette";
import { SCENE } from "../internal/data/additionLayout";
import { useNudge } from "../internal/ui/useNudge";
import { speechRate, tagLabelsFrom } from "../internal/data/additionChrome";
import { isPractice, preferInterests, modeAt, type PracticeSetup } from "../../kit";
import { NumberPad } from "../internal/ui/NumberPad";
import { THINGS, twoNames, type Thing } from "../internal/data/storyCast";
import { drawStory, pick, type StoryKind, type StoryNumbers } from "../internal/data/additionNumbers";
import { ta } from "../internal/i18n";
import { useT } from "../../../lib/i18n";

/**
 * A story, a bar model, and an answer — in that order.
 *
 * Six problem types that are all the same arithmetic and completely different
 * tasks. "Mia had 5 and got 3 more" and "Mia has 8 now, and got 3 of them
 * today" use the same three numbers; which one is missing is the entire
 * difficulty, and it is invisible until somebody draws it.
 *
 * So the child **builds** the bar rather than reading one. They are handed the
 * numbers the story states and have to put each one where it belongs — and
 * putting the total in the box meant for a part is exactly the mistake the
 * model exists to prevent. Only once the bar is right does the answer box
 * appear, because until then there is no question to answer.
 *
 * The sentences live in `lessons.json`. Code fills `{name}`, `{thing}` and the
 * numbers; code never writes a sentence, because the wording of a word problem
 * is curriculum and belongs where a teacher can edit it.
 */

export type StoryMode = StoryKind;

/** One box in the bar. A part, or the one the child is being asked for. */
export interface Slot {
  id: string;
  /** What belongs here. Absent on the box the question is about. */
  value?: number;
  /** What to call it out loud and in a label. */
  label: string;
}

export interface StoryRow {
  /** Whose bar this is, when there are two. */
  label?: string;
  slots: Slot[];
  /** Written above the bar when the whole is known. */
  whole?: number;
}

export interface StorySetup extends PracticeSetup {
  mode?: StoryMode;
  startRange?: [number, number];
  changeRange?: [number, number];
  partRange?: [number, number];
  differenceRange?: [number, number];
  /** The sentences, authored by the lesson. One is picked per question. */
  stories?: string[];
  questionsPerRound?: number;
}

export interface StoryBoardParams extends StorySetup {
  question?: StorySetup;
}

export interface StoryQuestion extends RoundQuestion {
  mode: StoryMode;
  /** The sentence, with everything filled in. */
  text: string;
  rows: StoryRow[];
  /** The numbers the story states, for the child to place. */
  chips: number[];
  answer: number;
  /** `multi_step` only: which of the two questions this is. */
  step?: 1 | 2;
}

/* -------------------------------------------------------------------------- */
/* The sentence                                                                */
/* -------------------------------------------------------------------------- */

/** Wording of last resort, in the language on screen. A lesson that authors none still plays. */
const FALLBACK_KEY: Record<StoryMode, string> = {
  join: "story.fallbackJoin",
  ppw: "story.fallbackPpw",
  change_unknown: "story.fallbackChangeUnknown",
  start_unknown: "story.fallbackStartUnknown",
  compare: "story.fallbackCompare",
  multi_step: "story.fallbackMultiStep",
};

const fill = (
  template: string,
  parts: { name: string; other: string; thing: Thing; values: number[] },
): string =>
  template
    .replaceAll("{name}", parts.name)
    .replaceAll("{other}", parts.other)
    .replaceAll("{thing}", parts.thing.many)
    .replaceAll("{one}", parts.thing.one)
    .replaceAll("{a}", String(parts.values[0] ?? ""))
    .replaceAll("{b}", String(parts.values[1] ?? ""))
    .replaceAll("{c}", String(parts.values[2] ?? ""));

/* -------------------------------------------------------------------------- */
/* The bar                                                                     */
/* -------------------------------------------------------------------------- */

/**
 * What the bar looks like for each kind of story.
 *
 * This is the whole pedagogy of the engine in one function: the same three
 * numbers, arranged so that which one is missing is visible. A join has both
 * parts and asks for the whole; a start-unknown has the whole and one part and
 * asks for the other — and they are told apart by where the empty box sits,
 * not by re-reading the sentence.
 */
const barFor = (
  mode: StoryMode,
  numbers: StoryNumbers,
  names: [string, string],
  step: 1 | 2,
): { rows: StoryRow[]; chips: number[]; answer: number } => {
  const [v0, v1, v2] = numbers.values;

  switch (mode) {
    case "ppw":
      return {
        rows: [{ slots: [{ id: "p1", value: v0, label: ta("story.slotFirstPart") }, { id: "p2", value: v1, label: ta("story.slotSecondPart") }] }],
        chips: [v0, v1],
        answer: numbers.answer,
      };

    case "change_unknown":
      // The whole is known and one part is not: the empty box is the change.
      return {
        rows: [
          {
            whole: v1,
            slots: [{ id: "start", value: v0, label: ta("story.slotStart") }, { id: "change", label: ta("story.slotAdded") }],
          },
        ],
        chips: [v0],
        answer: numbers.answer,
      };

    case "start_unknown":
      // Same bar, empty box at the other end. That difference is the lesson.
      return {
        rows: [
          {
            whole: v1,
            slots: [{ id: "start", label: ta("story.slotStart") }, { id: "change", value: v0, label: ta("story.slotAdded") }],
          },
        ],
        chips: [v0],
        answer: numbers.answer,
      };

    case "compare":
      return {
        rows: [
          { label: names[0], slots: [{ id: "small", value: v0, label: ta("story.slotSmaller") }] },
          {
            label: names[1],
            slots: [
              { id: "same", value: v0, label: ta("story.slotSame") },
              { id: "more", value: v1, label: ta("story.slotMore") },
            ],
          },
        ],
        chips: [v0, v0, v1],
        answer: numbers.answer,
      };

    case "multi_step":
      return step === 1
        ? {
            rows: [{ slots: [{ id: "s1", value: v0, label: ta("story.slotToStart") }, { id: "s2", value: v1, label: ta("story.slotFirstLot") }] }],
            chips: [v0, v1],
            answer: numbers.intermediate!,
          }
        : {
            rows: [
              {
                slots: [
                  { id: "sofar", value: numbers.intermediate!, label: ta("story.slotSoFar") },
                  { id: "s3", value: v2, label: ta("story.slotSecondLot") },
                ],
              },
            ],
            chips: [numbers.intermediate!, v2],
            answer: numbers.answer,
          };

    case "join":
    default:
      return {
        rows: [{ slots: [{ id: "start", value: v0, label: ta("story.slotToStart") }, { id: "change", value: v1, label: ta("story.slotAdded") }] }],
        chips: [v0, v1],
        answer: numbers.answer,
      };
  }
};

/** Carried between the two halves of a multi-step story. */
export interface StoryMemory {
  /** Which kind of story this is, so a cycle cannot resume the wrong one. */
  mode: StoryMode;
  numbers: StoryNumbers;
  names: [string, string];
  thing: Thing;
  text: string;
}

export const buildQuestion = (
  setup: StorySetup,
  index: number,
  seen: Set<string>,
  memory: { current: StoryMemory | null },
): StoryQuestion => {
  const mode = modeAt<StoryMode>(setup, index, "join");
  /*
   * A multi-step story is two questions of the round, not two answers to one.
   *
   * The first asks what there was after the first change; the second carries
   * that forward. Two submits, two attempts, two rows in the log — which is the
   * honest record, because a child can get the first step right and the second
   * wrong and that is worth knowing.
   */
  /*
   * Step two is only ever the second half of a story that has just had its
   * first half asked.
   *
   * Read off the memory rather than off the index. A practice run cycles
   * modes, so an even-numbered question is not reliably the second half of
   * anything — decided by parity alone it would carry a story from a different
   * mode, or resume one that had never been started.
   */
  const resuming = mode === "multi_step" && memory.current?.mode === "multi_step" && index % 2 === 0;
  const step: 1 | 2 = resuming ? 2 : 1;

  let memo = resuming ? memory.current : null;
  if (!memo) {
    const numbers = drawStory(mode, {
      startRange: setup.startRange,
      changeRange: setup.changeRange,
      partRange: setup.partRange,
      differenceRange: setup.differenceRange,
    });
    const names = twoNames(pick);
    const thing = pick(preferInterests(THINGS, item => item.interests, { skillId: "addition" }));
    const template = setup.stories?.length ? pick(setup.stories) : ta(FALLBACK_KEY[mode]);
    memo = {
      mode,
      numbers,
      names,
      thing,
      text: fill(template, { name: names[0], other: names[1], thing, values: numbers.values }),
    };
    memory.current = memo;
  }

  const { rows, chips, answer } = barFor(mode, memo.numbers, memo.names, step);
  const key = `${memo.numbers.values.join(",")}:${step}`;
  seen.add(key);

  return {
    id: `q${index}-${Date.now().toString(36)}`,
    taskKind: `story_${mode}${mode === "multi_step" ? `_step${step}` : ""}`,
    mode,
    text: memo.text,
    rows,
    chips,
    answer,
    step: mode === "multi_step" ? step : undefined,
    expected: String(answer),
    itemCount: answer,
  };
};

export const promptFor = (q: StoryQuestion): string =>
  q.step ? ta(q.step === 1 ? "story.firstStep" : "story.secondStep", { text: q.text }) : q.text;

/**
 * What the child is being asked to work out, per story type.
 *
 * These six lessons are not six wordings of one problem — they are six
 * *structures*, and which one it is decides the whole move. A join story runs
 * forwards; a start-unknown runs backwards from the end; a comparison is not
 * about a total at all. One generic "put the number in the box" ladder served
 * all six for as long as this engine has existed, which meant five of the six
 * lessons taught their technique in the prompt and then helped with somebody
 * else's.
 */
const STORY_MOVE_KEY: Record<StoryMode, string> = {
  join: "story.moveJoin",
  ppw: "story.movePpw",
  change_unknown: "story.moveChangeUnknown",
  start_unknown: "story.moveStartUnknown",
  compare: "story.moveCompare",
  multi_step: "story.moveMultiStep",
};
const storyMove = (mode: StoryMode): string => ta(STORY_MOVE_KEY[mode]);

export function storyHints(
  q: StoryQuestion,
  state: { placed: Record<string, number>; kidTip?: string },
): string[] {
  const toPlace = q.rows.flatMap((r) => r.slots).filter((s) => s.value !== undefined);
  const left = toPlace.filter((s) => state.placed[s.id] === undefined);
  const unknown = q.rows.flatMap((r) => r.slots).find((s) => s.value === undefined);

  if (left.length > 0) {
    return composeHints(
      state.kidTip ?? ta("story.hintPlaceTip"),
      /* Named, not described: "the box for to start with" is what reading the
         label into a sentence produced, and it is not English. */
      ta("story.hintWhichBox", { label: left[0].label }),
      // Even while the bar is still being filled, the rung names this story's
      // own shape — two lessons that place numbers the same way do not teach
      // the same thing once the numbers are down.
      ta("story.hintPutThere", { value: left[0].value ?? 0, move: storyMove(q.mode) }),
    );
  }

  return composeHints(
    state.kidTip ?? ta("story.hintBuiltTip"),
    unknown ? ta("story.hintBuiltEmpty", { label: unknown.label }) : ta("story.hintBuilt"),
    // The technique, not the number: the child produces the answer by doing it.
    storyMove(q.mode),
  );
}

/* -------------------------------------------------------------------------- */
/* Drawing                                                                     */
/* -------------------------------------------------------------------------- */

const SlotBox: React.FC<{
  slot: Slot;
  placed?: number;
  held: boolean;
  onTap?: () => void;
  tone: string;
}> = ({ slot, placed, held, onTap, tone }) => {
  const unknown = slot.value === undefined;
  const content = unknown ? "?" : placed !== undefined ? placed : "";
  return (
    <motion.button
      type="button"
      onClick={onTap}
      disabled={!onTap}
      layout
      whileTap={onTap ? { scale: 0.96 } : undefined}
      transition={SPRING.tap}
      aria-label={
        placed !== undefined
          ? ta("story.boxHolding", { label: slot.label, value: placed })
          : ta(unknown ? "story.boxUnknown" : "story.boxEmpty", { label: slot.label })
      }
      aria-pressed={held}
      className={`flex-1 min-w-[4.5rem] h-14 sm:h-16 rounded-xl border-2 flex items-center justify-center text-2xl font-black tabular-nums ${
        unknown
          ? `${CHANGE.soft} ${CHANGE.border} ${CHANGE.text} border-dashed`
          : placed !== undefined
            ? `${tone} border-transparent text-white`
            : "bg-surface/60 border-dashed border-line text-ink/25"
      } ${held ? "ring-4 ring-rose-400/50" : ""}`}
    >
      {content || (unknown ? "?" : "")}
    </motion.button>
  );
};


/**
 * On paper.
 *
 * A story problem is words already, and the best case for printing at all: it
 * reads the same on a page as on a screen. The second step of a two-step story
 * carries its own question, exactly as the round asks it.
 */
export const printedFor = (q: StoryQuestion): PrintedQuestion => ({
  text: promptFor(q),
  answer: q.expected ?? "",
});

export const StoryBoard: React.FC<ActivityProps<StoryBoardParams>> = ({
  params,
  koda,
  onComplete,
  lesson,
}) => {
  // Re-render when the language changes: every line below reads the catalog.
  useT();
  const setup = usePracticeSetup<StorySetup>({ ...params, ...params.question });
  const totalQuestions = setup.questionsPerRound ?? 5;
  const copy = playCopy(params);
  /** Practice takes the scaffolding away: no hints, no explanation, no voice. */
  const practising = isPractice(setup);
  const seen = useRef(new Set<string>());
  const memory = useRef<StoryMemory | null>(null);
  const nudge = useNudge(koda);

  const [placed, setPlaced] = useState<Record<string, number>>({});
  const [usedChips, setUsedChips] = useState<number[]>([]);
  const [held, setHeld] = useState<number | null>(null);
  const [entry, setEntry] = useState("");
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
        (used, memo) => buildQuestion(setup, index, used, memo), memory),
      [params, setup],
    ),
    onComplete: (result) => {
      void koda.progress.nextStep().then((r) => setNextStep(r ?? undefined));
      onComplete(result);
    },
  });

  const question = round.question as StoryQuestion;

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

  useEffect(() => {
    setPlaced({});
    setUsedChips([]);
    setHeld(null);
    setEntry("");
    nudge.clear();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [question.id]);

  /*
   * Put the work back the way this question started.
   *
   * The same lines the effect above runs when a new question arrives, called
   * from a button instead. A wrong answer keeps the child on the same question,
   * and without this the board they got wrong is still in front of them with no
   * way back except undoing every move by hand.
   */
  const restart = (): void => {
    setPlaced({});
    setUsedChips([]);
    setHeld(null);
    setEntry("");
    nudge.clear();
  };


  // Practice says nothing at all, on top of the family's own voice switch.
  const speaks = !practising && koda.config.isEnabled("audio_speech", true);
  const scaffold = koda.config.isEnabled("strategy_scaffold", true);


  const slots = question.rows.flatMap((r) => r.slots);
  const toPlace = slots.filter((s) => s.value !== undefined);
  const built = toPlace.every((s) => placed[s.id] !== undefined);

  const tapChip = (_value: number, at: number) => {
    if (round.feedback) return;
    setHeld((h) => (h === at ? null : at));
    playChrome(koda, "clink");
  };

  const tapSlot = (slot: Slot) => {
    if (round.feedback || held === null) return;
    const value = question.chips[held];
    if (slot.value === undefined) {
      guide.stumbled();
      nudge.refuse(ta("story.refuseUnknown"));
      return;
    }
    if (slot.value !== value) {
      // Putting a number where it does not belong is the mistake the model
      // exists to prevent, so it is answered rather than silently accepted.
      guide.stumbled();
      nudge.refuse(ta("story.refuseWrong", { value, label: slot.label }));
      return;
    }
    setPlaced((prev) => ({ ...prev, [slot.id]: value }));
    setUsedChips((prev) => [...prev, held]);
    setHeld(null);
    koda.haptics.tap();
    playChrome(koda, "pop");
  };

  const check = () => {
    if (round.feedback) return;
    if (!built) {
      guide.stumbled();
      nudge.refuse(ta("story.refuseBuild"));
      return;
    }
    if (entry === "") {
      guide.stumbled();
      nudge.refuse(ta("story.refuseType"));
      return;
    }
    const given = Number(entry);
    const correct = given === question.answer;
    if (!correct) setEntry("");
    playChrome(koda, correct ? "success" : "error");
    correct ? koda.haptics.success() : koda.haptics.tap();
    submit({
      correct,
      given: entry,
      errorKind: correct ? undefined : Math.abs(given - question.answer) === 1 ? "off_by_one" : "off_by_more",
      title: correct ? ta("story.rightTitle") : ta("notQuite"),
      message: correct
        ? ta("story.right", { answer: question.answer })
        : ta("story.wrong", { answer: question.answer }),
    });
  };

  const prompt = promptFor(question);

  /*
   * The coach: the same ladder, offered rather than waited for.
   *
   * `hints` is built once and handed to both — the Hint button shows it and
   * the coach raises it — so a child meets one set of words however the help
   * arrived, rather than two systems with two vocabularies.
   */
  const hints = practising ? [] : storyHints(question, { placed, kidTip: copy.kidTip });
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
    question.mode === "compare" ? [question.chips[0], question.chips[2]]
      : question.rows[0].whole !== undefined ? [question.chips[0], question.rows[0].whole]
      : question.chips,
  );
  const guide = useGuide({
    hintPopup: true,
    koda,
    enabled: guided,
    setup: guideCfg,
    questionId: question.id,
    rungs: round.attempt > 1 && teaching.safeHints ? teaching.safeHints : hints,
    target: -1,
    progress: Object.keys(placed).length,
    done: false,
    paused: Boolean(round.feedback || round.score || teaching.walkthrough),
    useSupport: round.useSupport,
  });

  return (
    <SkillRound
      koda={koda}
      lesson={lesson}
      fallbackTitle={ta("story.title")}
      round={round}
      totalQuestions={totalQuestions}
      prompt={prompt}
      iconName="search"
      iconTone="pink"
      tagLabels={tagLabelsFrom(koda)}
      nudge={nudge.message}
      hints={hints}
      guide={practising ? undefined : guide}
      guideExample={teaching.example}
      retryVisual={teaching.retryVisual}
      together={teaching.together}
      guideMethod={copy.stepByStep}
      onStartOver={
        !round.feedback && (usedChips.length > 0 || held !== null || entry !== "" || Object.keys(placed).length > 0) ? restart : undefined
      }
      onExit={koda.ui.exit}
      onReadAloud={
        !speaks
          ? undefined
          : () => {
            round.useSupport("audio_replay");
            // These children cannot read the problem: a story they can only read is
            // a story they do not get.
            void koda.speech.say(question.text, speechRate(koda));
            }
      }
      recommendation={nextStep}
    >
      {teaching.walkthrough || <>
      <div className="space-y-4">
        {/* The story is the prompt above; the scene is the bar it turns into,
            and printing the words twice only makes the child read them twice. */}
        <div className={`${SCENE} p-5 sm:p-7 space-y-5`}>
          <div className="space-y-3">
            {question.rows.map((row, r) => (
              <div key={r} className="space-y-1">
                {row.whole !== undefined && (
                  <p className={`text-center text-sm font-bold ${TOTAL.text} tabular-nums`}>
                    {ta("story.altogether", { whole: row.whole })}
                  </p>
                )}
                <div className="flex items-center gap-2">
                  {row.label && (
                    <span className="w-12 text-right text-sm font-bold text-ink/55">{row.label}</span>
                  )}
                  <div className="flex-1 flex gap-1.5">
                    {row.slots.map((slot, i) => (
                      <SlotBox
                        key={slot.id}
                        slot={slot}
                        placed={placed[slot.id]}
                        held={false}
                        tone={i === 0 ? ADDEND_A.solid : ADDEND_B.solid}
                        onTap={
                          round.feedback || placed[slot.id] !== undefined ? undefined : () => tapSlot(slot)
                        }
                      />
                    ))}
                  </div>
                </div>
              </div>
            ))}
          </div>

          {scaffold && !built && (
            <p className="text-center text-sm font-bold text-ink/55">
              {ta("story.tapHelp")}
            </p>
          )}
        </div>

        {/* The numbers the story states, waiting to be put somewhere. */}
        {!built && (
          <div className="flex flex-wrap items-center justify-center gap-2.5">
            {question.chips.map((value, i) =>
              usedChips.includes(i) ? null : (
                <motion.button
                  key={i}
                  type="button"
                  onClick={() => tapChip(value, i)}
                  disabled={Boolean(round.feedback)}
                  whileHover={{ scale: 1.06, y: -2 }}
                  whileTap={{ scale: 0.9 }}
                  transition={SPRING.tap}
                  aria-label={ta("story.chip", { n: i + 1, value })}
                  aria-pressed={held === i}
                  className={themeSystem.button(
                    held === i ? "success" : "secondary",
                    "choice",
                    "min-w-[4rem]",
                  )}
                >
                  {value}
                </motion.button>
              ),
            )}
          </div>
        )}

        {built && (
          <div className="space-y-3">
            <div className="flex items-center justify-center gap-3">
              <span className="text-sm font-bold uppercase tracking-wide text-ink/50">{ta("answer")}</span>
              <span
                className={`min-w-[5rem] h-14 px-4 rounded-2xl border-2 border-dashed ${CHANGE.border} flex items-center justify-center text-3xl font-black tabular-nums text-ink`}
                aria-label={entry ? ta("answerIs", { value: entry }) : ta("answerEmpty")}
              >
                {entry || <span className="text-ink/25">?</span>}
              </span>
            </div>
            <NumberPad
              onDigit={(d) => setEntry((v) => `${v}${d}`.slice(0, 4))}
              onDelete={() => setEntry((v) => v.slice(0, -1))}
              disabled={Boolean(round.feedback)}
            />
          </div>
        )}

        <div className="flex justify-center">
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
        </div>
      </div>
      </>}
    </SkillRound>
  );
};

/**
 * How this technique goes, for a sheet that has to teach it.
 *
 * Written for paper: no control is named, nothing is tapped, and each line is
 * something a child could do with a pencil or in their head. See `method` on
 * `WorksheetSource` for why this is not the lesson's own `stepByStep`.
 */
export const methodFor = (): string[] => [ta("story.method1"), ta("story.method2"), ta("story.method3")];

export const figureFor = (q: StoryQuestion) => (
  <div className="space-y-1">
    {q.rows.map((row,i) => (
      <div key={i}>
        {row.label && <span>{row.label}</span>}
        {row.whole !== undefined && <strong>{row.whole}</strong>}
        <div className="flex" dir="ltr">
          {row.slots.map(slot => (
            <span key={slot.id} className="min-w-10 border border-current px-2 text-center"
              style={{width:q.mode === "compare" && slot.id !== "more" ? "60%" : "40%"}}>
              {slot.value ?? "?"}
            </span>
          ))}
        </div>
      </div>
    ))}
  </div>
);
