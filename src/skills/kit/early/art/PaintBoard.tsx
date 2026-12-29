import React, { useEffect, useState } from "react";
import { playChrome } from "../../round/answerSound";
import { EarlyRoundView } from "../EarlyRoundView";
import { useEarlyRound } from "../useEarlyRound";
import { inkOf, type Paint, type Part } from "./shapes";
import type { PaintQuestion } from "./questions";
import type { ArtBoardProps } from "./board";
import { BOARD, DoneBar, DrawingArt, PaintDrop, Pots, ShapeArt, Shine, useShine } from "./pieces";


/** Dip in a pot, touch the picture. Match it, finish a pattern, or any colours at all. */
export const PaintBoard: React.FC<ArtBoardProps<PaintQuestion>> = ({ koda, level, lesson, onComplete, total, practising, words, build, text, t, title, yes }) => {
  const sentence = (q: PaintQuestion) => text(q.line);
  const early = useEarlyRound<PaintQuestion>({
    koda, level, totalQuestions: total, practising, onComplete, words, sentence, build,
  });
  const { question, demo, helping, shaking, live } = early;
  const { free } = question;
  const [pot, setPot] = useState<Paint | null>(null);
  /** What the child painted, oldest first: undo takes the last one off. */
  const [strokes, setStrokes] = useState<[ink: string, paint: Paint][]>([]);
  useEffect(() => { setStrokes([]); setPot(null); }, [question.id]);
  const shine = useShine();

  const inks = [...new Set(question.parts.filter((p) => !p.fixed).map(inkOf))];
  const painted = new Map(strokes);
  const next = free ? inks[0] : Object.keys(question.todo).find((ink) => !painted.has(ink));
  const nextPaint = free ? question.pots[0] : next ? question.todo[next] : undefined;
  if (demo === "done" && next && nextPaint) painted.set(next, nextPaint);
  const paintOf = (p: Part): Paint | null => p.fixed ? p.paint : painted.get(inkOf(p)) ?? (free || inkOf(p) in question.todo ? null : p.paint);

  const put = (ink: string, paint = pot) => {
    if (!live) return;
    early.touch();
    if (!paint) return playChrome(koda, "error");
    if (!free) {
      if (!(ink in question.todo) || painted.has(ink)) return;
      if (question.todo[ink] !== paint) return early.wrong(ink, `${ink}:${paint}`);
    }
    const now: typeof strokes = [...strokes, [ink, paint]];
    setStrokes(now);
    if (!free && now.length === Object.keys(question.todo).length) return early.right(question.expected!, yes);
    if (!free) early.step();
    playChrome(koda, "clink");
  };
  const target = question.parts.find((p) => inkOf(p) === next);

  return (
    <EarlyRoundView koda={koda} lesson={lesson} fallbackTitle={title} early={early} totalQuestions={total} prompt={sentence(question)} watching={words.watch}
      move={{ from: nextPaint ? `pot-${nextPaint}` : "", to: target && `part-${target.id}`, carry: nextPaint && <PaintDrop paint={nextPaint} size={44} /> }}>
      <div className="mx-auto flex w-full max-w-md flex-col items-center gap-2.5 py-1">
        {question.model && <DrawingArt parts={question.parts} label={t("model")} className="w-24 rounded-2xl bg-violet-50 p-1.5 dark:bg-violet-950/40" />}
        <svg viewBox={`-6 -6 312 ${question.tall + 18}`} className={`${question.tall < 200 ? "w-full" : BOARD} touch-manipulation select-none rounded-[2rem] border-4 border-line bg-surface`}>
          <Shine id={shine} />
          {question.fold && <line x1="150" x2="150" y1="0" y2="240" stroke="#8b5cf6" strokeWidth="3" strokeDasharray="6 8" />}
          {question.parts.map((p) => {
            const ink = inkOf(p);
            const open = !p.fixed && (free || (ink in question.todo && !painted.has(ink)));
            return (
              <g key={p.id} data-early={`part-${p.id}`} data-ink={p.fixed ? undefined : ink} className={`${open && live ? "cursor-pointer" : ""} ${shaking === ink ? "animate-pulse" : ""} focus:outline-none`}
                {...(open ? { role: "button", tabIndex: live ? 0 : -1, "aria-label": t("part", { n: inks.indexOf(ink) + 1 }), onKeyDown: (e: React.KeyboardEvent) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); put(ink); } } } : {})}
                onClick={() => !p.fixed && put(ink)}>
                <ShapeArt part={p} paint={paintOf(p)} shine={shine} />
                {helping && ink === next && <ShapeArt part={p} outline shine={shine} />}
              </g>
            );
          })}
        </svg>
        <Pots t={t} paints={question.pots} chosen={demo ? nextPaint ?? null : pot} disabled={!live} glowing={helping ? nextPaint : undefined}
          onChoose={(p) => { early.touch(); setPot(p); }}
          onDrag={(x, y) => {
            const ink = document.elementFromPoint?.(x, y)?.closest<SVGElement>("[data-ink]")?.dataset.ink;
            if (ink) put(ink);
          }} />
        {free && <DoneBar t={t} canUndo={live && strokes.length > 0} canFinish={live && strokes.length > 0} onUndo={() => { early.touch(); setStrokes(strokes.slice(0, -1)); }} onDone={() => early.right("made", yes)} />}
      </div>
    </EarlyRoundView>
  );
};
