import React from "react";
import { motion, useReducedMotion, useSpring, useTransform } from "motion/react";

import { useDraggable } from "../lib/useDraggable";
import { KodaVoiceAvatar } from "./KodaVoiceAvatar";
import { useKodaAvatar } from "../lib/useKodaAvatar";
import type { MascotState } from "../lib/kodaFace";

export interface KodaBuddyProps {
  /** What a tap does. Never fired at the end of a drag. */
  onPress(): void;
  /** Read out, and shown on hover. */
  label?: string;
  /** Remember where it was left, under this `localStorage` key. */
  storageKey?: string;
  size?: number;
  state?: MascotState;
  /** Placement. Where it *starts*; the drag takes it from there. */
  className?: string;
}

/**
 * Koda as a character you can pick up and put somewhere.
 *
 * The behaviour is split in two on purpose. `useDraggable` owns the gesture,
 * the edges, the memory and telling a tap from a drag, and knows nothing about
 * Koda — anything else that should float and be moved uses the same hook. What
 * is here is only what makes it a *character*: the face, and which way it is
 * looking.
 *
 * Placement is the caller's, through `className`, because where a buddy starts
 * is a question about the screen it is on and not about the buddy.
 *
 * ### Which way it looks
 *
 * The drawn face is turned to its right — the eyes and mouth sit on that side
 * of the head — so parked bottom-left it already looks back into the page.
 * Carry it to the right edge and that same face is staring off the screen,
 * which reads as a character that has lost interest in the child.
 *
 * So it mirrors when it crosses the middle, and tips toward the centre line
 * vertically: near the top it looks down, near the bottom it looks up. The
 * horizontal half is a hard switch rather than a gradual turn, deliberately — a
 * head that rotates smoothly through a profile view is a head that spends most
 * of its time facing nowhere. The spring is what makes the switch read as
 * turning round rather than as a frame swap.
 *
 * Both are driven off the live offsets, so it turns *while* being carried
 * rather than settling into place afterwards.
 */
export const KodaBuddy: React.FC<KodaBuddyProps> = ({
  onPress,
  label = "Ask Koda",
  storageKey,
  size = 64,
  state = "idle",
  className = "",
}) => {
  const avatar = useKodaAvatar();
  const { centreX, centreY, wasDragged, dragProps } = useDraggable<HTMLButtonElement>({
    storageKey,
  });

  // Off the hook's live centre, not off `anchor` in React state: the latter is
  // zeros on the first render, and a transform reading it never recomputed when
  // the real measurement landed — so which way Koda looked depended on which
  // corner it happened to start in.
  const facing = useTransform<number, number>(centreX, (cx) =>
    // The drawn face looks to its *right* — the eyes and mouth sit on that side
    // of the head — so it is the right half of the screen that has to be
    // mirrored, or Koda stands in the corner staring off the edge. Worth
    // stating plainly because it is not visible from the markup: the face is a
    // generated image, and which way it points can only be seen by looking at
    // one.
    cx > window.innerWidth / 2 ? -1 : 1,
  );

  const tilt = useTransform(centreY, (cy) => {
    const fromMiddle = (cy - window.innerHeight / 2) / (window.innerHeight / 2);
    // Level through the middle, and clamped well short of a somersault.
    return Math.max(-1, Math.min(1, -fromMiddle)) * 12;
  });

  /* Springs so a flip has weight. Bypassed outright for anyone who asked their
     system for less movement — a character snapping between mirror images is
     exactly the kind of motion that preference is about. */
  const still = useReducedMotion() ?? false;
  const facingSmooth = useSpring(facing, { stiffness: 260, damping: 24, mass: 0.6 });
  const tiltSmooth = useSpring(tilt, { stiffness: 150, damping: 20, mass: 0.7 });

  return (
    <motion.button
      {...dragProps}
      whileDrag={{ scale: 1.08 }}
      whileHover={{ scale: 1.05 }}
      whileTap={{ scale: 0.95 }}
      onClick={(event) => {
        if (wasDragged()) {
          event.preventDefault();
          return;
        }
        onPress();
      }}
      title={`${label} — drag to move`}
      aria-label={label}
      className={[
        "grid place-items-center rounded-full cursor-grab active:cursor-grabbing",
        // The shadow is the whole affordance: it is what says the character is
        // above the page rather than printed on it.
        "drop-shadow-[0_6px_14px_rgba(15,23,42,0.28)]",
        "focus:outline-none focus-visible:ring-4 focus-visible:ring-indigo-300 focus-visible:ring-offset-2 focus-visible:ring-offset-surface",
        className,
      ].join(" ")}
    >
      <motion.div
        className="pointer-events-none"
        style={still ? { scaleX: facing, rotate: tilt } : { scaleX: facingSmooth, rotate: tiltSmooth }}
      >
        <KodaVoiceAvatar avatar={avatar} state={state} size={size} />
      </motion.div>
    </motion.button>
  );
};
