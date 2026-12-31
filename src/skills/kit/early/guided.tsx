import React, { useMemo, useRef, useState } from "react";
import { LifeBuoy } from "lucide-react";
import type { ActivityLesson, KodaSDK, SkillResult } from "../../types";
import { playChrome } from "../round/answerSound";
import type { Pace } from "../round/pace";
import type { RoundQuestion } from "../round/useSkillRound";
import { EarlyRoundView } from "./EarlyRoundView";
import { useEarlyRound, type EarlyRound, type Speech } from "./useEarlyRound";

interface Table<W> {
  id: string;
  /** What the child has made so far. */
  work: W;
  /** The words under the question: a tip after a miss, or how to do it. */
  note: { text: string; how?: boolean } | null;
  /** The second half of a question has a line of its own. */
  line: string | null;
  solved: boolean;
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
  say(question: Q): Speech;
  /** How to do it, without the answer. */
  how(question: Q): string;
  /** "Watch me." and "Your turn!", in the child's language. */
  words: { watch: string; yourTurn: string };
  /** A sentence as it is spoken: its signs read out. Keep it the same between renders. */
  aloud?(text: string): string;
  /** See `useSkillRound`. */
  finishEarly?: boolean;
}

const asWritten = (text: string) => text;

export interface Guided<Q extends RoundQuestion, W> extends Pick<GuidedOptions<Q, W>, "koda" | "total" | "practising"> {
  early: EarlyRound<Q>;
  question: Q;
  work: W;
  live: boolean;
  solved: boolean;
  /** The words under the question. */
  note: string | null;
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
 * The round a hands-on board plays in, from Grade 1 up, with Koda beside the child.
 *
 * Koda shows one worked example. A miss, a long wait or the Help button brings a short
 * explanation, and Help again plays the example again. Nothing points at the answer: the hand is
 * only ever seen in Koda's own example. Practice has none of this.
 *
 * What is on screen is what is said: the voice reads the words under the question when there are
 * some, and the question when there are none.
 */
export function useGuided<Q extends RoundQuestion, W>({
  koda, level, total, practising, onComplete, build, demonstration, start, example, say, how, words, aloud = asWritten, finishEarly,
}: GuidedOptions<Q, W>): Guided<Q, W> {
  const voiced = useMemo(() => ({ ...koda, speech: { ...koda.speech, say: (text: string, opts?: { rate?: number }) => koda.speech.say(aloud(text), opts) } }), [koda, aloud]);
  const [table, setTable] = useState<Table<W> | null>(null);
  /** The newest table, ahead of the screen when two taps land together. */
  const newest = useRef<Table<W> | null>(null);
  const latest = (q: Q): Table<W> => (newest.current?.id === q.id ? newest.current : { id: q.id, work: start(q), note: null, line: null, solved: false });
  const change = (q: Q, to: Partial<Table<W>>) => {
    newest.current = { ...latest(q), ...to };
    setTable(newest.current);
  };

  const early = useEarlyRound<Q>({
    koda: voiced, level, totalQuestions: total, practising, onComplete, resumable: practising, landingMs: 1100, reactions: true, build, demonstration,
    sentence: (q) => { const { note, line } = latest(q); return note?.text ?? line ?? say(q); },
    explain: (q) => {
      const { note } = latest(q);
      if (note) return note.text;
      change(q, { note: { text: how(q), how: true } });
      return how(q);
    },
    words, finishEarly,
  });
  const { question, demo, round, live } = early;
  const now = table?.id === question.id ? table : latest(question);
  const put = (to: Partial<Table<W>>) => change(question, to);
  const tell = (text: string, isHow?: boolean) => {
    put({ note: { text, how: isHow } });
    void early.say(text);
  };

  return {
    koda: voiced, total, practising, early, question, live,
    work: demo ? example(question, demo === "done") : now.work,
    solved: demo === "done" || now.solved,
    note: demo ? null : now.note?.text ?? null,
    explaining: !demo && Boolean(now.note?.how),
    move(make, tip) {
      if (!live) return;
      early.touch();
      const { work, note } = latest(question), next = make(work);
      if (!next) {
        playChrome(koda, "error");
        if (tip) tell(tip);
        return;
      }
      playChrome(koda, "pop");
      koda.haptics.tap();
      // A tip has done its job once the board changes; an explanation stays.
      put({ work: next, note: note?.how ? note : null });
    },
    turn(work, text) {
      playChrome(koda, "success");
      early.step();
      put({ work, note: null, line: text });
      void early.say(text);
    },
    right(given, praise) {
      put({ solved: true, note: null });
      early.right(given, praise);
    },
    wrong(name, given, tip) {
      // Said when the shake ends.
      if (!practising) put({ note: { text: tip } });
      early.wrong(name, given);
    },
    remind(tip) {
      playChrome(koda, "pop");
      tell(tip);
    },
    help() {
      if (!live) return;
      early.touch();
      if (now.note?.how && early.replayDemo) {
        put({ note: null });
        early.replayDemo();
        return;
      }
      round.useSupport("hint", 1);
      tell(how(question), true);
    },
  };
}

export interface GuidedViewProps<Q extends RoundQuestion, W> {
  guided: Guided<Q, W>;
  lesson?: ActivityLesson;
  /** The skill's name, and the word on the Help button. */
  title: string;
  helpLabel: string;
  /** The question on screen, and what Koda says for it when that is not the same. */
  prompt: string;
  spoken?: Speech;
  neutralReplay?: boolean;
  /** In Koda's example, the thing the hand taps. */
  tap: string;
  compact?: boolean;
  children: React.ReactNode;
}

/** The round's bar and cards, the Help button, and a board. */
export function GuidedView<Q extends RoundQuestion, W>({ guided, lesson, title, helpLabel, prompt, spoken, tap, compact, children, neutralReplay }: GuidedViewProps<Q, W>) {
  const { early, koda, total, practising, live, note, help } = guided;
  return (
    <EarlyRoundView koda={koda} lesson={lesson} fallbackTitle={title} totalQuestions={total} compactPrompt={compact}
      early={{ ...early, showHand: early.demo === "move" }} prompt={prompt} spoken={spoken} neutralReplay={neutralReplay} watching={prompt} move={{ from: tap }}>
      <div className="flex flex-col gap-2 py-1">
        {/* Its room is always kept, so nothing jumps when a tip comes. */}
        <div className="mx-auto flex min-h-14 w-full max-w-md items-center gap-2">
          <p aria-live="polite" className="min-w-0 flex-1 text-balance text-base font-semibold text-violet-800 dark:text-violet-200">
            {note}
          </p>
          {!practising && (
            <button type="button" data-early="help" onClick={help} disabled={!live}
              className="flex min-h-12 shrink-0 touch-manipulation items-center gap-2 rounded-full bg-violet-700 px-4 text-base font-bold text-white focus:outline-none focus-visible:ring-4 focus-visible:ring-violet-400 disabled:opacity-40">
              <LifeBuoy size={20} aria-hidden="true" />{helpLabel}
            </button>
          )}
        </div>
        {children}
      </div>
    </EarlyRoundView>
  );
}
