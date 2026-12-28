import React, { useRef } from "react";
import { motion } from "motion/react";
import { SPRING, useMotionOK } from "../motion";
import { TOGETHER_RING } from "../round/TogetherCue";
import { useFlight } from "./flight";

/** Small fingers land near a place, not on it: this far outside still counts. */
const REACH = 44;

/** The place under a finger: the `data-drop` element it is on, or the nearest one within reach. */
export function placeAt(root: ParentNode, x: number, y: number): string | null {
  let best: { name: string; away: number } | null = null;
  for (const el of root.querySelectorAll<HTMLElement>("[data-drop]")) {
    const r = el.getBoundingClientRect();
    const dx = Math.max(r.left - x, 0, x - r.right);
    const dy = Math.max(r.top - y, 0, y - r.bottom);
    const away = Math.hypot(dx, dy);
    if (away <= REACH && (!best || away < best.away)) best = { name: el.dataset.drop!, away };
  }
  return best?.name ?? null;
}

export interface DragPieceProps {
  /** Its `data-early` name, so the hand can find it. */
  name: string;
  /** This one picture on this question: what lets it glide when it changes place. */
  flight: string;
  /** Spoken by a screen reader. */
  label: string;
  /** Dropped on a place. A drop on nothing springs back and is not reported. */
  onDrop(place: string): void;
  /** Tapped instead of dragged: pick it up, then tap a place. */
  onPick(): void;
  /** Fires when a finger touches it, so the idle clock starts again. */
  onTouch?(): void;
  picked?: boolean;
  glowing?: boolean;
  /** A gentle shake after the wrong place. */
  wiggling?: boolean;
  disabled?: boolean;
  /** Hidden while Koda's hand carries its picture. */
  carried?: boolean;
  className?: string;
  children: React.ReactNode;
}

/** A big picture a small child can drag, or tap and then tap a place. */
export const DragPiece: React.FC<DragPieceProps> = ({
  name, flight, label, onDrop, onPick, onTouch, picked, glowing, wiggling, disabled, carried, className = "", children,
}) => {
  const motionOK = useMotionOK();
  const { ref, x, y } = useFlight<HTMLButtonElement>(flight);
  // A drag ends with a click on the same button; that click is not a tap.
  const dragged = useRef(false);
  return (
    <motion.button
      ref={ref}
      type="button"
      style={{ x, y, zIndex: 10, visibility: carried ? "hidden" : undefined }}
      aria-label={label}
      aria-pressed={picked}
      disabled={disabled}
      data-early={name}
      drag={!disabled}
      dragSnapToOrigin
      dragMomentum={false}
      dragElastic={1}
      dragTransition={{ bounceStiffness: 320, bounceDamping: 30 }}
      whileDrag={{ scale: 1.12, zIndex: 50 }}
      onPointerDown={() => { dragged.current = false; onTouch?.(); }}
      onDragStart={() => { dragged.current = true; }}
      onDragEnd={(_, info) => {
        const place = placeAt(document, info.point.x - window.scrollX, info.point.y - window.scrollY);
        if (place) onDrop(place);
      }}
      onClick={() => {
        if (dragged.current) dragged.current = false;
        else onPick();
      }}
      animate={wiggling && motionOK ? { rotate: [0, -8, 8, -6, 6, 0] } : { rotate: 0, scale: picked ? 1.1 : 1 }}
      transition={wiggling ? { duration: 0.5 } : SPRING.settle}
      className={`relative touch-none select-none rounded-3xl focus:outline-none focus-visible:ring-4 focus-visible:ring-violet-600 ${glowing || picked ? TOGETHER_RING : ""} ${className}`}
    >
      {children}
    </motion.button>
  );
};
