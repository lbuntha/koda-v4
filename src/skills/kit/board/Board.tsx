import React, { useCallback } from "react";
import { Undo2 } from "lucide-react";
import type { ActivityProps } from "../../types";
import { isPractice, type Pace } from "..";
import { CheckButton, GuidedView, Keypad, Press, QUIET, useGuided } from "../early";
import { activeLearnerId } from "../../../lib/learning/learningLog";
import { translate, useT } from "../../../lib/i18n";
import { ArtView } from "./art";
import { exampleOf, givenAs, hasTotal, judge, MOVES, ready, roomIn, slipOf, startOf, walkOf, type Made } from "./answers";
import type { Asker } from "./ask";
import { nameOf, setupOf, type Params, type Question, type Reply } from "./question";
import { toKhmer } from "./numerals";
import { ReplyBoard } from "./replies";
import { Box } from "./replies/parts";
import { kt as boardText, sayWith, WordsProvider } from "./words";

/** The work, and every step before it on this question. */
interface Steps { now: Made; past: Made[] }
const only = (now: Made): Steps => ({ now, past: [] });
const begin = (q: Question): Made => (q.slip && slipOf(q)) || startOf(q.reply);
/** These draw the box for their number themselves. */
const ownBox = (reply: Reply) => reply.type === "hop" || reply.type === "guess" || reply.type === "deal";

export interface BoardSkill {
  /** The skill's own words. */
  t(key: string, vars?: Record<string, string | number>): string;
  title: string;
  /** The lesson when none is named. */
  first: string;
  /** The lesson whose hint and praise a question uses: a challenge borrows one. */
  lessonOf(mode: string): string;
  ask: Asker;
  /** Koda offers to work through it after two misses. */
  together?: boolean;
  /** Keep instructions in the language being taught. */
  language?: string;
}

/** One skill's work board: a picture above, and a way to answer it by hand. */
export function createBoard({ t, title, first, lessonOf, ask, together, language }: BoardSkill): React.FC<ActivityProps<Params>> {
  const kt = language ? (key: string) => translate(`board.${key}`, undefined, language) : boardText;
  const said = sayWith(t), { demoOf, questionFor } = ask;
  const walk = (q: Question) => walkOf(q.reply);
  return function Board({ params, level, koda, onComplete, lesson }) {
  useT();
  const setup = setupOf(params), practising = isPractice(setup) || Boolean(lesson?.practice);
  const guided = useGuided<Question, Steps>({
    koda, level, onComplete, total: setup.questionsPerRound ?? 5, practising,
    language,
    words: { watch: kt("watch"), yourTurn: kt("yourTurn") },
    finishEarly: Boolean(setup.repeats) && !practising && !setup.seed,
    build: useCallback((index: number, pace?: Pace) => questionFor(params, index, pace), [params]),
    demonstration: () => demoOf(setup.mode ?? first),
    start: (q) => only(begin(q)),
    example: (q, finished) => only(exampleOf(q.reply)[finished ? "after" : "before"]),
    ...(together ? { walk } : {}),
    say: (q) => said(q.ask),
    how: (q) => t(`how.${lessonOf(q.mode)}`),
  });
  const { question, live, early, solved } = guided, { reply, art, mode } = question, { now: made, past } = guided.work;
  const hint = () => t(`how.${lessonOf(mode)}`), done = (given: string) => guided.right(given, t(question.slip ? "praise.slip" : `praise.${lessonOf(mode)}`));

  const move = (change: (now: Made) => Made | null) => guided.move((steps) => {
    const next = change(steps.now);
    // Going to another box, or picking a card up, is not something to undo.
    return next && { now: next, past: next.boxes === steps.now.boxes && next.list === steps.now.list && (reply.type === "reading" || next.held === steps.now.held) ? steps.past : [...steps.past, steps.now] };
  });
  const check = () => {
    if (!live) return;
    early.touch();
    const verdict = judge(reply, made), given = givenAs(reply, made);
    if (verdict.is === "right") done(given);
    else if (verdict.is === "half") guided.turn(only({ ...made, list: [], found: [...(made.found ?? []), made.list] }), kt("again"));
    else if (verdict.is === "almost") guided.remind(kt(`nudge.${verdict.tip}`));
    else guided.wrong("check", given, "tip" in verdict && verdict.tip ? kt(`nudge.${verdict.tip}`) : hint());
  };
  const choose = (index: number) => {
    if (!live || reply.type !== "choose") return;
    early.touch();
    const given = nameOf(reply.options[index]);
    if (index === reply.right) done(given);
    else guided.wrong(`choice-${index}`, given, hint());
  };

  const typing = reply.type !== "reading" && made.boxes.length > 0 && !(reply.type === "guess" && made.held < 0), khmer = reply.type === "write" && Boolean(reply.khmer);
  const [room, onward] = roomIn(reply, made.at);
  const undo = (
    <Press name="undo" label={kt("undo")} disabled={!live || !past.length} onClick={() => guided.move(({ past: before, now }) => {
      const previous = before[before.length - 1];
      // A writing review belongs to the current draft, independent of answer history.
      return { now: reply.type === "reading" ? { ...previous, held: now.held } : previous, past: before.slice(0, -1) };
    })}
      className={`grid min-w-14 place-items-center ${QUIET}`}><Undo2 size={24} aria-hidden="true" /></Press>
  );
  return (
    <WordsProvider value={said}>
    <GuidedView guided={guided} lesson={lesson} title={title} language={language} helpLabel={kt("help")} compact prompt={made.found && !early.demo ? kt("again") : said(question.ask)} tap={exampleOf(reply).tap}>
      <div className="mx-auto flex w-full max-w-md flex-col items-center gap-3">
        {art && <div data-early="board" className="flex w-full items-center justify-center rounded-3xl border-2 border-sky-200 bg-sky-50 p-3 dark:border-sky-800 dark:bg-sky-950/40"><ArtView art={art} /></div>}
        <ReplyBoard key={reply.type === "reading" ? question.id : undefined} draftOwner={reply.type === "reading" && koda.ui.goHome && !setup.seed && !early.demo ? activeLearnerId() : undefined} demo={!!early.demo} reply={reply} made={made} live={live} shaking={early.shaking} solved={solved} move={move} choose={choose} />
        {reply.type !== "choose" && (
          <div className="flex w-full flex-col gap-2">
            {typing && <Keypad live={live} rubOut={kt("rubOut")} {...(khmer ? { face: toKhmer } : {})} onDigit={(d) => move(MOVES.digit(d, room, onward))} onRubOut={() => move(MOVES.rubOut)}>{undo}</Keypad>}
            <div className="flex items-center gap-2">
              {hasTotal(reply) && !ownBox(reply) && <span className="flex items-center gap-2 text-lg font-bold text-ink">{kt(reply.type === "fill" ? "cups" : reply.type === "share" ? "groups" : reply.type === "blocks" || reply.type === "frames" ? "answer" : "inAll")}<Box at={0} comma={room > 4} made={made} live={live} solved={solved} move={move} /></span>}
              {!typing && undo}
              <CheckButton label={kt("check")} onClick={check} disabled={!live || !ready(reply, made, question.slip ? begin(question) : undefined)} shaking={early.shaking} />
            </div>
          </div>
        )}
      </div>
    </GuidedView>
    </WordsProvider>
  );
}
}
