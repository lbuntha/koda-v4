import { useEffect, useState } from "react";
import type { TranslateVars } from "../../../lib/i18n";
import { themeSystem } from "../../../lib/themeSystem";
import type { KodaSDK } from "../../types";
import type { WorkedExample } from "../chrome/workedExample";
import { playChrome } from "../round/answerSound";
import { TogetherCue } from "../round/TogetherCue";
import { useTogether, type UseTogetherOptions } from "../round/useTogether";
import { keepsBack, reached, walkLength, type Walk } from "./walk";
import { WalkScene } from "./WalkScene";

export interface TeachingOptions {
  /** The skill's own catalog: it holds the `walk.*` and `worked.return` lines. */
  words: (key: string, vars?: TranslateVars) => string;
  koda: KodaSDK;
  questionId: string;
  practising: boolean;
  useSupport: UseTogetherOptions["useSupport"];
  /** The method on other numbers. */
  example: WorkedExample;
  /** The method on the child's own numbers, or nothing when a miss is impossible. */
  walk?: Walk;
  /** The question in symbols, the unknown still "?". */
  expression: string;
  /** How a number is said, so it matches the recorded number words. */
  numberWord: (n: number) => string;
  /** The lesson's own tip: the clue a wrong answer gives. */
  kidTip?: string;
  /** Put the activity's board back so the child does the method alone. */
  onReturn?: () => void;
}

/**
 * All the teaching one activity needs around a wrong answer.
 *
 * The first miss gives a clue, the question again with the unknown still "?",
 * and an example on other numbers. The second offers the method on the child's
 * own numbers. None of them says or shows the answer: finding it is the part
 * that teaches. Practice gets none of this.
 */
export function useTeaching({
  words, koda, questionId, practising, useSupport, example: worked, walk: planned, expression, numberWord, kidTip, onReturn,
}: TeachingOptions) {
  const example = practising ? undefined : worked;
  const walk = practising ? undefined : planned;
  const steps = example?.steps ?? [];
  const total = walk ? walkLength(walk) : 0;
  const [returned, setReturned] = useState(false);
  useEffect(() => setReturned(false), [questionId]);

  const speak = (text?: string) => {
    if (!text || !koda.config.isEnabled("guide_voice", true) || !koda.config.isEnabled("audio_speech", true)) return;
    return koda.speech.say(text, { rate: koda.config.get("speechRate", 0.95) });
  };
  const together = useTogether({
    questionId,
    useSupport,
    order: Array.from({ length: total }, (_, i) => i),
    sayStart: () => speak(steps[0]?.text),
    sayStep: (n) => {
      const number = walk && reached(walk, n);
      if (number === undefined) return n === 1 && total > 1 ? speak(steps[1]?.text) : undefined;
      return keepsBack(walk!, n) ? undefined : speak(numberWord(number));
    },
    sayDone: () => speak(steps[2]?.text),
    onStep: () => { playChrome(koda, "pop"); koda.haptics.tap(); },
  });

  const start = () => { setReturned(false); together.start(); };
  const finish = () => { onReturn?.(); setReturned(true); };
  const walking = Boolean(walk) && together.active && !returned;
  const made = together.counted.length;

  return {
    example,
    /** What a wrong answer says: the method, never the answer. */
    retry: kidTip ?? steps[0]?.text,
    /** The hint ladder, its last rung teaching the method. */
    rungs: (hints: string[], attempt: number): string[] =>
      !example ? hints : attempt > 1 ? steps.map((step) => step.text) : [...hints.slice(0, 2), steps[2].text],
    retryVisual: example && <p className="mt-3 text-center text-2xl font-black tabular-nums text-ink" dir="ltr">{expression}</p>,
    together: walk && { start },
    walkthrough: walk && walking && <section className="space-y-4 py-4 text-center text-ink" data-testid="walkthrough">
      <p className="text-2xl font-black tabular-nums" dir="ltr">{expression}</p>
      <p className="text-lg font-bold" aria-live="polite">{steps[together.done ? 2 : made > 0 ? 1 : 0]?.text}</p>
      {!together.done && <TogetherCue />}
      <div dir="ltr"><WalkScene walk={walk} made={made} words={words} onTap={() => together.tap(together.glowing)} /></div>
      {together.done && <>
        <p className="text-base font-bold text-emerald-700 dark:text-emerald-400">{words(walk.task)}</p>
        <button type="button" onClick={finish} className={themeSystem.button("primary", "lg")}>{words("worked.return")}</button>
      </>}
    </section>,
  };
}
