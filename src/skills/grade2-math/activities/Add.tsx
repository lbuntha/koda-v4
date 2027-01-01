import React, { useCallback } from "react";
import { Undo2 } from "lucide-react";
import type { ActivityProps } from "../../types";
import { isPractice, type Pace } from "../../kit";
import { CheckButton, GuidedView, Keypad, Press, QUIET, useGuided } from "../../kit/early";
import { useT } from "../../../lib/i18n";
import { CheckBoard } from "../boards/CheckBoard";
import { ColumnBoard } from "../boards/ColumnBoard";
import { LineBoard } from "../boards/LineBoard";
import { MatBoard } from "../boards/MatBoard";
import { SumBoard } from "../boards/SumBoard";
import { NumberBox } from "../boards/parts";
import type { BoardProps } from "../boards/types";
import { addQuestion, demoBoard, demoQuestion, demoTap, judge, ready, rubOut, setupOf, startOf, typeDigit, usesMat, type AddQuestion, type Params, type Work } from "../internal/add";
import { kt } from "../../kit/board/words";
import { askFor, howTo, praiseFor, tipFor } from "../internal/lines";

function boardOf({ mode, hop }: AddQuestion): React.FC<BoardProps> {
  if (usesMat(mode)) return MatBoard;
  if (mode === "record") return ColumnBoard;
  if (mode === "check") return CheckBoard;
  return hop ? LineBoard : SumBoard;
}
const givenIn = ({ boxes, agrees }: Work) => [boxes.total ?? boxes.left ?? `${boxes["sum-tens"] ?? ""}${boxes["sum-ones"] ?? ""}`, agrees === null ? "" : agrees ? "right" : "not right"].filter(Boolean).join(", ");

/** The board, and every board before it on this question. */
interface Steps { now: Work; past: Work[] }
const only = (now: Work): Steps => ({ now, past: [] });

/** Two-digit addition, made by hand, then written, then done in the head. */
export const Add: React.FC<ActivityProps<Params>> = ({ params, level, koda, onComplete, lesson }) => {
  useT();
  const setup = setupOf(params);
  const { mode = "exchange", questionsPerRound: total = 5 } = setup;
  const practising = isPractice(setup) || Boolean(lesson?.practice);
  const guided = useGuided<AddQuestion, Steps>({
    koda, level, onComplete, total, practising,
    words: { watch: kt("watch"), yourTurn: kt("yourTurn") },
    // In these two the fourth question repeats what the first three have shown.
    finishEarly: !practising && !setup.seed && usesMat(mode),
    build: useCallback((index: number, pace?: Pace) => addQuestion(params, index, pace), [params]),
    demonstration: () => demoQuestion(mode),
    start: (q) => only(startOf(q)),
    example: (q, finished) => only(demoBoard(q, finished)),
    say: askFor,
    how: howTo,
  });
  const { question, live, early, solved } = guided;
  const { now: work, past } = guided.work;

  const move: BoardProps["move"] = (change, tip) => guided.move((steps) => {
    const next = change(steps.now);
    // Moving to another box, or picking a pile up, is not something to undo.
    return next && { now: next, past: next.pieces === steps.now.pieces && next.boxes === steps.now.boxes && next.jumps === steps.now.jumps && next.agrees === steps.now.agrees ? steps.past : [...steps.past, steps.now] };
  }, tip && !practising ? tipFor(tip) : undefined);
  const check = () => {
    if (!live) return;
    early.touch();
    const verdict = judge(question, work);
    if (verdict.is === "right") guided.right(givenIn(work), praiseFor(question));
    else if (verdict.is === "almost") guided.remind(tipFor(verdict.tip));
    else guided.wrong("check", givenIn(work), tipFor(verdict.tip));
  };

  const Board = boardOf(question);
  return (
    <GuidedView guided={guided} lesson={lesson} title="Math Builders" helpLabel={kt("help")} compact prompt={askFor(question)} tap={demoTap(question)}>
      <Board question={question} work={work} live={live} shaking={early.shaking} solved={solved} move={move} />
      <div className="mx-auto mt-1 flex w-full max-w-md flex-col gap-2">
        <Keypad live={live} rubOut={kt("rubOut")} onDigit={(digit) => move((w) => typeDigit(w, digit))} onRubOut={() => move(rubOut)}>
          <Press name="undo" label={kt("undo")} disabled={!live || !past.length} onClick={() => guided.move(({ past: before }) => ({ now: before[before.length - 1], past: before.slice(0, -1) }))}
            className={`grid place-items-center ${QUIET}`}><Undo2 size={24} aria-hidden="true" /></Press>
        </Keypad>
        <div className="flex items-center gap-3">
          {usesMat(question.mode) && (
            <span className="flex items-center gap-2 text-lg font-bold text-ink">{kt("inAll")}<NumberBox box="total" work={work} live={live} solved={solved} move={move} /></span>
          )}
          <CheckButton label={kt("check")} onClick={check} disabled={!live || !ready(question, work)} shaking={early.shaking} />
        </div>
      </div>
    </GuidedView>
  );
};
