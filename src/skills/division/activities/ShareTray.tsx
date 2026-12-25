import React, { useMemo, useState } from "react";
import { Undo2 } from "lucide-react";
import type { ActivityProps } from "../../types";
import { answerChoices, composeHints, modeAt, openWith } from "../../kit";
import {
  blockedBecause,
  buildTrayQuestion,
  trayShapeFor,
  type ShareMode,
  type ShareQuestion,
  type ShareSetup,
  type Tone,
  TONE_CLASS,
} from "../internal/data/divisionTray";
import { td } from "../internal/i18n";
import { Answers, Story } from "../internal/ui/Answers";
import { Dots } from "../internal/ui/printed";
import { useDivisionRound } from "../internal/useDivisionRound";

/**
 * The dealing tray — division's first engine, and the one that decides whether
 * a child ever really has two meanings for `÷`.
 *
 * One finger action: move a counter from the pile onto a plate, or back off it.
 * Everything the five techniques on this engine differ by is which part of the
 * tray is fixed:
 *
 *   share_out / halve   the plates are fixed; the child finds what fits on one
 *   group_by_size       a plate's size is fixed; the child finds how many plates
 *   which_meaning       no dealing — name the unknown in a written situation
 *   to_equation         no dealing — read a finished deal as a sentence
 *
 * An answer pressed before the deal is finished and equal is not marked: the tray
 * makes a small sound and waits. An unfinished share is not a wrong answer.
 */

interface ShareParams {
  question?: ShareSetup;
  mode?: ShareMode;
  questionsPerRound?: number;
}

/**
 * Exported for the worksheet adapter and for tests that want no React.
 *
 * Returns a `ShareQuestion`, which satisfies the round's `RoundQuestion` without
 * declaring that it does: the round needs an id, a task kind and an expected
 * answer, and this has all three as required fields rather than optional ones.
 */
export function buildQuestion(
  params: ShareParams,
  index: number,
  seen?: Set<string>,
): ShareQuestion {
  const setup: ShareSetup = { ...params, ...params.question };
  const mode = modeAt<ShareMode>(setup, index + 1, "share_out");
  return buildTrayQuestion(setup, mode, index, seen);
}

export const promptFor = (question: ShareQuestion): string => question.prompt;

/**
 * Three rungs, and none of them says the answer.
 *
 * The middle rung is the technique rather than a hint about this question: a
 * child stuck on `share_out` is almost never stuck on the arithmetic, they are
 * dealing in handfuls and losing count. Telling them to deal one at a time is
 * the actual help.
 */
/**
 * The ladder, opening with the lesson's own words.
 *
 * All fifty-six division lessons author a `kidTip` and, until this, not one
 * was read: these ladders took the question and nothing else. `openWith`
 * puts it back as rung one without costing the worked step — see the kit.
 */
export function trayHints(question: ShareQuestion, kidTip?: string): string[] {
  return openWith(kidTip, trayHintsRungs(question));
}

function trayHintsRungs(question: ShareQuestion): string[] {
  switch (question.mode) {
    case "share_out":
      return composeHints(
        td("tray.hint.share1", { d: question.divisor }),
        td("tray.hint.share2"),
        td("tray.hint.share3"),
      );
    /*
     * Halving had `share_out`'s ladder word for word, which told a child to
     * count plates and said nothing about halving — the one idea the level is
     * for. The third rung is the check, and it is the reason halving is worth
     * teaching apart: it is the only division a child can verify with a fact
     * they already have.
     */
    case "halve":
      return composeHints(
        td("tray.hint.halve1"),
        td("tray.hint.halve2"),
        td("tray.hint.halve3", { n: question.dividend }),
      );
    case "group_by_size":
      return composeHints(
        td("tray.hint.group1", { d: question.divisor }),
        td("tray.hint.group2"),
        td("tray.hint.group3"),
      );
    case "which_meaning":
      // Both readings together: naming only the right one would be the answer.
      return composeHints(td("tray.hint.meaning1"), td("tray.hint.meaningWhich"));
    case "to_equation":
      return composeHints(
        td("tray.hint.equation1"),
        td("tray.hint.equation2", { n: question.dividend }),
      );
    case "identity":
      return composeHints(
        question.divisor === 1
          ? td("tray.hint.onePlate1")
          : td("tray.hint.same1"),
        question.divisor === 1
          ? td("tray.hint.onePlate2")
          : td("tray.hint.same2"),
      );
    case "zero_rules":
      return question.impossible
        ? composeHints(
            td("tray.hint.zero1"),
            td("tray.hint.zero2"),
          )
        : composeHints(
            td("tray.hint.nothing1"),
            td("tray.hint.nothing2"),
          );
    case "see_leftover":
      return composeHints(
        td("tray.hint.leftover1"),
        td("tray.notEnough"),
        td("tray.hint.leftover3"),
      );
    default:
      return composeHints(td("tray.hint.look"));
  }
}

/** One counter. Identical to every other counter in the question by design:
 *  varying the artwork varies the difficulty of counting it. */
const Counter: React.FC<{ tone: Tone; small?: boolean }> = ({ tone, small }) => (
  <span
    aria-hidden
    className={`inline-block rounded-full shadow-sm ${small ? "h-4 w-4" : "h-6 w-6"} ${TONE_CLASS[tone]}`}
  />
);

export const ShareTray: React.FC<ActivityProps<ShareParams>> = (props) => {
  const badges = props.koda.config.isEnabled("counting_badges", true);
  /** How many counters sit on each plate, and in the leftover box. */
  const [plates, setPlates] = useState<number[]>([]);
  const [leftover, setLeftover] = useState(0);

  const play = useDivisionRound<ShareSetup, ShareQuestion>(props, {
    build: buildQuestion,
    hints: trayHints,
    title: td("tray.title"),
    icon: { iconName: "Divide", iconTone: "indigo" },
    spoken: (question) => (question.story ? `${question.story.text} ${question.prompt}` : question.prompt),
    reset: (question) => {
      const { plates: fixed } = trayShapeFor(question);
      setPlates(fixed === undefined ? [] : Array<number>(fixed).fill(0));
      setLeftover(0);
    },
    // One to each, then round again: the next plate is the one with the fewest.
    light: () => (plates.length === 0 ? -1 : plates.indexOf(Math.min(...plates))),
  });
  const { question, busy, guide } = play;
  const shape = trayShapeFor(question);
  const dealing = shape.plates !== undefined || shape.capacity !== undefined;
  const pile = question.dividend - plates.reduce((sum, n) => sum + n, 0) - leftover;
  // Thirty counters at full size push the answers off the bottom of a phone.
  const small = question.dividend > 18;
  const counters = (count: number) =>
    Array.from({ length: count }, (_, i) => <Counter key={i} tone={question.tone} small={small} />);

  const put = (i: number, by: 1 | -1): void => {
    const full = shape.capacity !== undefined && plates[i] >= shape.capacity;
    if (by > 0 && (pile <= 0 || full)) return play.refuse();
    play.move();
    setPlates((current) => current.map((n, j) => (j === i ? n + by : n)));
  };
  const putAside = (by: 1 | -1): void => {
    play.move();
    setLeftover((n) => n + by);
  };

  const answerWith = (value: number): void => {
    if (dealing && blockedBecause(question, plates, leftover)) {
      play.refuse();
      guide.stumbled();
      return;
    }
    // Nought is the commonest wrong answer to a share between no plates.
    play.judge(!question.impossible && value === question.answer, String(value),
      td(question.unknown === "size" ? "tray.eachHas" : "tray.youMade", { q: question.quotient }));
  };

  const choices = useMemo(
    () => answerChoices(question.answer, question.id, { min: question.mode === "zero_rules" ? 0 : 1 }),
    [question],
  );
  const takeBack = "inline-flex min-h-12 min-w-12 items-center justify-center rounded-xl text-muted disabled:opacity-30";

  return play.frame(<>
    {question.story && <Story>{question.story.text}</Story>}

    {dealing && <>
      <div data-testid="pile" aria-label={td("tray.pileLabel", { pile })}
        className="flex min-h-12 flex-wrap items-center justify-center gap-1 rounded-2xl bg-surface p-2">
        {counters(pile)}
        {pile === 0 && <span className="text-base text-muted">{td("tray.pileEmpty")}</span>}
      </div>

      <div className="flex flex-wrap items-start justify-center gap-2">
        {plates.map((count, i) => (
          <div key={i} className="flex flex-col items-center gap-1">
            <button type="button" onClick={() => put(i, 1)} disabled={busy}
              aria-label={`${td("tray.groupLabel", { group: i + 1, count })}${guide.target === i ? td("tray.dealNext") : ""}`}
              className={`flex min-h-16 min-w-16 max-w-24 flex-wrap content-start items-start justify-center gap-1 rounded-2xl border-2 border-dashed border-line bg-surface p-2 focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500${guide.target === i ? " ring-4 ring-indigo-500" : ""}`}>
              {counters(count)}
            </button>
            {/* The running count helps while dealing. Once the pile is gone it is the answer. */}
            {badges && pile > 0 && <span className="text-sm font-semibold text-muted">{count}</span>}
            <button type="button" onClick={() => put(i, -1)} disabled={count === 0 || busy}
              aria-label={td("tray.takeBack", { group: i + 1 })} className={takeBack}>
              <Undo2 className="h-5 w-5" aria-hidden="true" />
            </button>
          </div>
        ))}
        {shape.capacity !== undefined && (
          <button type="button" onClick={() => { play.move(); setPlates((current) => [...current, 0]); }}
            disabled={pile <= 0 || busy} aria-label={td("tray.newGroup")}
            className="min-h-16 min-w-16 rounded-2xl border-2 border-dashed border-indigo-400 text-3xl text-indigo-500 disabled:opacity-30">
            +
          </button>
        )}
      </div>

      {shape.leftoverBin && (
        <div className="flex flex-col items-center gap-1">
          <button type="button" onClick={() => putAside(1)} disabled={pile <= 0 || busy}
            aria-label={td("tray.leftoverLabel", { count: leftover })}
            className="flex min-h-14 w-full max-w-xs flex-wrap items-center justify-center gap-1 rounded-2xl border-2 border-dashed border-rose-400/70 bg-surface p-2 focus:outline-none focus-visible:ring-2 focus-visible:ring-rose-500">
            {counters(leftover)}
            {leftover === 0 && <span className="text-base text-muted">{td("tray.leftOver")}</span>}
          </button>
          <button type="button" onClick={() => putAside(-1)} disabled={leftover === 0 || busy}
            aria-label={td("tray.takeLeftover")} className={takeBack}>
            <Undo2 className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>
      )}
    </>}

    {question.impossible && <p className="text-center text-base text-muted">{td("tray.noPlates")}</p>}
    {(dealing || question.impossible) && <Answers values={choices} onPick={answerWith} disabled={busy} />}
    {/* On every zero question, so seeing the button is never the answer. */}
    {question.mode === "zero_rules" && (
      <Answers values={["cannot"]} label={() => td("tray.cannot")} disabled={busy}
        onPick={(given) => play.judge(question.impossible === true, given, td("tray.cannotRight"))} />
    )}
    {question.mode === "which_meaning" && (
      <Answers values={["size", "count"] as const} disabled={busy}
        label={(value) => td(value === "size" ? "tray.inEachOne" : "tray.howManyGroups")}
        onPick={(value) => play.judge(value === question.unknown, value, td("tray.meaningRight"))} />
    )}
    {question.equations && (
      <Answers values={question.equations} disabled={busy}
        onPick={(value) => play.judge(value === question.expected, value, td("tray.equationRight"))} />
    )}
  </>, plates.some((n) => n > 0) || leftover > 0);
};

/* -------------------------------------------------------------------------- */
/* On paper                                                                    */
/* -------------------------------------------------------------------------- */

/**
 * The tray, drawn empty.
 *
 * A dealing question printed as its caption alone — "Share them all out" beside
 * a blank line — is not a worksheet, which is why this engine reported itself
 * unprintable for a whole release. What it needs is the *apparatus*: the
 * counters to be shared, and the plates to share them onto, with nothing in them.
 * The child does on paper exactly what they do on screen, and the sheet is the
 * same lesson rather than a summary of it.
 */
export function printedFor(question: ShareQuestion): { text: string; answer: string } | null {
  if (question.impossible) {
    return { text: td("tray.printed.impossible", { n: question.dividend }), answer: td("tray.printed.impossibleAnswer") };
  }
  switch (question.mode) {
    case "which_meaning":
      return {
        text: `${question.story?.text ?? ""} ${td("tray.printed.meaning")}`,
        answer: td(question.unknown === "size" ? "tray.printed.inEach" : "tray.printed.groups"),
      };
    case "to_equation":
      return {
        text: `${question.story?.text ?? ""} ${td("tray.printed.equation")}`,
        answer: question.expected,
      };
    case "group_by_size":
      return {
        text: td("tray.printed.ring", { d: question.divisor }),
        answer: String(question.quotient),
      };
    case "see_leftover":
      return {
        text: td("tray.printed.leftover", { d: question.divisor }),
        answer: td("tray.printed.leftoverAnswer", { q: question.quotient, r: question.remainder }),
      };
    default:
      return {
        text: td("tray.printed.share", { d: question.divisor }),
        answer: String(question.quotient),
      };
  }
}

/** Counters in rows of ten, so a child can count them without losing their place. */
const countersFigure = (total: number, y: number): React.ReactNode[] => {
  const dots: React.ReactNode[] = [];
  for (let i = 0; i < total; i += 1) {
    dots.push(
      <circle
        key={i}
        cx={10 + (i % 10) * 20}
        cy={y + Math.floor(i / 10) * 20}
        r={6}
        fill="none"
        stroke="currentColor"
        strokeWidth="1.4"
      />,
    );
  }
  return dots;
};

export const figureFor = (question: ShareQuestion): React.ReactNode | null => {
  // No groups drawn: which number counts them is the question.
  if (question.mode === "which_meaning" || question.mode === "to_equation" || question.impossible) {
    return <Dots count={question.dividend} label={td("figure.dots", { n: question.dividend })} />;
  }

  const rows = Math.ceil(question.dividend / 10);
  const pileHeight = Math.max(1, rows) * 20;
  const plates = question.mode === "group_by_size" ? 0 : question.divisor;
  const plateY = pileHeight + 16;
  const plateW = Math.min(70, Math.floor(200 / Math.max(1, plates)) - 6);
  const height = plateY + (plates > 0 ? 54 : 0) + (question.mode === "see_leftover" ? 44 : 0);

  return (
    <svg
      viewBox={`0 0 220 ${height}`}
      width={220}
      height={height}
      role="img"
      aria-label={td(plates ? "tray.figurePlates" : "tray.figureCounters", { n: question.dividend, plates })}
      className="text-slate-900"
    >
      {countersFigure(question.dividend, 10)}
      {Array.from({ length: plates }, (_, i) => (
        <rect
          key={i}
          x={4 + i * (plateW + 6)}
          y={plateY}
          width={plateW}
          height={46}
          rx={8}
          fill="none"
          stroke="currentColor"
          strokeWidth="1.4"
        />
      ))}
      {question.mode === "see_leftover" ? (
        <>
          <rect
            x={4}
            y={plateY + 54}
            width={140}
            height={34}
            rx={8}
            fill="none"
            stroke="currentColor"
            strokeWidth="1.2"
            strokeDasharray="5 4"
          />
          <text x={12} y={plateY + 75} fontSize="11" fill="currentColor">
            {td("column.leftOver")}
          </text>
        </>
      ) : null}
    </svg>
  );
};

export function methodFor(question: ShareQuestion): string[] {
  switch (question.mode) {
    case "group_by_size":
      return [
        td("tray.method.group1"),
        td("tray.method.group2"),
        td("tray.method.group3"),
      ];
    case "see_leftover":
      return [
        td("tray.method.leftover1"),
        td("tray.notEnough"),
        td("tray.method.leftover3"),
      ];
    default:
      return [
        td("tray.method.share1"),
        td("tray.method.share2"),
        td("tray.method.share3"),
      ];
  }
}
