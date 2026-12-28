import React, { createContext, useContext, useLayoutEffect, useRef } from "react";
import { animate, motion, useMotionValue } from "motion/react";
import { SPRING, useMotionOK } from "../motion";

/**
 * Pictures that travel, instead of vanishing here and appearing there.
 *
 * When a picture changes place it is really a new element in another part of
 * the page. As the old one leaves it notes where it was, and the new one starts
 * from that spot and glides home. So a drag, a tap and Koda's hand all look alike. A note is only good for a moment, so
 * an old one can never send a later picture flying.
 */
export interface Flights {
  note(name: string, x: number, y: number): void;
  take(name: string): { x: number; y: number } | null;
}

const FRESH_MS = 300;

export function createFlights(now: () => number = () => performance.now()): Flights {
  const notes = new Map<string, { x: number; y: number; at: number }>();
  return {
    note(name, x, y) { notes.set(name, { x, y, at: now() }); },
    take(name) {
      const found = notes.get(name);
      notes.delete(name);
      return found && now() - found.at <= FRESH_MS ? { x: found.x, y: found.y } : null;
    },
  };
}

export const FlightContext = createContext<Flights>(createFlights());

export const centreOf = (el: Element) => {
  const r = el.getBoundingClientRect();
  return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
};

/** Motion values that carry an element from its noted spot to its own place as it appears. */
export function useFlight<T extends HTMLElement>(name: string) {
  const flights = useContext(FlightContext);
  const motionOK = useMotionOK();
  const ref = useRef<T>(null);
  const x = useMotionValue(0);
  const y = useMotionValue(0);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return undefined;
    const from = flights.take(name);
    if (from && motionOK) {
      const now = centreOf(el);
      x.set(from.x - (now.x - x.get()));
      y.set(from.y - (now.y - y.get()));
      animate(x, 0, SPRING.settle);
      animate(y, 0, SPRING.settle);
    }
    return () => {
      // Koda's hand may have put it down somewhere else already.
      if (el.style.visibility === "hidden") return;
      const { x: cx, y: cy } = centreOf(el);
      flights.note(name, cx, cy);
    };
    // Only as it appears; a later change of place is a new element.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return { ref, x, y };
}

/** A small copy landing in its place, from wherever the big one was let go. */
export const Landed: React.FC<{ name: string; from?: number; children: React.ReactNode }> = ({ name, from = 2, children }) => {
  const { ref, x, y } = useFlight<HTMLSpanElement>(name);
  return (
    <motion.span ref={ref} style={{ x, y }} initial={{ scale: from }} animate={{ scale: 1 }} transition={SPRING.settle} className="relative z-30 block">
      {children}
    </motion.span>
  );
};
