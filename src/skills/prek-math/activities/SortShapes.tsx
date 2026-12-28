import React, { useCallback, useEffect, useState } from "react";
import { motion } from "motion/react";
import type { ActivityProps } from "../../types";
import { SPRING, playChrome, type Pace } from "../../kit";
import { DragPiece, EarlyRoundView, Landed, useEarlyRound } from "../../kit/early";
import { SHAPES, sortQuestion, type Shape, type SortQuestion } from "../internal/questions";
import { setupFrom, type EarlyParams } from "../internal/setup";
import { ShapeArt } from "../internal/ThingArt";
import { tPre } from "../internal/i18n";

const sentence = () => tPre("sort.put");

/** One shape at a time: drag it to the box with the same outline. */
export const SortShapes: React.FC<ActivityProps<EarlyParams>> = ({ params, level, koda, onComplete, lesson }) => {
  const { setup, total, practising, words } = setupFrom(params, lesson);
  const early = useEarlyRound<SortQuestion>({
    koda, level, totalQuestions: total, practising, onComplete, words, sentence,
    build: useCallback((index: number, pace?: Pace) => sortQuestion(setup, index, pace), [params]), // eslint-disable-line react-hooks/exhaustive-deps
  });
  const { question, demo, helping, shaking, live } = early;
  const [placed, setPlaced] = useState(0);
  useEffect(() => setPlaced(0), [question.id]);
  const inBox = demo === "done" ? 1 : placed;
  const piece = question.pieces[inBox];

  const drop = (box: Shape) => {
    if (!live || !piece) return;
    early.touch();
    if (box !== piece.shape) return early.wrong("piece", box);
    setPlaced(inBox + 1);
    if (inBox + 1 === question.pieces.length) early.right(question.expected!, tPre("sort.yes"));
    else {
      early.step();
      playChrome(koda, "clink");
      void early.say(tPre(`shapes.${box}`));
    }
  };

  return (
    <EarlyRoundView koda={koda} lesson={lesson} fallbackTitle={tPre("sort.title")} early={early} totalQuestions={total}
      prompt={sentence()} watching={words.watch} move={{ from: "piece", to: piece?.shape, flight: `${question.id}-${inBox}`, carry: piece && <ShapeArt {...piece} /> }}>
      <div className="flex flex-col items-center gap-[clamp(0.75rem,3dvh,2.5rem)] py-2">
        <div className="grid h-36 place-items-center">
          {piece && (
            <motion.div key={`${question.id}-${inBox}`} initial={{ opacity: 0, scale: 0.6 }} animate={{ opacity: 1, scale: 1 }} transition={SPRING.enter} className="relative z-30">
              <DragPiece name="piece" flight={`${question.id}-${inBox}`} label={tPre(`shapes.${piece.shape}`)} disabled={!live} carried={demo === "move"}
                glowing={helping} wiggling={shaking === "piece"} onTouch={early.touch}
                onDrop={(box) => drop(box as Shape)} onPick={early.touch} className="p-2">
                <ShapeArt {...piece} />
              </DragPiece>
            </motion.div>
          )}
        </div>
        <div className="flex w-full max-w-lg justify-center gap-4">
          {SHAPES.map((shape) => (
            // Tapping a box puts the shape in it: the same move for a child who does not drag yet.
            <button key={shape} type="button" data-drop={shape} data-early={shape} aria-label={tPre("sort.box", { shape: tPre(`shapes.${shape}`) })}
              disabled={!live} onClick={() => drop(shape)}
              className={`flex min-h-44 touch-manipulation select-none flex-1 flex-col items-center justify-between rounded-[2rem] border-4 bg-violet-50 p-3 focus:outline-none focus-visible:ring-4 focus-visible:ring-violet-600 dark:bg-violet-950/40 ${helping && piece?.shape === shape ? "border-violet-600" : "border-line"}`}>
              <svg width="92" height="92" viewBox="0 0 100 100" aria-hidden="true" className="text-violet-600 dark:text-violet-300">
                {shape === "circle"
                  ? <circle cx="50" cy="50" r="44" fill="none" stroke="currentColor" strokeWidth="6" strokeDasharray="12 9" />
                  : <rect x="8" y="8" width="84" height="84" rx="4" fill="none" stroke="currentColor" strokeWidth="6" strokeDasharray="12 9" />}
              </svg>
              <span className="flex min-h-10 flex-wrap justify-center gap-1">
                {question.pieces.slice(0, inBox).map((p, i) => p.shape === shape && (
                  <Landed key={i} name={`${question.id}-${i}`}><ShapeArt {...p} size={40} /></Landed>
                ))}
              </span>
            </button>
          ))}
        </div>
      </div>
    </EarlyRoundView>
  );
};
