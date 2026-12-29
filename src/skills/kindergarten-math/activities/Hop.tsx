import React, { useCallback, useEffect, useState } from "react";
import { motion } from "motion/react";
import type { ActivityProps } from "../../types";
import { SPRING, TOGETHER_RING, useMotionOK, type Pace } from "../../kit";
import { EarlyRoundView, useEarlyRound } from "../../kit/early";
import { Picture } from "../../kit/early/Picture";
import { Meadow, Numeral, times } from "../boards/parts";
import { hopQuestion, STONES, type HopQuestion } from "../internal/hopQuestions";
import { words } from "../internal/say";
import { roundOf, type Params } from "../internal/setup";

const sentence = () => words.hop;

/** Tap the stone where the number belongs; the frog hops there, one stone at a time. */
export const Hop: React.FC<ActivityProps<Params>> = ({ params, level, koda, onComplete, lesson }) => {
  const { total, practising, words: spoken } = roundOf(params, lesson);
  const early = useEarlyRound<HopQuestion>({
    koda, level, totalQuestions: total, practising, onComplete, words: spoken, sentence,
    build: useCallback((index: number, pace?: Pace) => hopQuestion(index, pace), []),
  });
  const { question, demo, helping, shaking, live } = early;
  const { start, steps, target } = question;
  const motionOK = useMotionOK();
  const [solved, setSolved] = useState(false);
  useEffect(() => setSolved(false), [question.id]);
  const there = solved || demo === "done";

  const tap = (i: number) => {
    early.touch();
    if (i !== steps) return early.wrong(`stone-${i}`, String(start + i));
    setSolved(true);
    early.right(String(target), words.yes);
  };

  const path = times(steps + 1, (i) => i) as number[];
  return (
    <EarlyRoundView koda={koda} lesson={lesson} fallbackTitle="Kindergarten Math" early={early} totalQuestions={total}
      prompt={sentence()} watching={spoken.watch} move={{ from: `stone-${steps}` }}>
      <div className="mx-auto flex w-full max-w-md flex-col items-center gap-5 py-4">
        <span className="rounded-3xl bg-violet-50 p-2 dark:bg-violet-950/40"><Numeral value={String(target)} size={96} /></span>
        <Meadow className="py-8">
          <div className="grid w-full grid-cols-6">
            {/* One column wide, so 100% is one stone. */}
            <motion.div key={question.id} className="grid place-items-center" initial={false}
              animate={there ? { x: motionOK ? path.map((i) => `${i * 100}%`) : `${steps * 100}%` } : { x: "0%" }}
              transition={{ duration: motionOK ? 0.14 * steps : 0 }}>
              <motion.div animate={{ y: there && motionOK ? path.flatMap((i) => (i ? [-18, 0] : [0])) : 0 }} transition={{ duration: 0.14 * steps }}>
                <Picture name="frog" className="w-full" />
              </motion.div>
            </motion.div>
          </div>
          <div className="relative grid w-full grid-cols-6 before:absolute before:inset-x-6 before:top-1/2 before:h-1 before:bg-indigo-900">
            {times(STONES, (i) => {
              const shown = there || i === 0 || i === STONES - 1;
              return (
                <motion.button key={i} type="button" data-early={`stone-${i}`} aria-label={words.stone.replace("{n}", String(i + 1))} disabled={!live || i === 0}
                  onClick={() => tap(i)} whileTap={{ scale: 0.94 }}
                  animate={shaking === `stone-${i}` && motionOK ? { rotate: [0, -8, 8, -6, 6, 0] } : { rotate: 0 }}
                  transition={shaking === `stone-${i}` ? { duration: 0.5 } : SPRING.settle}
                  className={`relative mx-auto grid aspect-square min-h-12 w-[94%] touch-manipulation place-items-center rounded-full border-b-4 text-xl font-bold focus:outline-none focus-visible:ring-4 focus-visible:ring-violet-600 ${there && i === steps ? "border-emerald-700 bg-emerald-600 text-white" : "border-indigo-300 bg-white text-indigo-950"} ${helping && i === steps ? TOGETHER_RING : ""}`}>
                  {shown ? start + i : <span className="size-3 rounded-full bg-violet-400" />}
                </motion.button>
              );
            })}
          </div>
        </Meadow>
      </div>
    </EarlyRoundView>
  );
};
