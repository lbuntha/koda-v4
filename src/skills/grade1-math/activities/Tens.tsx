import React, { useCallback, useRef, useState } from "react";
import type { ActivityProps } from "../../types";
import { LifeBuoy } from "lucide-react";
import { isPractice, playChrome, type Pace } from "../../kit";
import { EarlyRoundView, useEarlyRound } from "../../kit/early";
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
  type Mode, type Params, type TensQuestion, type Tip, type Work,
} from "../internal/tens";

const boardOf = (mode: Mode): React.FC<BoardProps> =>
  mode === "split" ? SplitBoard : mode === "digit" || mode === "read" ? ChoiceBoard : PackBoard;

interface Table { id: string; work: Work; past: Work[]; tip: Tip | null; solved: boolean; /** Help has explained this question. */ explained: boolean }
const fresh = (q: TensQuestion): Table => ({ id: q.id, work: startOf(q), past: [], tip: null, solved: false, explained: false });

/**
 * Tens and ones, made by hand and read back.
 *
 * Koda shows one worked example. A miss, a long wait or the Help button brings a short
 * explanation, and Help again plays the example again. Nothing points at the answer: the hand is
 * only ever seen in Koda's own example. Practice has none of this.
 */
export const Tens: React.FC<ActivityProps<Params>> = ({ params, level, koda, onComplete, lesson }) => {
  useT();
  const setup = setupOf(params);
  const practising = isPractice(setup) || Boolean(lesson?.practice);
  const total = setup.questionsPerRound ?? 3;
  /** What Koda says for the question open now: its tip or its second half, when there is one. */
  const line = useRef<{ id: string; text: string } | null>(null);
  const [table, setTable] = useState<Table | null>(null);
  /** The newest board, ahead of the screen when two taps land together. */
  const newest = useRef<Table | null>(null);

  const early = useEarlyRound<TensQuestion>({
    koda, level, totalQuestions: total, practising, onComplete, resumable: practising, landingMs: 1100,
    build: useCallback((index: number, pace?: Pace) => tensQuestion(params, index, pace), [params]),
    demonstration: () => demoQuestion(setup.mode ?? "pack"),
    sentence: (q) => (line.current?.id === q.id ? line.current.text : askFor(q)),
    words: { watch: tx("watch"), yourTurn: tx("yourTurn") },
  });
  const { question, demo, round, live, helping } = early;
  const now = table?.id === question.id ? table : fresh(question);
  const work = demo ? demoBoard(question, demo === "done") : now.work;

  const latest = () => (newest.current?.id === question.id ? newest.current : now);
  const put = (change: Partial<Table>) => {
    newest.current = { ...latest(), ...change };
    setTable(newest.current);
  };
  const speak = (tip: Tip) => {
    line.current = { id: question.id, text: tipFor(tip) };
    put({ tip });
  };

  const move: BoardProps["move"] = (change, tip) => {
    if (!live) return;
    early.touch();
    const before = latest();
    const next = change(before.work);
    if (!next) {
      playChrome(koda, "error");
      if (tip) { speak(tip); void early.say(tipFor(tip)); }
      return;
    }
    playChrome(koda, "pop");
    koda.haptics.tap();
    line.current = next.first ? { id: question.id, text: tx("ask.again") } : null;
    put({ work: next, past: [...before.past, before.work], tip: null });
  };

  const done = (given: string) => {
    put({ solved: true, tip: null });
    early.right(given, tx(`praise.${question.mode}`));
  };
  const check = () => {
    if (!live) return;
    early.touch();
    const verdict = judge(question, work);
    const given = question.mode === "split" ? work.parts.join(" + ") : inWords(work.tens.length, work.loose.length);
    if (verdict.is === "right") return done(given);
    if (verdict.is === "half") {
      playChrome(koda, "success");
      early.step();
      line.current = { id: question.id, text: tx("ask.again") };
      put({ work: { ...work, first: [work.tens.length, work.loose.length] }, past: [], tip: null });
      void early.say(tx("ask.again"));
      return;
    }
    if (verdict.is === "almost") {
      // The amount is right, so it is not a mistake: say what is left to do.
      playChrome(koda, "pop");
      speak(verdict.tip);
      void early.say(tipFor(verdict.tip));
      return;
    }
    if (!practising) speak(verdict.tip);
    early.wrong("check", given);
  };
  const choose = (index: number) => {
    const choice = question.choices?.[index];
    if (!live || !choice) return;
    early.touch();
    if (choice.right) return done(choiceName(choice));
    if (!practising) speak(question.mode === "digit" ? "digit" : "read");
    early.wrong(`choice-${index}`, choiceName(choice));
  };

  /** Help explains, and never answers: first how to do it, then the example again, with its own number. */
  const help = () => {
    if (!live) return;
    early.touch();
    if (now.explained && early.replayDemo) {
      put({ explained: false, tip: null });
      return early.replayDemo();
    }
    round.useSupport("hint", 1);
    line.current = { id: question.id, text: howTo(question.mode) };
    put({ explained: true, tip: null });
    void early.say(howTo(question.mode));
  };
  const explaining = !demo && (helping || now.explained);
  const tip = demo ? "" : now.tip ? tipFor(now.tip) : explaining ? howTo(question.mode) : "";
  const tap = nextTap(question, demo === "done" ? demoBoard(question, false) : work);
  const Board = boardOf(question.mode);
  return (
    <EarlyRoundView compactPrompt koda={koda} lesson={lesson} fallbackTitle="Math Builders" totalQuestions={total}
      early={{ ...early, showHand: demo === "move" }}
      prompt={work.first && !demo ? tx("ask.again") : askFor(question)} watching={askFor(question)} move={{ from: tap }}>
      <div className="flex flex-col gap-2 py-1">
        {/* Its room is always kept, so nothing jumps when a tip comes. */}
        <div className="mx-auto flex min-h-14 w-full max-w-md items-center gap-2">
          <p aria-live="polite" className="min-w-0 flex-1 text-balance text-base font-semibold text-violet-800 dark:text-violet-200">{tip}</p>
          {!practising && (
            <button type="button" data-early="help" onClick={help} disabled={!live}
              className="flex min-h-12 shrink-0 touch-manipulation items-center gap-2 rounded-full bg-violet-700 px-4 text-base font-bold text-white focus:outline-none focus-visible:ring-4 focus-visible:ring-violet-400 disabled:opacity-40">
              <LifeBuoy size={20} aria-hidden="true" />{tx("help")}
            </button>
          )}
        </div>
        <Board question={question} work={work} live={live} explaining={explaining} shaking={early.shaking}
          solved={demo === "done" || now.solved} move={move} check={check} choose={choose}
          undo={now.past.length ? () => {
            early.touch();
            playChrome(koda, "pop");
            put({ work: now.past[now.past.length - 1], past: now.past.slice(0, -1), tip: null });
          } : undefined} />
      </div>
    </EarlyRoundView>
  );
};
