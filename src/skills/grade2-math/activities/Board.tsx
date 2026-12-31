import React, { useCallback } from "react";
import { Undo2 } from "lucide-react";
import type { ActivityProps } from "../../types";
import { isPractice, type Pace } from "../../kit";
import { CheckButton, GuidedView, Keypad, Press, QUIET, useGuided } from "../../kit/early";
import { useT } from "../../../lib/i18n";
import { ArtView, said } from "../boards/art";
import { cellsOf, exampleOf, givenAs, hasTotal, judge, MOVES, ready, slipOf, startOf, type Made } from "../internal/answers";
import { demoOf, questionFor } from "../internal/ask";
import { tx } from "../internal/i18n";
import { nameOf, setupOf, type Params, type Question, type Reply } from "../internal/question";
import { toKhmer } from "../internal/numerals";
import { lessonOf } from "../internal/units";
import { ReplyBoard } from "../replies";
import { Box } from "../replies/parts";

/** The work, and every step before it on this question. */
interface Steps { now: Made; past: Made[] }
const only = (now: Made): Steps => ({ now, past: [] });
const begin = (q: Question): Made => (q.slip && slipOf(q)) || startOf(q.reply);
/** These draw the box for their number themselves. */
const ownBox = (reply: Reply) => reply.type === "hop" || reply.type === "guess";
const roomIn = (reply: Reply, at: number): [room: number, onward: boolean] => {
  if (reply.type !== "column") return [4, false];
  const top = cellsOf(reply)[at]?.top && reply.op === "−";
  return top ? [2, false] : [1, true];
};

/** Every Grade 2 question outside two-digit addition: a picture above, and a way to answer it by hand. */
export const Board: React.FC<ActivityProps<Params>> = ({ params, level, koda, onComplete, lesson }) => {
  useT();
  const setup = setupOf(params), practising = isPractice(setup) || Boolean(lesson?.practice);
  const guided = useGuided<Question, Steps>({
    koda, level, onComplete, total: setup.questionsPerRound ?? 5, practising,
    words: { watch: tx("watch"), yourTurn: tx("yourTurn") },
    finishEarly: Boolean(setup.repeats) && !practising && !setup.seed,
    build: useCallback((index: number, pace?: Pace) => questionFor(params, index, pace), [params]),
    demonstration: () => demoOf(setup.mode ?? "m01-02"),
    start: (q) => only(begin(q)),
    example: (q, finished) => only(exampleOf(q.reply)[finished ? "after" : "before"]),
    say: (q) => said(q.ask),
    how: (q) => tx(`how.${lessonOf(q.mode)}`),
  });
  const { question, live, early, solved } = guided, { reply, art, mode } = question, { now: made, past } = guided.work;
  const hint = () => tx(`how.${lessonOf(mode)}`), done = (given: string) => guided.right(given, tx(question.slip ? "praise.slip" : `praise.${lessonOf(mode)}`));

  const move = (change: (now: Made) => Made | null) => guided.move((steps) => {
    const next = change(steps.now);
    // Going to another box, or picking a card up, is not something to undo.
    return next && { now: next, past: next.boxes === steps.now.boxes && next.list === steps.now.list && next.held === steps.now.held ? steps.past : [...steps.past, steps.now] };
  });
  const check = () => {
    if (!live) return;
    early.touch();
    const verdict = judge(reply, made), given = givenAs(reply, made);
    if (verdict.is === "right") done(given);
    else if (verdict.is === "half") guided.turn(only({ ...made, list: [], first: made.list }), tx("ask.again"));
    else if (verdict.is === "almost") guided.remind(tx(`nudge.${verdict.tip}`));
    else guided.wrong("check", given, "tip" in verdict && verdict.tip ? tx(`nudge.${verdict.tip}`) : hint());
  };
  const choose = (index: number) => {
    if (!live || reply.type !== "choose") return;
    early.touch();
    const given = nameOf(reply.options[index]);
    if (index === reply.right) done(given);
    else guided.wrong(`choice-${index}`, given, hint());
  };

  const typing = made.boxes.length > 0 && !(reply.type === "guess" && made.held < 0), khmer = reply.type === "write" && Boolean(reply.khmer);
  const [room, onward] = roomIn(reply, made.at);
  const undo = (
    <Press name="undo" label={tx("undo")} disabled={!live || !past.length} onClick={() => guided.move(({ past: before }) => ({ now: before[before.length - 1], past: before.slice(0, -1) }))}
      className={`grid min-w-14 place-items-center ${QUIET}`}><Undo2 size={24} aria-hidden="true" /></Press>
  );
  return (
    <GuidedView guided={guided} lesson={lesson} title="Math Builders" helpLabel={tx("help")} compact prompt={made.first && !early.demo ? tx("ask.again") : said(question.ask)} tap={exampleOf(reply).tap}>
      <div className="mx-auto flex w-full max-w-md flex-col items-center gap-3">
        {art && <div data-early="board" className="flex w-full items-center justify-center rounded-3xl border-2 border-sky-200 bg-sky-50 p-3 dark:border-sky-800 dark:bg-sky-950/40"><ArtView art={art} /></div>}
        <ReplyBoard reply={reply} made={made} live={live} shaking={early.shaking} solved={solved} move={move} choose={choose} />
        {reply.type !== "choose" && (
          <div className="flex w-full flex-col gap-2">
            {typing && <Keypad live={live} rubOut={tx("rubOut")} {...(khmer ? { face: toKhmer } : {})} onDigit={(d) => move(MOVES.digit(d, room, onward))} onRubOut={() => move(MOVES.rubOut)}>{undo}</Keypad>}
            <div className="flex items-center gap-2">
              {hasTotal(reply) && !ownBox(reply) && <span className="flex items-center gap-2 text-lg font-bold text-ink">{tx(reply.type === "fill" ? "cups" : reply.type === "share" ? "groups" : reply.type === "blocks" || reply.type === "frames" ? "answer" : "inAll")}<Box at={0} made={made} live={live} solved={solved} move={move} /></span>}
              {!typing && undo}
              <CheckButton label={tx("check")} onClick={check} disabled={!live || !ready(reply, made, question.slip ? begin(question) : undefined)} shaking={early.shaking} />
            </div>
          </div>
        )}
      </div>
    </GuidedView>
  );
};
