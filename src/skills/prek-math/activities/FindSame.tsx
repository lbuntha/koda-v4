import React, { useCallback, useState } from "react";
import { motion } from "motion/react";
import type { ActivityProps } from "../../types";
import { SPRING, TOGETHER_RING, useMotionOK, type Pace } from "../../kit";
import { EarlyRoundView, useEarlyRound } from "../../kit/early";
import { sameQuestion, type SameQuestion } from "../internal/questions";
import { setupFrom, type EarlyParams } from "../internal/setup";
import { ThingArt } from "../internal/ThingArt";
import { tPre } from "../internal/i18n";

const sentence = (q: SameQuestion) => tPre("same.find", { thing: tPre(`things.${q.target}`) });

/** See one picture, tap the one that is the same. */
export const FindSame: React.FC<ActivityProps<EarlyParams>> = ({ params, level, koda, onComplete, lesson }) => {
  const { setup, total, practising, words } = setupFrom(params, lesson);
  const early = useEarlyRound<SameQuestion>({
    koda, level, totalQuestions: total, practising, onComplete, words, sentence,
    build: useCallback((index: number, pace?: Pace) => sameQuestion(setup, index, pace), [params]), // eslint-disable-line react-hooks/exhaustive-deps
  });
  const { question, demo, helping, shaking, live } = early;
  const motionOK = useMotionOK();
  const [found, setFound] = useState<string | null>(null);
  const matched = demo === "done" || found === question.id;

  return (
    <EarlyRoundView koda={koda} lesson={lesson} fallbackTitle={tPre("same.title")} early={early} totalQuestions={total}
      prompt={sentence(question)} watching={words.watch} move={{ from: question.target }}>
      <div className="flex flex-col items-center gap-[clamp(1rem,3dvh,2rem)] py-2">
        <div role="img" aria-label={tPre(`things.${question.target}`)}
          className={`grid aspect-square w-[clamp(6rem,17dvh,9rem)] place-items-center rounded-[2rem] bg-violet-50 dark:bg-violet-950/40 ${matched ? "ring-4 ring-emerald-500" : ""}`}>
          <ThingArt id={question.target} size="78%" />
        </div>
        <div className="flex max-w-sm flex-wrap justify-center gap-4 sm:max-w-none">
          {question.choices.map((id) => {
            const right = id === question.target;
            return (
              <motion.button key={`${question.id}-${id}`} type="button" data-early={id} aria-label={tPre(`things.${id}`)} disabled={!live}
                onClick={() => {
                  early.touch();
                  if (!right) return early.wrong(id, id);
                  setFound(question.id);
                  early.right(id, tPre("same.yes"));
                }}
                whileTap={{ scale: 0.95 }}
                animate={shaking === id && motionOK ? { rotate: [0, -8, 8, -6, 6, 0] } : { rotate: 0, scale: matched && right ? 1.08 : 1 }}
                transition={shaking === id ? { duration: 0.5 } : SPRING.settle}
                className={`grid aspect-square w-[clamp(6rem,17dvh,9rem)] touch-manipulation select-none place-items-center rounded-[2rem] border-4 bg-surface focus:outline-none focus-visible:ring-4 focus-visible:ring-violet-600 ${matched && right ? "border-emerald-500" : "border-line"} ${helping && right ? TOGETHER_RING : ""}`}>
                <ThingArt id={id} size="78%" />
              </motion.button>
            );
          })}
        </div>
      </div>
    </EarlyRoundView>
  );
};
