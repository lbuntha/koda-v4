import React, { useCallback, useEffect, useState } from "react";
import { motion } from "motion/react";
import type { ActivityProps } from "../../types";
import { SPRING, TOGETHER_RING, playChrome, type Pace } from "../../kit";
import { DragPiece, EarlyRoundView, Landed, useEarlyRound } from "../../kit/early";
import { sortQuestion, type SortQuestion } from "../internal/questions";
import { setupFrom, type EarlyParams } from "../internal/setup";
import { AnyArt, BinArt } from "../internal/ThingArt";
import { tPre } from "../internal/i18n";
import { words as wordsOf } from "../internal/say";

const sentence = (q: SortQuestion) => wordsOf(q.line);

/** One piece at a time: drag it to the box where it belongs. */
export const SortIt: React.FC<ActivityProps<EarlyParams>> = ({ params, level, koda, onComplete, lesson }) => {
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
  const small = question.bins.length > 2 ? 32 : 42;

  const drop = (bin: string) => {
    if (!live || !piece) return;
    early.touch();
    if (bin !== piece.bin) return early.wrong("piece", bin);
    setPlaced(inBox + 1);
    if (inBox + 1 === question.pieces.length) early.right(question.expected!, tPre("sort.yes"));
    else {
      early.step();
      playChrome(koda, "clink");
      void early.say(wordsOf(piece.label));
    }
  };

  return (
    <EarlyRoundView koda={koda} lesson={lesson} fallbackTitle={tPre("sort.title")} early={early} totalQuestions={total}
      prompt={sentence(question)} watching={words.watch} move={{ from: "piece", to: piece?.bin, flight: `${question.id}-${inBox}`, carry: piece && <AnyArt art={piece.art} size={piece.size} /> }}>
      <div className="flex flex-col items-center gap-[clamp(0.75rem,3dvh,2.5rem)] py-2">
        <div className="grid h-36 place-items-center">
          {piece && (
            <motion.div key={`${question.id}-${inBox}`} initial={{ opacity: 0, scale: 0.6 }} animate={{ opacity: 1, scale: 1 }} transition={SPRING.enter} className="relative z-30">
              <DragPiece name="piece" flight={`${question.id}-${inBox}`} label={wordsOf(piece.label)} disabled={!live} carried={demo === "move"}
                glowing={helping} wiggling={shaking === "piece"} onTouch={early.touch}
                onDrop={drop} onPick={early.touch} className="p-2">
                <AnyArt art={piece.art} size={piece.size} />
              </DragPiece>
            </motion.div>
          )}
        </div>
        <div className="flex w-full max-w-xl justify-center gap-3 sm:gap-4">
          {question.bins.map((bin) => (
            // Tapping a box puts the piece in it: the same move for a child who does not drag yet.
            <button key={bin.id} type="button" data-drop={bin.id} data-early={bin.id} aria-label={tPre("sort.box", { name: wordsOf(bin.label) })}
              disabled={!live} onClick={() => drop(bin.id)}
              className={`relative aspect-[380/436] w-full max-w-48 touch-manipulation select-none rounded-3xl focus:outline-none focus-visible:ring-4 focus-visible:ring-violet-600 ${helping && piece?.bin === bin.id ? TOGETHER_RING : ""}`}>
              <BinArt look={bin.look} />
              <span className={bin.look.kind === "stack" ? "absolute inset-x-0 top-[4%] flex justify-center" : bin.look.kind === "shadow" ? "absolute inset-0 grid place-items-center" : "absolute inset-x-2 bottom-[7%] flex items-end justify-center"}>
                {question.pieces.slice(0, inBox).map((p, i) => p.bin === bin.id && (
                  <Landed key={i} name={`${question.id}-${i}`}><AnyArt art={p.art} size={p.landed ?? small} /></Landed>
                ))}
              </span>
            </button>
          ))}
        </div>
      </div>
    </EarlyRoundView>
  );
};
