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
import { ADDEND_A, ADDEND_B, TOTAL } from "../internal/data/additionPalette";
import { SCENE } from "../internal/data/additionLayout";
import { useNudge } from "../internal/ui/useNudge";
import { speechRate, tagLabelsFrom } from "../internal/data/additionChrome";
import { isPractice, type PracticeSetup } from "../../kit";
import { STRATEGIES, byId, fittingFor, type Strategy } from "../internal/data/strategyCards";
import { drawPair, pairKey, shuffle, withoutRepeat, type PairSpec } from "../internal/data/additionNumbers";
import { listAnd, ta } from "../internal/i18n";
import { useT } from "../../../lib/i18n";

/**
 * The last lesson, and the only one with more than one right answer.
 *
 * Every technique before this taught a child *how*. This one asks *which* — and
 * the honest answer is usually "any of these three". So more than one card is
 * accepted, and the feedback names why the one they picked suits these
 * particular numbers, rather than congratulating them for guessing the answer
 * somebody had in mind.
 *
 * Then it asks the question that actually separates strategies: not which is
 * correct, but which took fewer steps. Counting on reaches 67 from 48 + 19 in
 * nineteen moves; rounding and giving back does it in three. Both are right.
 * Seeing the two laid side by side and counted is what "compare strategies"
 * means to an eight-year-old — not an essay.
 */

export type StrategyMode = "compare_paths";

export interface StrategySetup extends PracticeSetup {
  mode?: StrategyMode;
  addendRange?: [number, number];
  aRange?: [number, number];
  bRange?: [number, number];
  sumMax?: number;
  questionsPerRound?: number;
}

export interface StrategyPickerParams extends StrategySetup {
  question?: StrategySetup;
}

export interface StrategyQuestion extends RoundQuestion {
  a: number;
  b: number;
  sum: number;
  /** 1 asks which strategy suits it; 2 compares two of them. */
  step: 1 | 2;
  /** Every strategy worth using here. Any of them is a right answer. */
  fitting: string[];
  /** The cards on offer — the good ones, and ones that do not suit. */
  options: Strategy[];
  /** Step 2: the two routes being compared, worked out. */
  paths?: { id: string; name: string; lines: string[] }[];
  /** Step 2: which of the two took fewer moves. */
  shorter?: string;
}

/** Numbers with at least one clever route, or the lesson has nothing to ask. */
const DEFAULT_SPEC: PairSpec = { addendRange: [6, 48] };

export const specFor = (setup: StrategySetup): PairSpec => {
  const spec: PairSpec = { ...DEFAULT_SPEC };
  if (setup.addendRange) spec.addendRange = setup.addendRange;
  if (setup.aRange) spec.aRange = setup.aRange;
  if (setup.bRange) spec.bRange = setup.bRange;
  if (setup.sumMax !== undefined) spec.sumMax = setup.sumMax;
  return spec;
};

/** Carried between the two halves of one problem. */
export interface ProblemMemory {
  a: number;
  b: number;
  sum: number;
  fitting: string[];
  chosen?: string;
}

export const buildQuestion = (
  setup: StrategySetup,
  index: number,
  seen: Set<string>,
  memory: { current: ProblemMemory | null },
): StrategyQuestion => {
  const step: 1 | 2 = index % 2 === 0 ? 2 : 1;
  let memo = memory.current;

  if (step === 1 || !memo) {
    /*
     * Only numbers where something clever applies.
     *
     * Counting on always fits, so a pair with nothing else available would
     * leave one card correct and the lesson pointless — the whole question is
     * which of several routes is worth taking.
     */
    const drawn = withoutRepeat(
      () => {
        let pair = drawPair(specFor(setup));
        for (let tries = 0; tries < 60 && fittingFor(pair.a, pair.b).length < 2; tries += 1) {
          pair = drawPair(specFor(setup));
        }
        return pair;
      },
      pairKey,
      seen,
    );
    memo = {
      a: drawn.a,
      b: drawn.b,
      sum: drawn.sum,
      fitting: fittingFor(drawn.a, drawn.b).map((s) => s.id),
    };
    memory.current = memo;
  }

  const base = {
    id: `q${index}-${Date.now().toString(36)}`,
    a: memo.a,
    b: memo.b,
    sum: memo.sum,
    fitting: memo.fitting,
    itemCount: memo.sum,
  };

  if (step === 2) {
    // The route they chose against the plainest one there is, unless they chose
    // that — in which case, against the best one available.
    const chosen = memo.chosen ?? memo.fitting[0];
    const other =
      chosen === "count_on"
        ? memo.fitting.find((id) => id !== "count_on") ?? "count_on"
        : "count_on";
    const paths = shuffle([chosen, other]).map((id) => {
      const s = byId(id);
      return { id, name: s.name, lines: s.work(memo!.a, memo!.b) };
    });
    const shorter = paths.reduce((best, p) => (p.lines.length < best.lines.length ? p : best));
    return {
      ...base,
      taskKind: "strategy_compare",
      step: 2,
      options: [],
      paths,
      shorter: shorter.id,
      expected: shorter.id,
    };
  }

  // Four cards: everything that fits, padded with ones that do not.
  const fits = memo.fitting.map(byId);
  const misfits = STRATEGIES.filter((s) => !memo!.fitting.includes(s.id));
  const options = shuffle([...fits, ...misfits].slice(0, Math.max(4, fits.length)));

  return {
    ...base,
    taskKind: "strategy_choose",
    step: 1,
    options,
    // Several right answers, so the log holds all of them rather than one.
    expected: memo.fitting.join("|"),
  };
};

export const promptFor = (q: StrategyQuestion, template?: string): string => {
  const filled = template
    ?.replaceAll("{a}", String(q.a))
    .replaceAll("{b}", String(q.b))
    .replaceAll("{sum}", String(q.sum));
  if (filled && q.step === 1) return filled;
  return q.step === 2
    ? ta("strategyPicker.promptPaths", { sum: q.sum })
    : ta("strategyPicker.prompt", { a: q.a, b: q.b });
};


export const printedFor = (q: StrategyQuestion): PrintedQuestion => ({
  text: `${q.a} + ${q.b}. ${ta(q.paths ? "worked.paperCompare" : "worked.paper")}`,
  answer: q.paths
    ? q.paths.filter(p => p.lines.length === Math.min(...q.paths!.map(path => path.lines.length))).map(p=>p.name).join(" / ")
    : q.options.filter(option=>q.fitting.includes(option.id)).map(option=>option.name).join(" / "),
});

export const methodFor = () => [ta("worked.routes.first"), ta("worked.routes.next"), ta("worked.routes.finish")];

export const figureFor = (q: StrategyQuestion) => (
  <ol className="list-decimal pl-5 text-sm">
    {q.paths ? q.paths.map(path => (
      <li key={path.id}>{path.name} · {path.lines.length}</li>
    )) : q.options.map(option => <li key={option.id}>{option.name}</li>)}
  </ol>
);

export function strategyHints(
  q: StrategyQuestion,
  state: { kidTip?: string },
): string[] {
  if (q.step === 2) {
    return composeHints(
      state.kidTip ?? ta("strategyPicker.hintPathsTip"),
      ta("strategyPicker.hintPathsCount"),
      // Stops at the method: counting them is the question.
      ta("strategyPicker.hintPathsSame"),
    );
  }
  const fits = q.fitting.map(byId);
  return composeHints(
    state.kidTip ?? ta("strategyPicker.hintTip"),
    fits.length > 1
      ? ta("strategyPicker.hintSeveral", { a: q.a, b: q.b })
      : ta("strategyPicker.hintSpecial", { a: q.a, b: q.b }),
    fits[0]!.why(q.a, q.b),
  );
}

export const StrategyPicker: React.FC<ActivityProps<StrategyPickerParams>> = ({
  params,
  koda,
  onComplete,
  lesson,
}) => {
  // Re-render when the language changes: every line below reads the catalog.
  useT();
  const setup: StrategySetup = { ...params, ...params.question };
  const totalQuestions = setup.questionsPerRound ?? 6;
  const copy = playCopy(params);
  /** Practice takes the scaffolding away: no hints, no explanation, no voice. */
  const practising = isPractice(setup);
  const seen = useRef(new Set<string>());
  const memory = useRef<ProblemMemory | null>(null);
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
        (used, memo) => buildQuestion(setup, index, used, memo), memory),
      [params],
    ),
    onComplete: (result) => {
      void koda.progress.nextStep().then((r) => setNextStep(r ?? undefined));
      onComplete(result);
    },
  });

  const question = round.question as StrategyQuestion;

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
    nudge.clear();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [question.id]);

  const scaffold = koda.config.isEnabled("strategy_scaffold", true);


  const chooseStrategy = (s: Strategy) => {
    if (round.feedback) return;
    const correct = question.fitting.includes(s.id);
    if (correct && memory.current) memory.current.chosen = s.id;
    playChrome(koda, correct ? "success" : "error");
    correct ? koda.haptics.success() : koda.haptics.tap();

    const others = question.fitting.filter((id) => id !== s.id).map(byId);
    submit({
      correct,
      given: s.id,
      errorKind: correct ? undefined : "unknown",
      title: correct ? ta("strategyPicker.goodChoice") : ta("strategyPicker.notThese"),
      message: correct
        ? others.length > 0
          ? ta("strategyPicker.rightOthers", {
              why: s.why(question.a, question.b),
              others: listAnd(others.map((o) => o.name)),
            })
          : s.why(question.a, question.b)
        : ta("strategyPicker.wrong", {
            name: s.name,
            a: question.a,
            b: question.b,
            why: byId(question.fitting[0]).why(question.a, question.b),
          }),
    });
  };

  const judgePath = (id: string) => {
    if (round.feedback) return;
    const correct = question.paths!.find(path => path.id === id)?.lines.length === Math.min(...question.paths!.map(path => path.lines.length));
    const short = question.paths!.find((p) => p.id === question.shorter)!;
    const long = question.paths!.find((p) => p.id !== question.shorter)!;
    playChrome(koda, correct ? "success" : "error");
    correct ? koda.haptics.success() : koda.haptics.tap();
    submit({
      correct,
      given: id,
      errorKind: correct ? undefined : "unknown",
      title: short.lines.length === long.lines.length ? ta("thatIsRight") : correct ? ta("strategyPicker.fewer") : ta("countAgain"),
      message: short.lines.length === long.lines.length ? ta("worked.equalPaths") : ta("strategyPicker.pathsMessage", {
        count: short.lines.length,
        short: short.name,
        long: long.name,
        longSteps: long.lines.length,
        sum: question.sum,
      }),
    });
  };

  const prompt = promptFor(question, copy.prompts?.default);

  /*
   * The coach: the same ladder, offered rather than waited for.
   *
   * `hints` is built once and handed to both — the Hint button shows it and
   * the coach raises it — so a child meets one set of words however the help
   * arrived, rather than two systems with two vocabularies.
   */
  const hints = practising ? [] : strategyHints(question, { kidTip: copy.kidTip });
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
    "compare_paths", question.id, practising, koda, round.useSupport,
    [question.a, question.b], undefined, undefined, question.paths?.map(p => p.name + " · " + p.lines.length),
  );
  const guide = useGuide({
    hintPopup: true,
    koda,
    enabled: guided,
    setup: guideCfg,
    questionId: question.id,
    rungs: round.attempt > 1 && teaching.safeHints ? teaching.safeHints : hints,
    target: -1,
    progress: 0,
    done: false,
    paused: Boolean(round.feedback || round.score || teaching.walkthrough),
    useSupport: round.useSupport,
  });

  return (
    <SkillRound
      koda={koda}
      lesson={lesson}
      fallbackTitle={ta("strategyPicker.title")}
      round={round}
      totalQuestions={totalQuestions}
      prompt={prompt}
      iconName="sparkles"
      iconTone="purple"
      tagLabels={tagLabelsFrom(koda)}
      nudge={nudge.message}
      hints={hints}
      guide={practising ? undefined : guide}
      guideExample={teaching.example}
      retryVisual={teaching.retryVisual}
      together={teaching.together}
      guideMethod={copy.stepByStep}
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
        <div className={`${SCENE} p-5 sm:p-7 space-y-4`}>
          <p className="text-center text-4xl sm:text-5xl font-black tabular-nums text-ink">
            <span className={ADDEND_A.text}>{question.a}</span>
            <span className="text-ink/35"> + </span>
            <span className={ADDEND_B.text}>{question.b}</span>
            {question.step === 2 && (
              <>
                <span className="text-ink/35"> = </span>
                <span className={TOTAL.text}>{question.sum}</span>
              </>
            )}
          </p>

          {question.step === 2 ? (
            <div className="grid gap-3 sm:grid-cols-2">
              {question.paths!.map((path) => (
                <motion.button
                  key={path.id}
                  type="button"
                  onClick={() => judgePath(path.id)}
                  disabled={Boolean(round.feedback)}
                  whileHover={{ scale: 1.02 }}
                  whileTap={{ scale: 0.98 }}
                  transition={SPRING.tap}
                  aria-label={ta("strategyPicker.pathLabel", { name: path.name, count: path.lines.length })}
                  className={`${themeSystem.card("bordered")} text-left space-y-1.5`}
                >
                  <span className="block text-sm font-black uppercase tracking-wide text-ink/60">
                    {path.name}
                  </span>
                  <ol className="space-y-0.5">
                    {path.lines.map((line, i) => (
                      <li key={i} className="text-sm font-semibold text-ink/80 tabular-nums">
                        {i + 1}. {line}
                      </li>
                    ))}
                  </ol>
                  {scaffold && (
                    <span className="block text-xs font-bold text-ink/45">
                      {ta("worked.moves", { count: path.lines.length })}
                    </span>
                  )}
                </motion.button>
              ))}
            </div>
          ) : (
            scaffold && (
              <p className="text-center text-sm font-bold text-ink/55">
                {ta("strategyPicker.help")}
              </p>
            )
          )}
        </div>

        {question.step === 1 && (
          <div className="grid gap-2.5 sm:grid-cols-2">
            {question.options.map((s) => (
              <motion.button
                key={s.id}
                type="button"
                onClick={() => chooseStrategy(s)}
                disabled={Boolean(round.feedback)}
                whileHover={{ scale: 1.03 }}
                whileTap={{ scale: 0.96 }}
                transition={SPRING.tap}
                aria-label={s.name}
                className={themeSystem.button("secondary", "md", "justify-start text-left")}
              >
                {s.name}
              </motion.button>
            ))}
          </div>
        )}
      </div>
      </>}
    </SkillRound>
  );
};
