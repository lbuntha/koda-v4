import React, { useEffect, useState } from "react";
import { motion } from "motion/react";
import type { ActivityLesson, KodaSDK, SkillResult } from "../../types";
import { SPRING, useMotionOK } from "../motion";
import { playChrome } from "../round/answerSound";
import type { Pace } from "../round/pace";
import { TOGETHER_RING } from "../round/TogetherCue";
import { EarlyRoundView } from "./EarlyRoundView";
import type { Line, TapQuestion } from "./questions";
import { useEarlyRound } from "./useEarlyRound";

const CARD = "aspect-square w-[clamp(6rem,17dvh,9rem)] rounded-[2rem]";

/** What a skill for little ones gives its boards: its questions, its words and how to draw a picture. */
export interface EarlyBoardProps<Q, A> {
  koda: KodaSDK;
  level: number;
  lesson?: ActivityLesson;
  onComplete?(result: SkillResult): void;
  total: number;
  practising: boolean;
  words: { watch: string; yourTurn: string };
  /** Keep it the same between renders. */
  build(index: number, pace?: Pace): Q;
  text(line: Line): string;
  title: string;
  /** Said when it is right. */
  yes: string;
  Art: React.FC<{ art: A; size: number | string }>;
}

export interface TapRoundProps<A> extends EarlyBoardProps<TapQuestion<A>, A> {
  /** Pictures that need the whole width of the board; `answer` once it is found. */
  isWide(art: A): boolean;
  WideArt: React.FC<{ art: A; answer?: A }>;
}

/** Listen, look, and tap the right picture, or every right picture. */
export function TapRound<A>({ koda, level, lesson, onComplete, total, practising, words, build, text, title, yes, Art, WideArt, isWide }: TapRoundProps<A>) {
  const sentence = (q: TapQuestion<A>) => text(q.line);
  const early = useEarlyRound<TapQuestion<A>>({
    koda, level, totalQuestions: total, practising, onComplete, words, build,
    sentence: (q) => text(q.spoken ?? q.line),
  });
  const { question, demo, helping, shaking, live } = early;
  const [found, setFound] = useState<string[]>([]);
  useEffect(() => setFound([]), [question.id]);
  const motionOK = useMotionOK();

  const rights = question.choices.filter((c) => c.right);
  // Koda shows one tap; the rest of an "every" question is the child's own idea to copy.
  const isFound = (id: string) => found.includes(id) || (demo === "done" && rights[0].id === id);
  const next = rights.find((c) => !isFound(c.id)) ?? rights[0];
  // Three small pictures fit side by side; under a wide picture that saves a scroll.
  const oneLine = question.inOrder || (question.choices.length === 3 && Boolean(question.model && isWide(question.model.art)));
  const allFound = rights.every((c) => isFound(c.id));

  return (
    <EarlyRoundView koda={koda} lesson={lesson} fallbackTitle={title} early={early} totalQuestions={total}
      prompt={sentence(question)} watching={words.watch} move={{ from: next.id }}>
      <div className="flex flex-col items-center gap-[clamp(1rem,3dvh,2rem)] py-2">
        {question.model && (
          <div role="img" aria-label={text(question.model.label)}
            className={`grid place-items-center bg-violet-50 dark:bg-violet-950/40 ${isWide(question.model.art) ? "w-full max-w-sm rounded-[2rem] p-3" : CARD} ${allFound ? "ring-4 ring-emerald-500" : ""}`}>
            {isWide(question.model.art) ? <WideArt art={question.model.art} answer={allFound ? rights[0].art : undefined} /> : <Art art={question.model.art} size="78%" />}
          </div>
        )}
        <div className={oneLine ? "grid w-full max-w-md grid-cols-3 gap-3 [--card:100%]" : `grid grid-cols-2 justify-center gap-4 ${question.model ? "" : "[--card:clamp(8rem,24dvh,11rem)]"}`}>
          {question.choices.map((choice, i) => {
            const done = isFound(choice.id);
            const last = !oneLine && question.choices.length === 3 && i === 2;
            return (
              <motion.button key={`${question.id}-${choice.id}`} type="button" data-early={choice.id} aria-label={text(choice.label)} aria-pressed={done} disabled={!live || done}
                onClick={() => {
                  early.touch();
                  if (!choice.right) return early.wrong(choice.id, choice.given);
                  const now = [...found, choice.id];
                  setFound(now);
                  if (now.length === rights.length) early.right(question.expected!, yes);
                  else {
                    early.step();
                    playChrome(koda, "clink");
                  }
                }}
                whileTap={{ scale: 0.95 }}
                animate={shaking === choice.id && motionOK ? { rotate: [0, -8, 8, -6, 6, 0] } : { rotate: 0, scale: done ? 1.06 : 1 }}
                transition={shaking === choice.id ? { duration: 0.5 } : SPRING.settle}
                className={`grid touch-manipulation select-none place-items-center overflow-hidden border-4 bg-surface focus:outline-none focus-visible:ring-4 focus-visible:ring-violet-600 ${question.model && !oneLine ? CARD : "aspect-square w-[var(--card)] rounded-[2rem]"} ${last ? "col-span-2 justify-self-center" : ""} ${done ? "border-emerald-500" : "border-line"} ${helping && choice.id === next.id ? TOGETHER_RING : ""}`}>
                <Art art={choice.art} size="78%" />
              </motion.button>
            );
          })}
        </div>
      </div>
    </EarlyRoundView>
  );
}
