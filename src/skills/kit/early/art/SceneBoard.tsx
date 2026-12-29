import React, { useEffect, useRef, useState } from "react";
import { motion } from "motion/react";
import { SPRING } from "../../motion";
import { playChrome } from "../../round/answerSound";
import { DragPiece } from "../DragPiece";
import { EarlyRoundView } from "../EarlyRoundView";
import { useEarlyRound } from "../useEarlyRound";
import { SquarePicture } from "../Picture";
import type { SceneQuestion } from "./questions";
import type { ArtBoardProps } from "./board";
import { DoneBar } from "./pieces";

/** Where a tapped sticker goes, one after another, so they never pile up. */
const SEATS = [[50, 45], [22, 68], [78, 66], [25, 26], [74, 26], [50, 80], [10, 46], [90, 44]] as const;

/** Stickers anywhere: a sea, a farm or a sky of the child's own. */
export const SceneBoard: React.FC<ArtBoardProps<SceneQuestion>> = ({ koda, level, lesson, onComplete, total, practising, words, build, text, t, title, yes }) => {
  const sentence = (q: SceneQuestion) => text(q.line);
  const early = useEarlyRound<SceneQuestion>({
    koda, level, totalQuestions: total, practising, onComplete, words, sentence, build,
  });
  const { question, demo, live } = early;
  const [mine, setMine] = useState<{ name: string; x: number; y: number }[]>([]);
  useEffect(() => setMine([]), [question.id]);
  const board = useRef<HTMLDivElement>(null);
  const finger = useRef<{ x: number; y: number } | null>(null);
  const stuck = demo === "done" ? [{ name: question.things[0], x: 50, y: 45 }] : mine;
  const full = mine.length >= SEATS.length;

  const stick = (name: string, dropped: boolean) => {
    if (!live || full) return;
    early.touch();
    const r = board.current?.getBoundingClientRect();
    const f = finger.current;
    const [sx, sy] = SEATS[mine.length];
    const keep = (n: number) => Math.min(92, Math.max(8, n));
    const spot = dropped && r?.width && f ? { x: keep(((f.x - r.left) / r.width) * 100), y: keep(((f.y - r.top) / r.height) * 100) } : { x: sx, y: sy };
    setMine([...mine, { name, ...spot }]);
    playChrome(koda, "clink");
  };
  return (
    <EarlyRoundView koda={koda} lesson={lesson} fallbackTitle={title} early={early} totalQuestions={total} prompt={sentence(question)} watching={words.watch}
      move={{ from: `sticker-${question.things[0]}`, to: "scene", carry: <SquarePicture name={question.things[0]} size={72} /> }}>
      <div className="mx-auto flex w-full max-w-md flex-col items-center gap-3 py-1" onPointerMoveCapture={(e) => { finger.current = { x: e.clientX, y: e.clientY }; }}>
        <div ref={board} data-drop="scene" data-early="scene" className="relative h-[clamp(11rem,32dvh,18rem)] w-full overflow-hidden rounded-[2rem] border-4 border-line"
          style={{ background: `linear-gradient(${question.sky} 0 56%, ${question.ground} 56% 100%)` }}>
          {stuck.map((s, i) => (
            <motion.span key={`${question.id}-${i}`} initial={{ scale: 0.4 }} animate={{ scale: 1 }} transition={SPRING.settle} className="absolute" style={{ left: `calc(${s.x}% - 36px)`, top: `calc(${s.y}% - 36px)` }}><SquarePicture name={s.name} size={72} /></motion.span>
          ))}
        </div>
        <div className="grid grid-cols-6 gap-1">
          {question.things.map((name) => (
            <DragPiece key={`${question.id}-${name}-${mine.length}`} name={`sticker-${name}`} flight={`${question.id}-${name}-${mine.length}`} label={t(`things.${name}`)} disabled={!live || full} carried={demo === "move" && name === question.things[0]}
              onTouch={early.touch} onDrop={() => stick(name, true)} onPick={() => stick(name, false)}><SquarePicture name={name} size={52} /></DragPiece>
          ))}
        </div>
        <DoneBar t={t} canUndo={live && mine.length > 0} canFinish={live && mine.length > 0} onUndo={() => { early.touch(); setMine(mine.slice(0, -1)); }} onDone={() => early.right("made", yes)} />
      </div>
    </EarlyRoundView>
  );
};
