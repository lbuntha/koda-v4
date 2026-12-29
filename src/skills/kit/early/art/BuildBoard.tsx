import React, { useEffect, useState } from "react";
import { playChrome } from "../../round/answerSound";
import { DragPiece } from "../DragPiece";
import { EarlyRoundView } from "../EarlyRoundView";
import { useEarlyRound } from "../useEarlyRound";
import type { Part } from "./shapes";
import { sameShape, type BuildQuestion } from "./questions";
import type { ArtBoardProps } from "./board";
import { BOARD, ShapeArt, Shine, useShine } from "./pieces";


/** One loose shape, a little smaller than its place but never too small to hold. */
const Loose: React.FC<{ part: Part }> = ({ part }) => {
  const shine = useShine();
  const flip = Math.abs(part.turn ?? 0) % 180 === 90;
  const [w, h] = flip ? [part.h, part.w] : [part.w, part.h];
  const px = Math.max(0.52, 40 / Math.max(w, h));
  return <svg viewBox={`${-w / 2 - 4} ${-h / 2 - 4} ${w + 8} ${h + 13}`} style={{ width: (w + 8) * px, height: (h + 13) * px }} aria-hidden="true"><Shine id={shine} /><ShapeArt part={{ ...part, x: 0, y: 0 }} shine={shine} /></svg>;
};

/** Which shape goes in the glowing place? A house, one shape at a time. */
export const BuildBoard: React.FC<ArtBoardProps<BuildQuestion>> = ({ koda, level, lesson, onComplete, total, practising, words, build, text, t, title, yes }) => {
  const sentence = (q: BuildQuestion) => text(q.line);
  const early = useEarlyRound<BuildQuestion>({
    koda, level, totalQuestions: total, practising, onComplete, words, sentence, build,
  });
  const { question, demo, helping, shaking, live } = early;
  const [placed, setPlaced] = useState(0);
  const [used, setUsed] = useState<string[]>([]);
  useEffect(() => { setPlaced(0); setUsed([]); }, [question.id]);
  const shine = useShine();
  const done = demo === "done" ? 1 : placed;
  const partOf = (id: string) => question.parts.find((p) => p.id === id)!;
  const slot = done < question.missing.length ? partOf(question.missing[done]) : null;
  const gone = demo === "done" ? [question.missing[0]] : used;
  const inTray = question.tray.filter((id) => !gone.includes(id));
  const answer = slot && inTray.find((id) => sameShape(partOf(id), slot));

  const drop = (id: string) => {
    if (!live || !slot) return;
    early.touch();
    if (!sameShape(partOf(id), slot)) return early.wrong(id, `${partOf(id).shape}:${slot.id}`);
    setUsed([...used, id]);
    setPlaced(done + 1);
    if (done + 1 === question.missing.length) early.right(question.expected!, yes);
    else { early.step(); playChrome(koda, "clink"); }
  };

  return (
    <EarlyRoundView koda={koda} lesson={lesson} fallbackTitle={title} early={early} totalQuestions={total} prompt={sentence(question)} watching={words.watch}
      move={{ from: answer ?? "", to: "slot", carry: answer && <Loose part={partOf(answer)} /> }}>
      <div className="mx-auto flex w-full max-w-md flex-col items-center gap-3 py-1">
        <div className={`relative aspect-[300/240] ${BOARD} rounded-[2rem] border-4 border-line bg-sky-50 dark:bg-sky-950/40`}>
          <svg viewBox="0 0 300 240" className="absolute inset-0 h-full w-full" role="img" aria-label={t(`things.${question.drawing}`)}>
            <Shine id={shine} />
            {question.parts.map((p) => {
              const turn = question.missing.indexOf(p.id);
              return <ShapeArt key={p.id} part={p} faint={turn > done} outline={turn === done && turn >= 0} shine={shine} />;
            })}
          </svg>
          {slot && <span data-drop="slot" data-early="slot" className="absolute -translate-x-1/2 -translate-y-1/2" style={{ left: `${slot.x / 3}%`, top: `${slot.y / 2.4}%`, width: `${slot.w / 3}%`, height: `${slot.h / 2.4}%` }} />}
        </div>
        <div className="flex min-h-24 w-full flex-wrap items-center justify-center gap-2 rounded-3xl bg-violet-50 p-2 dark:bg-violet-950/40">
          {inTray.map((id) => (
            <DragPiece key={`${question.id}-${id}`} name={id} flight={`${question.id}-${id}`} label={t(`shapes.${partOf(id).shape}`)} disabled={!live}
              carried={demo === "move" && id === answer} glowing={helping && id === answer} wiggling={shaking === id}
              // A tap is enough: there is only one place it can go.
              onTouch={early.touch} onDrop={() => drop(id)} onPick={() => drop(id)} className="p-1.5">
              <Loose part={partOf(id)} />
            </DragPiece>
          ))}
        </div>
      </div>
    </EarlyRoundView>
  );
};
