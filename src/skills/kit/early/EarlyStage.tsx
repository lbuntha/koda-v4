import React, { useLayoutEffect, useRef, useState } from "react";
import { motion } from "motion/react";
import { Pointer } from "lucide-react";
import { SPRING, useMotionOK } from "../motion";
import { FlightContext, createFlights } from "./flight";

/** What the hand shows: a tap on one thing, or a drag from it to a place. */
export interface HandMove {
  /** The `data-early` name of the thing. */
  from: string;
  /** The `data-early` name of the place. Left out, the hand taps. */
  to?: string;
  /** The `flight` name of the thing, so it settles from where the hand put it. */
  flight?: string;
  /** The picture the hand carries along when it drags. */
  carry?: React.ReactNode;
}

interface Point { x: number; y: number }

/** One pass of the hand dragging something across, and how it splits: arrive, carry, rest. */
export const HAND_MS = 2100;
const TIMES = [0, 0.22, 0.85, 1];

/**
 * The play area for ages 3–5, with a hand that shows the move.
 *
 * A child this age cannot read "drag the ball"; they copy. The hand points at
 * the real things on screen, found by their `data-early` names, so a board
 * only says which thing and which place. In Koda's own turn (`once`) it moves
 * one time and the picture stays where it was put; helping, it repeats.
 */
export const EarlyStage: React.FC<{
  hand?: HandMove | null;
  once?: boolean;
  /** Changes with each question, so a new one fades in rather than flicking over. */
  scene: string;
  children: React.ReactNode;
  overlay?: React.ReactNode;
}> = ({ hand, once = false, scene, children, overlay }) => {
  const box = useRef<HTMLDivElement>(null);
  const [flights] = useState(() => createFlights());
  const [path, setPath] = useState<Point[] | null>(null);
  const motionOK = useMotionOK();
  const { from, to, carry, flight } = hand ?? {};

  useLayoutEffect(() => {
    const root = box.current;
    if (!root || !from) {
      setPath(null);
      return undefined;
    }
    let last: Point | null = null;
    const measure = () => {
      const base = root.getBoundingClientRect();
      const middle = (name: string): Point | null => {
        const el = [...root.querySelectorAll<HTMLElement>("[data-early]")].find((e) => e.dataset.early === name);
        if (!el) return null;
        const r = el.getBoundingClientRect();
        return { x: r.left - base.left + r.width / 2, y: r.top - base.top + r.height / 2 };
      };
      const points = [middle(from), to ? middle(to) : null].filter((p): p is Point => p !== null);
      last = points.length > 1 ? { x: points[1].x + base.left, y: points[1].y + base.top } : null;
      setPath(points.length ? points : null);
    };
    measure();
    window.addEventListener("resize", measure);
    return () => {
      window.removeEventListener("resize", measure);
      // Koda put it down here: the picture now in that place starts from this spot.
      if (once && last && flight) flights.note(flight, last.x, last.y);
    };
  }, [from, to, once, flight, flights]);

  const start = path?.[0];
  const end = path?.[path.length - 1];
  const drags = Boolean(path && path.length > 1);
  const moving = { duration: HAND_MS / 1000, times: TIMES, ease: "easeInOut" as const, ...(once ? {} : { repeat: Infinity, repeatDelay: 0.6 }) };
  const lastly = once ? 1 : 0;
  return (
    <FlightContext.Provider value={flights}>
      <div ref={box} className="relative">
        <motion.div key={scene} initial={motionOK ? { opacity: 0, y: 14 } : false} animate={{ opacity: 1, y: 0 }} transition={SPRING.settle}>
          {children}
        </motion.div>
        {start && end && drags && carry && motionOK && (
          <motion.span
            key={`carry-${from}-${to}`}
            aria-hidden="true"
            className="pointer-events-none absolute left-0 top-0 z-30"
            initial={{ x: start.x, y: start.y, opacity: once ? 1 : 0 }}
            animate={{
              x: [start.x, start.x, end.x, end.x],
              y: [start.y, start.y, end.y, end.y],
              opacity: once ? 1 : [0, 0.75, 0.75, 0],
            }}
            transition={moving}
          >
            <span className="block -translate-x-1/2 -translate-y-1/2">{carry}</span>
          </motion.span>
        )}
        {start && end && (
          <motion.span
            key={`hand-${from}-${to ?? ""}`}
            aria-hidden="true"
            data-testid="early-hand"
            className="pointer-events-none absolute left-0 top-0 z-40 -ml-3 -mt-1 text-ink drop-shadow-lg"
            initial={{ x: start.x, y: start.y + (motionOK ? 56 : 0), opacity: 0, scale: 1 }}
            animate={!motionOK
              ? { x: end.x, y: end.y, opacity: 1 }
              : drags
                ? { x: [start.x, start.x, end.x, end.x], y: [start.y + 56, start.y, end.y, end.y], opacity: [0, 1, 1, lastly], scale: [1, 0.88, 0.88, 1] }
                : { x: start.x, y: [start.y + 56, start.y, start.y, start.y], opacity: [0, 1, 1, lastly], scale: [1, 1, 0.78, 1] }}
            transition={motionOK ? (drags ? moving : { ...moving, times: [0, 0.4, 0.65, 1] }) : { duration: 0 }}
          >
            <Pointer className="h-14 w-14 fill-white stroke-[1.75]" />
          </motion.span>
        )}
        {overlay}
      </div>
    </FlightContext.Provider>
  );
};
