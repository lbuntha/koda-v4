import React, { useCallback } from "react";
import type { ActivityProps } from "../../types";
import { isPractice, type Pace } from "../../kit";
import { useT } from "../../../lib/i18n";
import { ChoiceBoard } from "../boards/ChoiceBoard";
import { choiceName } from "../boards/models";
import { PackBoard } from "../boards/PackBoard";
import { SplitBoard } from "../boards/SplitBoard";
import type { BoardProps } from "../boards/types";
import { tx } from "../internal/i18n";
import { askFor, howTo, tipFor } from "../internal/lines";
import {
  demoBoard, demoQuestion, inWords, judge, nextTap, setupOf, startOf, tensQuestion,
  type Mode, type Params, type TensQuestion, type Work,
} from "../internal/tens";
import { GuidedView, useGuided } from "./useGuided";

const boardOf = (mode: Mode): React.FC<BoardProps> =>
  mode === "split" ? SplitBoard : mode === "digit" || mode === "read" ? ChoiceBoard : PackBoard;

/** The board, and every board before it on this question. */
interface Steps { now: Work; past: Work[] }
const only = (now: Work): Steps => ({ now, past: [] });

/** Tens and ones, made by hand and read back. */
export const Tens: React.FC<ActivityProps<Params>> = ({ params, level, koda, onComplete, lesson }) => {
  useT();
  const setup = setupOf(params);
  const guided = useGuided<TensQuestion, Steps>({
    koda, level, onComplete, total: setup.questionsPerRound ?? 3, practising: isPractice(setup) || Boolean(lesson?.practice),
    build: useCallback((index: number, pace?: Pace) => tensQuestion(params, index, pace), [params]),
    demonstration: () => demoQuestion(setup.mode ?? "pack"),
    start: (q) => only(startOf(q)),
    example: (q, finished) => only(demoBoard(q, finished)),
    say: askFor,
    how: (q) => howTo(q.mode),
  });
  const { question, live, early, solved, explaining } = guided;
  const { mode } = question;
  const work = guided.work.now;

  const done = (given: string) => guided.right(given, tx(`praise.${mode}`));
  const move: BoardProps["move"] = (change, tip) => guided.move(({ now, past }) => {
    const next = change(now);
    return next && { now: next, past: [...past, now] };
  }, tip && tipFor(tip));
  const check = () => {
    if (!live) return;
    early.touch();
    const verdict = judge(question, work);
    const given = mode === "split" ? work.parts.join(" + ") : inWords(work.tens.length, work.loose.length);
    if (verdict.is === "right") done(given);
    else if (verdict.is === "half") guided.turn(only({ ...work, first: [work.tens.length, work.loose.length] }), tx("ask.again"));
    else if (verdict.is === "almost") guided.remind(tipFor(verdict.tip));
    else guided.wrong("check", given, tipFor(verdict.tip));
  };
  const choose = (index: number) => {
    const choice = question.choices?.[index];
    if (!live || !choice) return;
    early.touch();
    if (choice.right) done(choiceName(choice));
    else guided.wrong(`choice-${index}`, choiceName(choice), tipFor(mode === "digit" ? "digit" : "read"));
  };

  const Board = boardOf(mode);
  return (
    <GuidedView guided={guided} lesson={lesson} compact prompt={work.first && !early.demo ? tx("ask.again") : askFor(question)}
      tap={nextTap(question, early.demo ? demoBoard(question, false) : work)}>
      <Board question={question} work={work} live={live} explaining={explaining} shaking={early.shaking} solved={solved} move={move} check={check} choose={choose}
        undo={guided.work.past.length ? () => guided.move(({ past }) => ({ now: past[past.length - 1], past: past.slice(0, -1) })) : undefined} />
    </GuidedView>
  );
};
