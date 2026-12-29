import React, { useRef, useState } from "react";
import { LifeBuoy } from "lucide-react";
import type { ActivityLesson, KodaSDK, SkillResult } from "../../types";
import { playChrome, type Pace, type RoundQuestion } from "../../kit";
import { EarlyRoundView, useEarlyRound, type EarlyRound } from "../../kit/early";
import { tx } from "../internal/i18n";

interface Table<W> {
  id: string;
  /** What the child has made so far. */
  work: W;
  /** The words under the question: a tip after a miss. */
  tip: string | null;
  solved: boolean;
  /** Help has explained this question. */
  explained: boolean;
}

export interface GuidedOptions<Q extends RoundQuestion, W> {
  koda: KodaSDK;
  level: number;
  total: number;
  practising: boolean;
  onComplete?(result: SkillResult): void;
  /** Keep it the same between renders. */
  build(index: number, pace?: Pace): Q;
  demonstration(): Q;
  start(question: Q): W;
  /** Koda's own example, one tap before the end and after it. */
  example(question: Q, finished: boolean): W;
  /** What Koda says for a question. */
  say(question: Q): string;
  /** How to do it, without the answer. */
  how(question: Q): string;
}

export interface Guided<Q extends RoundQuestion, W> extends Pick<GuidedOptions<Q, W>, "koda" | "total" | "practising" | "how"> {
  early: EarlyRound<Q>;
  question: Q;
  work: W;
  live: boolean;
  solved: boolean;
  tip: string | null;
  /** Koda is explaining: a board may draw what the words are about, never the answer. */
  explaining: boolean;
  /** Change the work as it is now, however fast the taps come. `null` cannot be done, and says why if there is a tip. */
  move(change: (now: W) => W | null, tip?: string): void;
  /** Swap the work without a tap, with a new line for the second half of a question. */
  turn(work: W, line: string): void;
  right(given: string, praise: string): void;
  wrong(name: string, given: string, tip: string): void;
  /** Not a mistake: say what is left to do. */
  remind(tip: string): void;
  help(): void;
}

/**
 * The round every Grade 1 board plays in, with Koda beside the child.
 *
 * Koda shows one worked example. A miss, a long wait or the Help button brings a short
 * explanation, and Help again plays the example again. Nothing points at the answer: the hand is
 * only ever seen in Koda's own example. Practice has none of this.
 */
export function useGuided<Q extends RoundQuestion, W>({
  koda, level, total, practising, onComplete, build, demonstration, start, example, say, how,
}: GuidedOptions<Q, W>): Guided<Q, W> {
  /** What Koda says for the question open now, when that is a tip or its second half. */
  const line = useRef<{ id: string; text: string } | null>(null);
  const [table, setTable] = useState<Table<W> | null>(null);
  /** The newest table, ahead of the screen when two taps land together. */
  const newest = useRef<Table<W> | null>(null);

  const early = useEarlyRound<Q>({
    koda, level, totalQuestions: total, practising, onComplete, resumable: practising, landingMs: 1100, build, demonstration,
    sentence: (q) => (line.current?.id === q.id ? line.current.text : say(q)),
    words: { watch: tx("watch"), yourTurn: tx("yourTurn") },
  });
  const { question, demo, round, live, helping } = early;
  const now = table?.id === question.id ? table : { id: question.id, work: start(question), tip: null, solved: false, explained: false };
  const latest = () => (newest.current?.id === question.id ? newest.current : now);
  const put = (change: Partial<Table<W>>) => {
    newest.current = { ...latest(), ...change };
    setTable(newest.current);
  };
  const speak = (text: string) => {
    line.current = { id: question.id, text };
    void early.say(text);
  };

  return {
    koda, total, practising, how, early, question, live,
    work: demo ? example(question, demo === "done") : now.work,
    solved: demo === "done" || now.solved,
    tip: demo ? null : now.tip,
    explaining: !demo && (helping || now.explained),
    move(change, tip) {
      if (!live) return;
      early.touch();
      const next = change(latest().work);
      if (!next) {
        playChrome(koda, "error");
        if (tip) { put({ tip }); speak(tip); }
        return;
      }
      playChrome(koda, "pop");
      koda.haptics.tap();
      put({ work: next, tip: null });
    },
    turn(work, text) {
      playChrome(koda, "success");
      early.step();
      put({ work, tip: null });
      speak(text);
    },
    right(given, praise) {
      put({ solved: true, tip: null });
      early.right(given, praise);
    },
    wrong(name, given, tip) {
      if (!practising) {
        line.current = { id: question.id, text: tip };
        put({ tip });
      }
      early.wrong(name, given);
    },
    remind(tip) {
      playChrome(koda, "pop");
      put({ tip });
      speak(tip);
    },
    help() {
      if (!live) return;
      early.touch();
      if (now.explained && early.replayDemo) {
        put({ explained: false, tip: null });
        early.replayDemo();
        return;
      }
      round.useSupport("hint", 1);
      put({ explained: true, tip: null });
      speak(how(question));
    },
  };
}

interface GuidedViewProps<Q extends RoundQuestion, W> {
  guided: Guided<Q, W>;
  lesson?: ActivityLesson;
  /** The question on screen, and what Koda says for it when that is not the same. */
  prompt: string;
  spoken?: string;
  /** In Koda's example, the thing the hand taps. */
  tap: string;
  compact?: boolean;
  children: React.ReactNode;
}

/** The round's bar and cards, the Help button, and a board. */
export function GuidedView<Q extends RoundQuestion, W>({ guided, lesson, prompt, spoken, tap, compact, children }: GuidedViewProps<Q, W>) {
  const { early, koda, total, practising, live, tip, explaining, question, how, help } = guided;
  return (
    <EarlyRoundView koda={koda} lesson={lesson} fallbackTitle="Math Builders" totalQuestions={total} compactPrompt={compact}
      early={{ ...early, showHand: early.demo === "move" }} prompt={prompt} spoken={spoken} watching={prompt} move={{ from: tap }}>
      <div className="flex flex-col gap-2 py-1">
        {/* Its room is always kept, so nothing jumps when a tip comes. */}
        <div className="mx-auto flex min-h-14 w-full max-w-md items-center gap-2">
          <p aria-live="polite" className="min-w-0 flex-1 text-balance text-base font-semibold text-violet-800 dark:text-violet-200">
            {tip ?? (explaining ? how(question) : "")}
          </p>
          {!practising && (
            <button type="button" data-early="help" onClick={help} disabled={!live}
              className="flex min-h-12 shrink-0 touch-manipulation items-center gap-2 rounded-full bg-violet-700 px-4 text-base font-bold text-white focus:outline-none focus-visible:ring-4 focus-visible:ring-violet-400 disabled:opacity-40">
              <LifeBuoy size={20} aria-hidden="true" />{tx("help")}
            </button>
          )}
        </div>
        {children}
      </div>
    </EarlyRoundView>
  );
}
