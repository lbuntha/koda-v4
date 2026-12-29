import React, { useEffect, useState } from "react";
import { motion } from "motion/react";
import { SPRING } from "../motion";
import { playChrome } from "../round/answerSound";
import { TOGETHER_RING } from "../round/TogetherCue";
import { DragPiece } from "./DragPiece";
import { EarlyRoundView } from "./EarlyRoundView";
import { Landed } from "./flight";
import type { SortQuestion } from "./questions";
import type { EarlyBoardProps } from "./TapRound";
import { useEarlyRound } from "./useEarlyRound";

/** `L` is how a skill's box looks. */
export interface SortRoundProps<A, L> extends EarlyBoardProps<SortQuestion<A, L>, A> {
  BinArt: React.FC<{ look: L }>;
  /** The spoken name of a box, from its label. */
  boxName(label: string): string;
  /** Where pieces come to rest in a box, when that is not along its bottom. */
  landing?(look: L): string | undefined;
}

/** One piece at a time: drag it to the box where it belongs. */
export function SortRound<A, L>({ koda, level, lesson, onComplete, total, practising, words, build, text, title, yes, Art, BinArt, boxName, landing }: SortRoundProps<A, L>) {
  const sentence = (q: SortQuestion<A, L>) => text(q.line);
  const early = useEarlyRound<SortQuestion<A, L>>({ koda, level, totalQuestions: total, practising, onComplete, words, sentence, build });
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
    if (inBox + 1 === question.pieces.length) early.right(question.expected!, yes);
    else {
      early.step();
      playChrome(koda, "clink");
      void early.say(text(piece.label));
    }
  };

  return (
    <EarlyRoundView koda={koda} lesson={lesson} fallbackTitle={title} early={early} totalQuestions={total}
      prompt={sentence(question)} watching={words.watch} move={{ from: "piece", to: piece?.bin, flight: `${question.id}-${inBox}`, carry: piece && <Art art={piece.art} size={piece.size} /> }}>
      <div className="flex flex-col items-center gap-[clamp(0.75rem,3dvh,2.5rem)] py-2">
        <div className="grid h-36 place-items-center">
          {piece && (
            <motion.div key={`${question.id}-${inBox}`} initial={{ opacity: 0, scale: 0.6 }} animate={{ opacity: 1, scale: 1 }} transition={SPRING.enter} className="relative z-30">
              <DragPiece name="piece" flight={`${question.id}-${inBox}`} label={text(piece.label)} disabled={!live} carried={demo === "move"}
                glowing={helping} wiggling={shaking === "piece"} onTouch={early.touch}
                onDrop={drop} onPick={early.touch} className="p-2">
                <Art art={piece.art} size={piece.size} />
              </DragPiece>
            </motion.div>
          )}
        </div>
        <div className="flex w-full max-w-xl justify-center gap-3 sm:gap-4">
          {question.bins.map((bin) => (
            // Tapping a box puts the piece in it: the same move for a child who does not drag yet.
            <button key={bin.id} type="button" data-drop={bin.id} data-early={bin.id} aria-label={boxName(text(bin.label))}
              disabled={!live} onClick={() => drop(bin.id)}
              className={`relative aspect-[380/436] w-full max-w-48 touch-manipulation select-none rounded-3xl focus:outline-none focus-visible:ring-4 focus-visible:ring-violet-600 ${helping && piece?.bin === bin.id ? TOGETHER_RING : ""}`}>
              <BinArt look={bin.look} />
              <span className={landing?.(bin.look) ?? "absolute inset-x-2 bottom-[7%] flex items-end justify-center"}>
                {question.pieces.slice(0, inBox).map((p, i) => p.bin === bin.id && (
                  <Landed key={i} name={`${question.id}-${i}`}><Art art={p.art} size={p.landed ?? small} /></Landed>
                ))}
              </span>
            </button>
          ))}
        </div>
      </div>
    </EarlyRoundView>
  );
}
