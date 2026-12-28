import React, { useCallback, useEffect, useState } from "react";
import { motion } from "motion/react";
import { Check } from "lucide-react";
import type { ActivityProps } from "../../types";
import { SPRING, TOGETHER_RING, useMotionOK, type Pace } from "../../kit";
import { DragPiece, EarlyRoundView, useEarlyRound } from "../../kit/early";
import { giveQuestion, type GiveQuestion } from "../internal/questions";
import { setupFrom, type EarlyParams } from "../internal/setup";
import { FurnitureArt, ThingArt } from "../internal/ThingArt";
import { tPre } from "../internal/i18n";
import { words as wordsOf } from "../internal/say";

const sentence = (q: GiveQuestion) => wordsOf(q.line);
const SIZE = 52;

/** Put that many on the plate, then press the tick. Stopping at the right number is the lesson. */
export const CountOut: React.FC<ActivityProps<EarlyParams>> = ({ params, level, koda, onComplete, lesson }) => {
  const { setup, total, practising, words } = setupFrom(params, lesson);
  const early = useEarlyRound<GiveQuestion>({
    koda, level, totalQuestions: total, practising, onComplete, words, sentence,
    build: useCallback((index: number, pace?: Pace) => giveQuestion(setup, index, pace), [params]), // eslint-disable-line react-hooks/exhaustive-deps
  });
  const { question, demo, helping, shaking, live } = early;
  const motionOK = useMotionOK();
  const [plate, setPlate] = useState<number[]>([]);
  useEffect(() => setPlate([]), [question.id]);

  const all = Array.from({ length: question.ready }, (_, i) => i);
  // Koda carries one across; then all of them are there, so the finished plate is seen too.
  const onPlate = demo ? (demo === "done" ? all.slice(0, question.n) : []) : plate;
  const waiting = all.filter((i) => !onPlate.includes(i));

  const put = (id: number, place: string) => {
    if (!live) return;
    early.touch();
    if (onPlate.includes(id) === (place === "plate")) return;
    const now = place === "plate" ? [...plate, id] : plate.filter((i) => i !== id);
    setPlate(now);
    // Koda counts along while teaching; in practice the child counts alone.
    if (!practising && now.length > 0) void early.say(tPre(`count.${now.length}`));
  };
  const done = () => {
    if (!live || plate.length === 0) return;
    early.touch();
    if (plate.length === question.n) early.right(String(plate.length), tPre("place.yes"));
    else early.wrong("tick", String(plate.length));
  };

  const name = (id: number) => `food-${id}`;
  const flight = (id: number) => `${question.id}-${id}`;
  // The next right move: one more on, one back, or the tick.
  const mover = onPlate.length < question.n ? waiting[0] : onPlate.length > question.n ? onPlate[onPlate.length - 1] : null;
  const move = mover === null ? { from: "tick" }
    : { from: name(mover), to: onPlate.length < question.n ? "plate" : "mat", flight: flight(mover), carry: <ThingArt id={question.food} size={SIZE} /> };

  const piece = (id: number) => (
    <DragPiece key={flight(id)} name={name(id)} flight={flight(id)} label={tPre(`things.${question.food}`)} disabled={!live}
      carried={demo === "move" && id === mover} glowing={helping && id === mover}
      onTouch={early.touch} onDrop={(place) => put(id, place)} onPick={() => put(id, onPlate.includes(id) ? "mat" : "plate")} className="p-0.5">
      <ThingArt id={question.food} size={SIZE} />
    </DragPiece>
  );

  return (
    <EarlyRoundView koda={koda} lesson={lesson} fallbackTitle={tPre("giveTitle")} early={early} totalQuestions={total}
      prompt={sentence(question)} watching={words.watch} move={move}>
      <div className="mx-auto flex w-full max-w-md flex-col gap-[clamp(0.75rem,2.5dvh,1.5rem)] py-2">
        <div className="flex items-center justify-center gap-3">
          <div data-drop="plate" data-early="plate" role="group" aria-label={tPre("plateName")}
            className="relative grid aspect-square h-[clamp(11rem,32dvh,15rem)] place-items-center">
            <FurnitureArt name="plate" className="inset-0 h-full w-full" />
            <div className="relative flex w-[76%] flex-wrap items-center justify-center">{onPlate.map(piece)}</div>
          </div>
          <motion.button type="button" data-early="tick" aria-label={tPre("done")} onClick={done} disabled={!live || plate.length === 0}
            whileTap={{ scale: 0.92 }} animate={shaking === "tick" && motionOK ? { rotate: [0, -8, 8, -6, 6, 0] } : { rotate: 0 }}
            transition={shaking === "tick" ? { duration: 0.5 } : SPRING.settle}
            className={`grid h-16 w-16 shrink-0 touch-manipulation place-items-center rounded-full bg-emerald-600 text-white focus:outline-none focus-visible:ring-4 focus-visible:ring-violet-600 disabled:opacity-35 ${helping && mover === null ? TOGETHER_RING : ""}`}>
            <Check size={36} strokeWidth={3.5} aria-hidden="true" />
          </motion.button>
        </div>
        <div data-drop="mat" data-early="mat" className="flex min-h-[8.25rem] flex-wrap content-center items-center justify-center gap-1 rounded-3xl border-4 border-dashed border-emerald-300 bg-emerald-50 p-2 dark:border-emerald-800 dark:bg-emerald-950/40">
          {waiting.map(piece)}
        </div>
      </div>
    </EarlyRoundView>
  );
};
