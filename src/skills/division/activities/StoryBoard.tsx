import React, { useState } from "react";
import type { ActivityProps } from "../../types";
import { composeHints, modeAt, openWith } from "../../kit";
import { buildStoryQuestion, type StoryMode, type StoryQuestion, type StorySetup } from "../internal/data/divisionStory";
import { td } from "../internal/i18n";
import { Answers, Story } from "../internal/ui/Answers";
import { useDivisionRound } from "../internal/useDivisionRound";
import { themeSystem } from "../../../lib/themeSystem";

/**
 * Division in words, modelled before it is answered.
 *
 * The arithmetic here is easier than the written method's. The difficulty is
 * deciding what to divide by what, and a child who takes the two numbers in the
 * order they appear will be right about half the time — which looks like
 * understanding for as long as nobody checks.
 *
 * So on the modes where it is the point, the bar has to be *cut* before the
 * answer buttons do anything: the child sets how many parts the whole is shared
 * into, and setting it wrong is caught there rather than six seconds later at
 * the bottom of the screen.
 */

interface StoryParams {
  question?: StorySetup;
  mode?: StoryMode;
  questionsPerRound?: number;
}

export function buildQuestion(params: StoryParams, index: number, seen?: Set<string>): StoryQuestion {
  const setup: StorySetup = { ...params, ...params.question };
  const mode = modeAt<StoryMode>(setup, index + 1, "size_unknown");
  return buildStoryQuestion(setup, mode, index, seen);
}

export const promptFor = (question: StoryQuestion): string => question.prompt;

/**
 * The ladder, opening with the lesson's own words.
 *
 * All fifty-six division lessons author a `kidTip` and, until this, not one
 * was read: these ladders took the question and nothing else. `openWith`
 * puts it back as rung one without costing the worked step — see the kit.
 */
export function storyHints(question: StoryQuestion, kidTip?: string): string[] {
  return openWith(kidTip, storyHintsRungs(question));
}

function storyHintsRungs(question: StoryQuestion): string[] {
  switch (question.mode) {
    case "size_unknown":
      return composeHints(
        td("story.hint.size1"),
        td("story.hint.size2"),
        td("story.hint.size3"),
      );
    case "count_unknown":
      return composeHints(
        td("story.hint.count1"),
        td("story.hint.count2"),
      );
    case "remainder_context":
      return composeHints(
        td("story.hint.rem1"),
        td("story.hint.rem2"),
      );
    case "unit_rate":
      return composeHints(
        td("story.hint.rate1"),
        td("story.hint.rate2"),
      );
    case "times_comparison":
      return composeHints(
        td("story.hint.times1"),
        td("story.hint.times2"),
        td("story.hint.times3"),
      );
    case "multi_step":
      return composeHints(
        td("story.hint.multi1"),
        td("story.keptBackFirst"),
        td("story.hint.multi3"),
      );
    default:
      return composeHints(
        td("story.hint.mean1"),
        td("story.hint.mean2"),
      );
  }
}

/** Told the size of one part: that part is drawn, and how many fit is the question. */
const tellsSize = (mode: StoryMode) => mode === "count_unknown" || mode === "remainder_context" || mode === "times_comparison";

export const StoryBoard: React.FC<ActivityProps<StoryParams>> = (props) => {
  const [cuts, setCuts] = useState(1);
  const play = useDivisionRound<StorySetup, StoryQuestion>(props, {
    build: buildQuestion,
    hints: storyHints,
    title: td("story.title"),
    icon: { iconName: "BookOpen", iconTone: "purple" },
    spoken: (question) => `${question.story} ${question.prompt}`,
    reset: () => setCuts(1),
  });
  const { question, busy } = play;
  const { whole, values, mode, stated } = question;
  const modelled = !question.setsParts || cuts === question.parts;
  const kept = mode === "multi_step" ? stated[1] : 0;

  const answerWith = (value: number): void => {
    if (!modelled) {
      play.refuse();
      play.guide.stumbled();
      return;
    }
    play.judge(value === question.answer, String(value), td("story.asked"));
  };
  const cut = (by: 1 | -1) => (
    <button type="button" onClick={() => { play.move(); setCuts(cuts + by); }}
      disabled={busy || (by < 0 ? cuts <= 1 : cuts >= 12)} aria-label={td(by < 0 ? "story.fewer" : "story.more")}
      className={themeSystem.button("secondary", "choice")}>{by < 0 ? "−" : "+"}</button>
  );
  const piece = "flex h-14 items-center justify-center text-lg font-bold";

  return play.frame(<>
    <Story>{question.story}</Story>
    {values ? (
      <div className="flex items-end justify-center gap-2" data-testid="bars">
        {values.map((value, i) => (
          <div key={i} className="flex flex-col items-center gap-1">
            <div className="w-9 rounded-t bg-violet-500" style={{ height: `${(value / Math.max(...values)) * 72 + 8}px` }} />
            <span className="text-base font-semibold text-ink">{value}</span>
          </div>
        ))}
      </div>
    ) : (
      <div className="flex flex-col gap-1" data-testid="bar" dir="ltr">
        <p className="text-center text-lg font-bold text-ink">{whole}</p>
        <div className="flex gap-0.5 overflow-hidden rounded-xl">
          {kept > 0 && <div className={`${piece} min-w-9 bg-surface-muted text-ink`} style={{ flexGrow: kept / whole }}>{kept}</div>}
          <div className="flex min-w-0 gap-0.5" style={{ flexGrow: (whole - kept) / whole, flexBasis: 0 }}>
            {Array.from({ length: cuts }, (_, i) => (
              <div key={i} className={`${piece} flex-1 bg-violet-500 text-white`}>{question.setsParts && modelled ? "?" : ""}</div>
            ))}
          </div>
        </div>
        {tellsSize(mode) && (
          <div className={`${piece} min-w-9 rounded-xl bg-indigo-600 text-white`} style={{ width: `${(stated[1] / whole) * 100}%` }}>
            {stated[1]}
          </div>
        )}
      </div>
    )}
    {question.setsParts && <>
      <p className="text-center text-base text-muted">{modelled ? td("story.onePart") : td("story.cutFirst")}</p>
      <div className="flex justify-center gap-3">{cut(-1)}{cut(1)}</div>
    </>}
    <Answers values={question.choices} onPick={answerWith} disabled={busy} />
  </>, cuts > 1);
};

/* -------------------------------------------------------------------------- */
/* On paper                                                                    */
/* -------------------------------------------------------------------------- */

export function printedFor(question: StoryQuestion): { text: string; answer: string } | null {
  return { text: `${question.story} ${question.prompt}`, answer: String(question.answer) };
}

/**
 * The bar, cut but not filled.
 *
 * The modelling is the work in these levels, so the sheet prints the bar with
 * the cuts the story implies and nothing written in them. Where the story does
 * not say how many parts there are — the comparison and the mean — it prints an
 * uncut bar, or the values as columns, and the child decides.
 */
export const figureFor = (question: StoryQuestion): React.ReactNode | null => {
  if (question.values) {
    const max = Math.max(...question.values);
    const w = question.values.length * 26 + 10;
    return (
      <svg
        viewBox={`0 0 ${w} 70`}
        width={w}
        height={70}
        role="img"
        aria-label={td("story.columnsLabel", { count: question.values.length })}
        className="text-slate-900"
      >
        {question.values.map((value, i) => (
          <g key={i}>
            <rect
              x={8 + i * 26}
              y={54 - (value / max) * 44}
              width={18}
              height={(value / max) * 44}
              fill="none"
              stroke="currentColor"
              strokeWidth="1.3"
            />
            <text x={17 + i * 26} y={66} fontSize="9" textAnchor="middle" fill="currentColor">
              {value}
            </text>
          </g>
        ))}
      </svg>
    );
  }

  const parts = question.setsParts && question.mode !== "multi_step" ? question.parts : 1;
  const W = 240;
  return (
    <svg
      viewBox="0 0 250 46"
      width={250}
      height={46}
      role="img"
      aria-label={td("story.barLabel", { count: parts })}
      className="text-slate-900"
    >
      <rect x={5} y={8} width={W} height={26} fill="none" stroke="currentColor" strokeWidth="1.5" />
      {Array.from({ length: Math.max(0, parts - 1) }, (_, i) => (
        <line
          key={i}
          x1={5 + ((i + 1) * W) / parts}
          y1={8}
          x2={5 + ((i + 1) * W) / parts}
          y2={34}
          stroke="currentColor"
          strokeWidth="1.1"
        />
      ))}
      <text x={5} y={44} fontSize="9" fill="currentColor">
        {question.whole}
      </text>
    </svg>
  );
};

export function methodFor(question: StoryQuestion): string[] {
  switch (question.mode) {
    case "times_comparison":
      return [
        td("story.method.times1"),
        td("story.method.times2"),
        td("story.method.times3"),
      ];
    case "multi_step":
      return [
        td("story.method.multi1"),
        td("story.keptBackFirst"),
        td("story.method.multi3"),
      ];
    case "mean":
      return [
        td("story.method.mean1"),
        td("story.method.mean2"),
      ];
    default:
      return [
        td("story.method.bar1"),
        td("story.method.bar2"),
        td("story.method.bar3"),
      ];
  }
}
