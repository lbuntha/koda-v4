import React, { useEffect, useRef, useState } from "react";
import { Pointer } from "lucide-react";
import { useMotionOK } from "../../motion";
import { EarlyRoundView } from "../EarlyRoundView";
import { HAND_MS } from "../EarlyStage";
import { useEarlyRound } from "../useEarlyRound";
import { Picture } from "../Picture";
import type { TraceQuestion } from "./questions";
import type { ArtBoardProps } from "./board";
import type { Point } from "./shapes";

/** How far from the line a small finger may be, and how far ahead it may jump. */
const NEAR = 34;
const AHEAD = 14;
const drawn = (points: readonly Point[]) => points.map((p) => p.join(",")).join(" ");

/** Pull a friend along a line to where it wants to go. */
export const TraceBoard: React.FC<ArtBoardProps<TraceQuestion>> = ({ koda, level, lesson, onComplete, total, practising, words, build, text, t, title, yes }) => {
  const sentence = (q: TraceQuestion) => text(q.line);
  const early = useEarlyRound<TraceQuestion>({
    koda, level, totalQuestions: total, practising, onComplete, words, sentence, build,
  });
  const { question, demo, live, showHand } = early;
  const { points, start, trip } = question;
  const last = points.length - 1;
  // Kept with its question: the next line may be shorter than how far this one got.
  const [gone, setGone] = useState({ id: question.id, at: start });
  const at = gone.id === question.id ? gone.at : start;
  const setAt = (to: number) => setGone({ id: question.id, at: to });
  const now = useRef(start);
  const [shown, setShown] = useState<number | null>(null);
  const page = useRef<SVGSVGElement>(null);
  const holding = useRef(false);
  const motionOK = useMotionOK();
  useEffect(() => { now.current = start; holding.current = false; }, [question.id, start]);

  // Koda's hand goes along the line itself: a straight hop would show the wrong move.
  useEffect(() => {
    if (!showHand) { setShown(null); return undefined; }
    const from = demo ? start : now.current;
    if (!motionOK) { setShown(last); return undefined; }
    const began = performance.now();
    const every = window.setInterval(() => {
      const t = (performance.now() - began) / HAND_MS;
      setShown(Math.round(from + (last - from) * (demo ? Math.min(1, t) : Math.min(1, (t % 1.4)))));
    }, 33);
    return () => window.clearInterval(every);
  }, [showHand, demo, start, last, motionOK]);

  const go = (to: number) => {
    now.current = to;
    setAt(to);
    if (to < last - 2) return;
    holding.current = false;
    now.current = last;
    setAt(last);
    early.right(question.name, yes);
  };
  const where = (e: React.PointerEvent): Point => {
    const r = page.current!.getBoundingClientRect();
    return [((e.clientX - r.left) * 300) / r.width, ((e.clientY - r.top) * 240) / r.height];
  };
  const away = (i: number, [x, y]: Point) => Math.hypot(points[i][0] - x, points[i][1] - y);
  const follow = (e: React.PointerEvent) => {
    if (!live || !holding.current) return;
    const finger = where(e);
    let best = now.current;
    for (let i = best + 1; i <= Math.min(last, now.current + AHEAD); i += 1) if (away(i, finger) < NEAR && away(i, finger) <= away(best, finger)) best = i;
    if (best > now.current) go(best);
  };
  const tip = demo === "done" ? last : demo && shown !== null ? Math.min(last, shown) : at;
  const [tx, ty] = points[tip];
  const [hx, hy] = points[Math.min(last, shown ?? tip)];
  const [ex, ey] = points[last];
  const pin = ([x, y]: Point): React.CSSProperties => ({ left: `${x / 3}%`, top: `${y / 2.4}%` });

  return (
    <EarlyRoundView koda={koda} lesson={lesson} fallbackTitle={title} early={early} totalQuestions={total} prompt={sentence(question)} watching={words.watch} move={{ from: "" }}>
      <div className="relative mx-auto my-2 aspect-[300/240] w-full max-w-lg touch-none select-none rounded-[2rem] border-4 border-line bg-surface" data-early="page"
        onPointerDown={(e) => {
          if (!live) return;
          early.touch();
          if (away(now.current, where(e)) > NEAR * 1.6) return;
          holding.current = true;
          e.currentTarget.setPointerCapture?.(e.pointerId);
        }}
        onPointerMove={follow} onPointerUp={() => { holding.current = false; }} onPointerCancel={() => { holding.current = false; }}>
        <svg ref={page} viewBox="0 0 300 240" className="absolute inset-0 h-full w-full" fill="none" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <polyline points={drawn(points)} stroke="#e4dcfb" strokeWidth="22" opacity={start ? 0.55 : 1} />
          <polyline points={drawn(points)} stroke="#8b5cf6" strokeWidth="5" strokeDasharray={start ? "0 26" : "0 13"} />
          <polyline points={drawn(points.slice(0, tip + 1))} stroke="#0e9f6e" strokeWidth="16" transform="translate(0 2.5)" />
          <polyline points={drawn(points.slice(0, tip + 1))} stroke="#34d399" strokeWidth="14" />
        </svg>
        <span className="pointer-events-none absolute w-[17%] -translate-x-1/2 -translate-y-1/2" style={pin([ex, ey])}><Picture name={trip[1]} className="w-full" /></span>
        <button type="button" disabled={!live} aria-label={t(`things.${trip[0]}`)}
          // Not everyone can pull: Enter moves it one stretch along.
          onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); early.touch(); go(Math.min(last, now.current + Math.ceil(last / 5))); } }}
          className="absolute z-10 w-[20%] -translate-x-1/2 -translate-y-1/2 rounded-3xl focus:outline-none focus-visible:ring-4 focus-visible:ring-violet-600" style={pin([tx, ty])}>
          <Picture name={trip[0]} className="w-full" />
        </button>
        {showHand && <span aria-hidden="true" data-testid="line-hand" className="pointer-events-none absolute z-20 -ml-3 text-ink drop-shadow-lg" style={pin([hx, hy])}><Pointer className="h-14 w-14 fill-white stroke-[1.75]" /></span>}
      </div>
    </EarlyRoundView>
  );
};
