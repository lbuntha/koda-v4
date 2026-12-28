import React, { useCallback, useMemo, useState } from "react";
import type { ActivityProps } from "../../types";
import {
  SkillRound, TOGETHER_RING, TogetherCue, composeHints, isPractice, playCopy, useSkillRound, useTogether, type RoundQuestion,
} from "../../kit";
import { pour } from "../internal/pour";
import { LabShelf, labWall } from "../internal/LabShelf";
import { buildPrediction } from "../internal/predict";
import { specFor } from "../internal/specs";
import { GLYPH, colourName, cssColour, nameOf, shapeOf } from "../internal/paint";
import { tb } from "../internal/i18n";
import { useT } from "../../../lib/i18n";
import { topRun, type Pour, type Rack } from "../internal/types";
import { bottleGuideMethod, useBottleGuide } from "../internal/useBottleGuide";

/**
 * "Which rack comes next?"
 *
 * Lessons 23 and 24. The child reads a rack, is told one or two pours, and
 * picks the result from four — so this scores from a picture rather than from
 * doing, which is the whole point: predicting a pour is a different skill from
 * making one, and a child who can sort by trial and error may not be able to
 * say in advance what a pour will do.
 *
 * The racks are drawn small and flat. There is no animation, nothing to pick
 * up, and no pour rule enforced here — the rules live in `internal/`, the
 * distractors live in `internal/predict.ts`, and this file only draws and
 * scores.
 */

interface PredictSetup {
  spec?: string;
  specs?: string[];
  questionsPerRound?: number;
  practice?: boolean;
  seed?: string;
  /** This sitting's own shuffle, so playing the lesson again is a new puzzle. */
  deal?: string;
  /** Pours to imagine before choosing. */
  steps?: 1 | 2;
}

export interface PredictParams extends PredictSetup {
  question?: PredictSetup;
}

export interface PredictQuestion extends RoundQuestion {
  start: Rack;
  moves: Pour[];
  choices: Rack[];
  answer: number;
  hues: number[];
}

const say = (moves: Pour[]): string =>
  moves
    .map((m) => tb("predict.move", { from: String(m.from + 1), to: String(m.to + 1) }))
    .reduce((a, b) => tb("predict.then", { a, b }));

export function buildQuestion(params: PredictParams, index: number): PredictQuestion {
  const setup = { ...params, ...params.question };
  const cycle = setup.specs?.length ? setup.specs : [setup.spec ?? "guess-the-result"];
  const spec = specFor(cycle[(index - 1) % cycle.length]) ?? specFor("guess-the-result")!;
  const steps: 1 | 2 = setup.steps === 2 ? 2 : 1;
  const p = buildPrediction(spec, setup.seed ?? setup.deal ?? "bottle-sort", index, steps);
  return {
    id: `predict-${spec.id}-${index}`,
    taskKind: `predict_${spec.id}`,
    prompt: tb("predict.prompt", { moves: say(p.moves) }),
    // The answer key is the rack, described: a choice index would say nothing
    // in the log once the shuffle changed.
    expected: describe(p.choices[p.answer]),
    itemCount: p.choices.length,
    start: p.start,
    moves: p.moves,
    choices: p.choices,
    answer: p.answer,
    hues: p.hues,
  };
}

/** A rack in words, for the accessible name. */
function describeSpoken(rack: Rack): string {
  return rack
    .map((b, i) => tb("predict.bottleLine", {
      n: String(i + 1),
      contents: b.seg.length ? b.seg.map(colourName).join(", ") : tb("predict.empty"),
    }))
    .join("; ");
}

/** A rack in words, for the answer key. English always, so the log does not change with the language. */
function describe(rack: Rack): string {
  return rack
    .map((b, i) => `bottle ${i + 1}: ${b.seg.length ? b.seg.map(nameOf).join(", ") : "empty"}`)
    .join("; ");
}

export function predictHints(question: PredictQuestion, kidTip?: string): string[] {
  const first = question.moves[0];
  return composeHints(
    kidTip ?? (question.moves.length === 1 ? tb("predict.tipOne") : tb("predict.tipTwo")),
    tb("predict.onTop", { n: String(first.from + 1) }),
    question.moves.length === 1
      ? tb("predict.roomOne", { n: String(first.to + 1) })
      : tb("predict.roomTwo"),
  );
}

export const promptFor = (q: PredictQuestion): string => q.prompt ?? tb("predict.title");

/**
 * Geometry for a small, still bottle. The sorter's is animated and stateful,
 * and far too large to reuse at four racks to a screen.
 *
 * Symmetric on purpose: the first draft flared only the left shoulder, which
 * drew a bottle with a stub growing out of one side of its neck.
 */
const W = 34, LAYER = 13, NECK = 3, SHOULDER = 7;
const NL = 12, NR = W - 12;

const MiniRack: React.FC<{
  rack: Rack;
  hues: number[];
  /** On the lab shelf, numbered, and bigger: the rack the question is about. */
  shelf?: { glowing: number; marks: Record<number, number>; onTap?: (index: number) => void };
}> = ({ rack, hues, shelf }) => {
  const tallest = Math.max(...rack.map((b) => b.cap));
  const height = NECK + SHOULDER + tallest * LAYER + 4;
  return (
    <div className={`flex items-end justify-center ${shelf ? "gap-3" : "gap-1"}`}>
      {rack.map((b, i) => {
        const bodyTop = NECK + SHOULDER;
        const bottom = bodyTop + b.cap * LAYER;
        const shown = b.shown ?? b.seg.length;
        const buried = b.seg.length - shown;
        const body = `M${NL} ${NECK} v3`
          + ` C${NL} ${bodyTop - 3} 3 ${bodyTop - 4} 3 ${bodyTop}`
          + ` V${bottom - 4} q0 4 4 4 h${W - 14} q4 0 4 -4 V${bodyTop}`
          + ` C${W - 3} ${bodyTop - 4} ${NR} ${bodyTop - 3} ${NR} ${NECK + 3}`
          + ` V${NECK} Z`;
        const drawing = (
          <svg key={i} viewBox={`0 0 ${W} ${height}`} className={`h-auto w-full ${shelf ? "" : "max-w-[34px]"}`} aria-hidden="true">
            <defs>
              <linearGradient id="mini-round" x1="0" x2="1">
                <stop offset="0" stopColor="#000" stopOpacity=".24" />
                <stop offset=".24" stopColor="#fff" stopOpacity=".34" />
                <stop offset=".6" stopColor="#000" stopOpacity="0" />
                <stop offset="1" stopColor="#000" stopOpacity=".22" />
              </linearGradient>
            </defs>
            <path d={body} className="fill-white/70" />
            <clipPath id={`mini-cap-${b.cap}`}><path d={body} /></clipPath>
            <g clipPath={`url(#mini-cap-${b.cap})`}>
              {b.seg.map((colour, k) => {
                const y = bottom - (k + 1) * LAYER;
                if (k < buried) {
                  return (
                    <g key={k}>
                      <rect x="0" y={y} width={W} height={LAYER} className="fill-slate-300 dark:fill-slate-700" />
                      <text x={W / 2} y={y + LAYER / 2 + 3} textAnchor="middle"
                        className="fill-slate-500 text-[9px] font-bold dark:fill-slate-400">?</text>
                    </g>
                  );
                }
                return (
                  <g key={k}>
                    <rect x="0" y={y} width={W} height={LAYER} fill={cssColour(hues, colour)} />
                    <path d={GLYPH[shapeOf(colour)]} transform={`translate(${W / 2} ${y + LAYER / 2}) scale(.62)`}
                      fill="#fff" fillOpacity=".92" />
                  </g>
                );
              })}
              {b.seg.length > 0 && b.seg.length < b.cap && (
                <ellipse cx={W / 2} cy={bottom - b.seg.length * LAYER} rx={W / 2 - 3} ry="2.4" fill="#fff" opacity=".45" />
              )}
            </g>
            <path d={body} fill="url(#mini-round)" />
            <path d={`M7 ${bodyTop + 3} V${bottom - 8}`} stroke="#fff" strokeOpacity=".7" strokeWidth="1.8" strokeLinecap="round" />
            <path d={body} fill="none" strokeWidth="1.6"
              className="stroke-slate-400 dark:stroke-slate-500" />
          </svg>
        );
        if (!shelf) return drawing;
        return (
          <div key={i} className="flex w-14 flex-col items-center sm:w-20">
            <span className={`mb-1 grid h-6 min-w-6 place-items-center rounded-full px-1 text-sm font-bold tabular-nums ${shelf.marks[i] === undefined ? "" : "bg-violet-700 text-white"}`}>
              {shelf.marks[i]}
            </span>
            {shelf.onTap
              ? <button type="button" data-look={i} onClick={() => shelf.onTap!(i)} aria-label={tb("predict.look", { n: String(i + 1) })}
                  className={`block w-full rounded-xl ${shelf.glowing === i ? TOGETHER_RING : ""}`}>{drawing}</button>
              : drawing}
            <LabShelf n={i + 1} />
          </div>
        );
      })}
    </div>
  );
};

export const PredictThePour: React.FC<ActivityProps<PredictParams>> = ({ params, koda, onComplete, lesson }) => {
  useT();
  const setup = useMemo(() => ({ ...params, ...params.question }), [params]);
  const copy = playCopy(params);
  const practising = isPractice(setup);
  const total = setup.questionsPerRound ?? 3;

  const soundEnabled = koda.config.isEnabled("sound_chimes", true);
  const hintsEnabled = koda.config.isEnabled("move_hints", true);

  const [deal] = useState(() => Math.random().toString(36).slice(2));
  const speechEnabled = koda.config.isEnabled("audio_speech", true);
  const speechRate = koda.config.get("speechRate", 0.95);

  const round = useSkillRound({
    koda,
    totalQuestions: total,
    levelNumber: lesson?.levelNumber ?? 1,
    intro: practising ? undefined : copy.audioPrompt,
    resumable: practising,
    answerSoundDelayMs: (correct) => (correct ? 560 : 240),
    nextQuestion: useCallback((index: number) => buildQuestion({ ...setup, deal }, index), [setup, deal]),
    onComplete,
  });
  const question = round.question as PredictQuestion;

  const say = (text: string) => {
    if (speechEnabled && koda.config.isEnabled("guide_voice", true)) return koda.speech.say(text, { rate: speechRate });
  };
  /**
   * "Let's do it together": the child looks at each pour in turn — how many are
   * on top, how much room there is — and Koda leaves the choice to them.
   */
  const together = useTogether({
    questionId: question.id,
    order: question.moves.flatMap((m) => [m.from, m.to]),
    useSupport: round.useSupport,
    sayStart: () => say(tb("predict.together.from")),
    sayStep: (n) => (n < question.moves.length * 2 ? say(tb(n % 2 ? "predict.together.to" : "predict.together.next")) : undefined),
    sayDone: () => say(tb("predict.together.done")),
  });
  const guiding = together.active && !together.done;
  // The second pour starts from what the first one leaves.
  const looked = together.active ? together.counted.length : 0;
  const now = looked >= 2 && question.moves.length > 1
    ? pour(question.start, question.moves[0].from, question.moves[0].to) : question.start;
  const at = question.moves[looked >= 2 && question.moves.length > 1 ? 1 : 0];
  const inPour = looked - (at === question.moves[0] ? 0 : 2);
  const marks: Record<number, number> = {
    ...(inPour >= 1 ? { [at.from]: topRun(now[at.from]).n } : {}),
    ...(inPour >= 2 ? { [at.to]: now[at.to].cap - now[at.to].seg.length } : {}),
  };

  const hints = practising || !hintsEnabled ? [] : predictHints(question, copy.kidTip);
  const guide = useBottleGuide({
    params,
    koda,
    practising,
    questionId: question.id,
    rungs: hints,
    round,
    /* Highlighting a choice would hand over the prediction. */
    target: -1,
  });

  const choose = (index: number) => {
    if (round.feedback || guiding) return;
    const correct = index === question.answer;
    if (soundEnabled && koda.sound.isEnabled()) koda.sound.play(correct ? "success" : "error");
    if (koda.config.isEnabled("haptic_feedback", true)) {
      if (correct) koda.haptics.success(); else koda.haptics.pulse("error");
    }
    round.submit({
      correct,
      given: describe(question.choices[index]),
      expected: question.expected,
      errorKind: correct ? undefined : "miscounted_items",
      title: correct ? tb("predict.rightTitle") : tb("predict.wrongTitle"),
      message: correct ? tb("predict.rightMessage") : tb("predict.wrongMessage"),
    });
  };

  return (
    <SkillRound
      koda={koda} lesson={lesson} fallbackTitle={tb("predict.title")}
      round={round} totalQuestions={total}
      prompt={promptFor(question)} onExit={() => koda.ui.exit()}
      hints={hints}
      guide={practising ? undefined : guide}
      guideMethod={bottleGuideMethod(params)}
      together={practising ? undefined : { label: tb("together.label"), start: together.start }}
      onReadAloud={practising || !speechEnabled ? undefined : () => {
        round.useSupport("audio_replay");
        void koda.speech.say(promptFor(question), { rate: speechRate });
      }}
      iconName="FlaskConical" iconTone="cyan">
      <section aria-label={tb("predict.section")} className="mx-auto flex w-full max-w-[640px] flex-col gap-5">
        {together.active && !round.feedback && (
          <TogetherCue text={tb(together.done ? "predict.together.done"
            : looked % 2 ? "predict.together.to" : looked ? "predict.together.next" : "predict.together.from")} />
        )}
        <div className="overflow-hidden rounded-3xl px-3 pb-5 pt-2 shadow-inner" style={labWall}>
          <MiniRack rack={now} hues={question.hues}
            shelf={{ glowing: together.glowing, marks, onTap: guiding ? together.tap : undefined }} />
        </div>

        <div className="grid grid-cols-2 gap-3">
          {question.choices.map((choice, i) => (
            <button key={i} type="button" data-choice={i} disabled={!!round.feedback || guiding}
              onClick={() => choose(i)}
              aria-label={tb("predict.choice", { n: String(i + 1), rack: describeSpoken(choice) })}
              className="min-h-11 rounded-2xl border-2 border-slate-300 bg-white px-2 py-3 transition-colors hover:border-indigo-500 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 disabled:opacity-60 dark:border-slate-600 dark:bg-slate-800">
              <MiniRack rack={choice} hues={question.hues} />
            </button>
          ))}
        </div>
      </section>
    </SkillRound>
  );
};
