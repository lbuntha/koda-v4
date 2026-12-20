import { useCallback, useEffect, useRef, useState } from "react";
import type { SupportKind, TeachingUse } from "../../../lib/learning/events";
import { TOGETHER_STRATEGY } from "../../../lib/learning/teachingMemory";
import { currentLanguage } from "../../../lib/i18n";

/**
 * "Let's do it together": after a second wrong answer, the same question stays
 * on screen and Koda walks through it *with* the child. The child's finger does
 * the work — one glowing thing at a time, each tap said aloud — and the child
 * then answers the question themselves.
 *
 * This is IXL's "explanation after a wrong answer" turned into an activity,
 * because the children this is for (pre-K to grade 2 first) do not read a
 * written walkthrough. It is offered, never forced: the flash also keeps
 * "Try again myself".
 *
 * The hook owns only the order and the voice. What a step *looks* like (a dot,
 * a ten-frame cell, a hop) belongs to the activity, which reads `glowing` and
 * `done` and calls `tap`.
 *
 * Credit: starting it is support (`walkthrough`), so a right answer after it is
 * "learned with help", never a first-try answer — the round's existing rule.
 */
export interface TogetherController {
  /** Walking through it now. */
  active: boolean;
  /** The step to tap next (an index into the activity's items), or -1. */
  glowing: number;
  /** Steps already tapped, in order. */
  counted: number[];
  /** Every step tapped: the activity now asks for the answer again. */
  done: boolean;
  /** Begin, from the wrong-answer card. */
  start(): void;
  /**
   * A tap on item `index`. Returns whether it was the glowing one; any other tap
   * is ignored (no sound, no penalty) — the glow already says where to go.
   */
  tap(index: number): boolean;
}

export interface UseTogetherOptions {
  /** Changes with each question: a new question ends any walk-through. */
  questionId: string;
  /** The items in the order they are walked, e.g. [0, 1, 2, 3]. */
  order: number[];
  /** Say step `n` (1-based) aloud, e.g. the number word. Resolves when said. */
  sayStep(n: number): Promise<void> | void;
  /** Said once as it starts, e.g. "Let's count together." */
  sayStart?(): Promise<void> | void;
  /** Said once every step is tapped, e.g. "There are 5. Now pick 5." */
  sayDone?(): Promise<void> | void;
  /** The round's support log: marks the answer as helped. */
  useSupport(kind: SupportKind, hintLevel?: number, teaching?: TeachingUse): void;
  /** A tap sound, if the activity has one. */
  onStep?(n: number): void;
}

export function useTogether({
  questionId,
  order,
  sayStep,
  sayStart,
  sayDone,
  useSupport,
  onStep,
}: UseTogetherOptions): TogetherController {
  const [active, setActive] = useState(false);
  const [counted, setCounted] = useState<number[]>([]);
  /*
   * The taps so far, read synchronously: two quick taps in one frame must not
   * both pass as "the next one", and the voice is started here rather than in
   * a state updater, which StrictMode runs twice (Koda would say every number
   * twice in development).
   */
  const countedRef = useRef<number[]>([]);
  // Latest callbacks without re-running effects on every render.
  const latest = useRef({ order, sayStep, sayDone, onStep });
  latest.current = { order, sayStep, sayDone, onStep };

  useEffect(() => {
    setActive(false);
    setCounted([]);
    countedRef.current = [];
  }, [questionId]);

  const start = useCallback(() => {
    setActive(true);
    setCounted([]);
    countedRef.current = [];
    // Recorded as a teaching method too, so the child's teaching memory learns
    // whether working it through together is what helps *this* child.
    useSupport("walkthrough", undefined, {
      strategyId: TOGETHER_STRATEGY,
      language: currentLanguage() === "km" ? "km" : "en",
      method: "together",
    });
    void Promise.resolve(sayStart?.()).catch(() => {});
  }, [sayStart, useSupport]);

  const tap = useCallback((index: number) => {
    const { order: items, sayStep: say, sayDone: finish, onStep: step } = latest.current;
    const current = countedRef.current;
    if (current.length >= items.length || items[current.length] !== index) return false;
    const next = [...current, index];
    countedRef.current = next;
    setCounted(next);
    step?.(next.length);
    const spoken = Promise.resolve(say(next.length)).catch(() => {});
    if (next.length === items.length && finish) void spoken.then(() => finish()).catch(() => {});
    return true;
  }, []);

  const done = active && counted.length >= order.length && order.length > 0;
  return {
    active,
    glowing: active && !done ? order[counted.length] ?? -1 : -1,
    counted,
    done,
    start,
    tap,
  };
}

/**
 * When to offer it: after the second wrong answer on one question — or the
 * first, for a child it has already helped twice in this lesson (`sooner`) —
 * and never in practice (practice is the lesson with the help taken away).
 */
export const offersTogether = (attempt: number, practising: boolean, sooner = false) =>
  !practising && attempt >= (sooner ? 2 : 3);
