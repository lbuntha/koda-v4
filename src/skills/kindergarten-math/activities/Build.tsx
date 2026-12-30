import React, { useCallback, useEffect, useState } from "react";
import { motion } from "motion/react";
import { Check } from "lucide-react";
import type { ActivityProps } from "../../types";
import { SPRING, TOGETHER_RING, useMotionOK, type Pace } from "../../kit";
import { DragPiece, EarlyRoundView, useEarlyRound } from "../../kit/early";
import { SquarePicture } from "../../kit/early/Picture";
import { Stall } from "../boards/frames";
import { PencilRuler, PriceTag } from "../boards/everyday";
import { Frames, Numeral, times } from "../boards/parts";
import { buildQuestion, type BuildQuestion } from "../internal/buildQuestions";
import { nameOf, numberName, textOf, words } from "../internal/say";
import { roundOf, type Params } from "../internal/setup";

const SIZE = 46;
const sentence = (q: BuildQuestion) => textOf(q.line);

/**
 * Put the right number in the box, or take some out, then press the tick. With a crate, the box
 * is then tipped into its gaps: the child sees their number make five or ten.
 */
export const Build: React.FC<ActivityProps<Params>> = ({ params, level, koda, onComplete, lesson }) => {
  const { total, practising, words: spoken } = roundOf(params, lesson);
  const early = useEarlyRound<BuildQuestion>({
    koda, level, totalQuestions: total, practising, onComplete, words: spoken, sentence,
    build: useCallback((index: number, pace?: Pace) => buildQuestion(params, index, pace), [params]),
  });
  const { question, demo, helping, shaking, live } = early;
  const { n, thing, ready, begin, countFrom, sum, crate, target, toy, ruler } = question;
  const motionOK = useMotionOK();
  const all = times(ready, (i) => i) as number[];
  const [placed, setPlaced] = useState<number[]>(() => all.slice(0, begin));
  const [solved, setSolved] = useState(false);
  useEffect(() => {
    setPlaced(Array.from({ length: begin }, (_, i) => i));
    setSolved(false);
  }, [question.id, begin]);

  // Koda carries one across; then all of them are there, so the finished box is seen too.
  const inBox = demo ? all.slice(0, demo === "done" ? n : begin) : placed;
  const waiting = all.filter((i) => !inBox.includes(i));
  const tipped = solved || demo === "done";

  const put = (id: number, place: string) => {
    if (!live) return;
    early.touch();
    if (inBox.includes(id) === (place === "box")) return;
    const now = place === "box" ? [...placed, id] : placed.filter((i) => i !== id);
    setPlaced(now);
    // Koda counts along while teaching; in practice the child counts alone.
    const moved = begin > 0 ? begin - now.length : countFrom + now.length;
    if (!practising && now.length > 0 && moved > 0) void early.say(numberName(moved));
  };
  const check = () => {
    if (!live || placed.length === 0) return;
    early.touch();
    if (placed.length !== n) return early.wrong("tick", String(placed.length));
    setSolved(true);
    early.right(String(n), words.made);
  };

  const flight = (id: number) => `${question.id}-${id}`;
  // The next right move: one more in, one back, or the tick.
  const adding = inBox.length < n;
  const mover = adding ? waiting[0] : inBox.length > n ? inBox[inBox.length - 1] : null;
  const move = mover === null ? { from: "tick" }
    : { from: `piece-${mover}`, to: adding ? "box" : "tray", flight: flight(mover), carry: <SquarePicture name={thing} size={SIZE} /> };

  const piece = (id: number) => (
    <DragPiece key={flight(id)} name={`piece-${id}`} flight={flight(id)} label={nameOf(thing)} disabled={!live}
      carried={demo === "move" && id === mover} glowing={helping && id === mover}
      onTouch={early.touch} onDrop={(place) => put(id, place)} onPick={() => put(id, inBox.includes(id) ? "tray" : "box")} className="p-0.5">
      <SquarePicture name={thing} size={SIZE} />
    </DragPiece>
  );

  return (
    <EarlyRoundView koda={koda} lesson={lesson} fallbackTitle="Math Builders" early={early} totalQuestions={total}
      prompt={sentence(question)} watching={spoken.watch} move={move}>
      <div className="mx-auto flex w-full max-w-md flex-col gap-3 py-2">
        <div className="flex items-center justify-center gap-3">
          {toy && <PriceTag toy={toy} price={n} />}
          {ruler && <div className="w-full rounded-2xl bg-sky-100 p-3"><PencilRuler n={n} laid={inBox.length} /></div>}
          {target !== undefined && !toy && <span className="shrink-0 rounded-2xl bg-violet-50 p-1 dark:bg-violet-950/40"><Numeral value={String(target)} size={72} /></span>}
          {crate && (
            <div className={crate.capacity === 5 ? "w-64" : "w-full max-w-xs"}>
              <Stall>
                <Frames capacity={crate.capacity} picture={(i) => (i < crate.start + (tipped ? n : 0) ? thing : null)} newFrom={crate.start} />
              </Stall>
            </div>
          )}
        </div>
        {/* Always there, so nothing jumps when it appears. */}
        {sum && <p className={`-my-1 text-center text-2xl font-bold tabular-nums text-ink ${tipped ? "" : "invisible"}`}>{sum}</p>}
        <div className="flex items-center justify-center gap-3">
          <div data-drop="box" data-early="box" role="group" aria-label={words.basket}
            className={`flex min-h-[7rem] min-w-0 flex-1 flex-wrap content-center items-center justify-center rounded-3xl border-4 bg-violet-50 p-2 dark:bg-violet-950/40 ${tipped ? "border-emerald-500" : "border-violet-400"}`}>
            {inBox.map(piece)}
          </div>
          <motion.button type="button" data-early="tick" aria-label={words.done} onClick={check} disabled={!live || placed.length === 0}
            whileTap={{ scale: 0.92 }} animate={shaking === "tick" && motionOK ? { rotate: [0, -8, 8, -6, 6, 0] } : { rotate: 0 }}
            transition={shaking === "tick" ? { duration: 0.5 } : SPRING.settle}
            className={`grid h-16 w-16 shrink-0 touch-manipulation place-items-center rounded-full bg-emerald-600 text-white focus:outline-none focus-visible:ring-4 focus-visible:ring-violet-600 disabled:opacity-35 ${helping && mover === null ? TOGETHER_RING : ""}`}>
            <Check size={36} strokeWidth={3.5} aria-hidden="true" />
          </motion.button>
        </div>
        <div data-drop="tray" data-early="tray" role="group" aria-label={words.tray}
          className="flex min-h-[7rem] flex-wrap content-center items-center justify-center rounded-3xl border-4 border-dashed border-emerald-300 bg-emerald-50 p-2 dark:border-emerald-800 dark:bg-emerald-950/40">
          {waiting.map(piece)}
        </div>
      </div>
    </EarlyRoundView>
  );
};
