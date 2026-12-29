import React, { useEffect, useRef, useState } from "react";
import { EarlyRoundView } from "../EarlyRoundView";
import { useEarlyRound } from "../useEarlyRound";
import { PAINT, POTS, type Paint } from "./shapes";
import type { DrawQuestion } from "./questions";
import type { ArtBoardProps } from "./board";
import { BOARD, DoneBar, Pots } from "./pieces";

interface Stroke { paint: Paint; points: string[] }
/** Koda's own few lines, to show that a finger draws. */
const SHOWN: Stroke[] = [{ paint: "red", points: Array.from({ length: 33 }, (_, i) => `${150 + 60 * Math.cos((i * Math.PI) / 16)},${120 + 60 * Math.sin((i * Math.PI) / 16)}`) }];

/** A page, a finger and seven paints. */
export const DrawBoard: React.FC<ArtBoardProps<DrawQuestion>> = ({ koda, level, lesson, onComplete, total, practising, words, build, text, t, title, yes }) => {
  const sentence = (q: DrawQuestion) => text(q.line);
  const early = useEarlyRound<DrawQuestion>({
    koda, level, totalQuestions: total, practising, onComplete, words, sentence, build,
  });
  const { question, demo, live } = early;
  const [paint, setPaint] = useState<Paint>("blue");
  const [strokes, setStrokes] = useState<Stroke[]>([]);
  const drawing = useRef<{ x: number; y: number } | null>(null);
  useEffect(() => { setStrokes([]); drawing.current = null; }, [question.id]);
  const at = (e: React.PointerEvent) => {
    const r = e.currentTarget.getBoundingClientRect();
    return { x: Math.round(((e.clientX - r.left) * 300) / (r.width || 300)), y: Math.round(((e.clientY - r.top) * 240) / (r.height || 240)) };
  };
  const stop = () => { drawing.current = null; };
  return (
    <EarlyRoundView koda={koda} lesson={lesson} fallbackTitle={title} early={early} totalQuestions={total} prompt={sentence(question)} watching={words.watch} move={{ from: "pot-red", to: "page" }}>
      <div className="mx-auto flex w-full max-w-md flex-col items-center gap-3 py-1">
        <svg viewBox="0 0 300 240" data-early="page" role="img" aria-label={sentence(question)} className={`${BOARD} touch-none select-none rounded-[2rem] border-4 border-line bg-white`} fill="none" strokeLinecap="round" strokeLinejoin="round" strokeWidth="9"
          onPointerDown={(e) => {
            if (!live) return;
            early.touch();
            e.currentTarget.setPointerCapture?.(e.pointerId);
            const p = at(e);
            drawing.current = p;
            // Twice the same point: a tap is a dot.
            setStrokes((all) => [...all, { paint, points: [`${p.x},${p.y}`, `${p.x + 0.1},${p.y}`] }]);
          }}
          onPointerMove={(e) => {
            const from = drawing.current;
            if (!from) return;
            const p = at(e);
            if (Math.hypot(p.x - from.x, p.y - from.y) < 3) return;
            drawing.current = p;
            early.touch();
            setStrokes((all) => [...all.slice(0, -1), { ...all[all.length - 1], points: [...all[all.length - 1].points, `${p.x},${p.y}`] }]);
          }}
          onPointerUp={stop} onPointerCancel={stop}>
          {(demo === "done" ? SHOWN : strokes).map((s, i) => <polyline key={i} points={s.points.join(" ")} stroke={PAINT[s.paint]} />)}
        </svg>
        <Pots t={t} paints={POTS} chosen={paint} disabled={!live} onChoose={(p) => { early.touch(); setPaint(p); }} />
        <DoneBar t={t} canUndo={live && strokes.length > 0} canFinish={live && strokes.length > 0} onUndo={() => { early.touch(); setStrokes(strokes.slice(0, -1)); }} onDone={() => early.right("made", yes)} />
      </div>
    </EarlyRoundView>
  );
};
