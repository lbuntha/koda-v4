import React from "react";
import { motion, useReducedMotion, useSpring, useTransform } from "motion/react";

import { useDraggable, type Draggable } from "../lib/useDraggable";
import { useT } from "../lib/i18n";
import { useBuddyIdle } from "./useBuddyIdle";
import { MyKodaFace } from "./MyKodaFace";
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
  plainView?: boolean;
  size?: number;
  state?: MascotState;
  /** Placement. Where it *starts*; the drag takes it from there. */
  className?: string;
}

type AnimatedBuddyProps = Pick<Draggable<HTMLButtonElement>, "centreX" | "centreY"> & {
  state: MascotState;
  size: number;
};

function AnimatedBuddy({ state, size, centreX, centreY }: AnimatedBuddyProps) {
  const avatar = useKodaAvatar();
  // Only the animated character turns towards the centre of the screen.
  const facing = useTransform<number, number>(centreX, (x) => x > window.innerWidth / 2 ? -1 : 1);
  const tilt = useTransform(centreY, (y) => Math.max(-1, Math.min(1, 1 - 2 * y / window.innerHeight)) * 12);
  const still = useReducedMotion();
  const facingSmooth = useSpring(facing, { stiffness: 260, damping: 24, mass: 0.6 });
  const tiltSmooth = useSpring(tilt, { stiffness: 150, damping: 20, mass: 0.7 });
  return (
    <motion.div
      className="pointer-events-none"
      style={still ? { scaleX: facing, rotate: tilt } : { scaleX: facingSmooth, rotate: tiltSmooth }}
    >
      <KodaVoiceAvatar avatar={avatar} state={state} size={size} />
    </motion.div>
  );
}

/** Both views share the drag gesture, saved position and tap target. */
export const KodaBuddy: React.FC<KodaBuddyProps> = ({
  onPress,
  label = "Ask Koda",
  storageKey,
  plainView = false,
  size = 64,
  state = "idle",
  className = "",
}) => {
  const { centreX, centreY, wasDragged, dragProps } = useDraggable<HTMLButtonElement>({
    storageKey,
  });

  const { t } = useT();
  const { peek, restore } = useBuddyIdle(dragProps.ref, plainView && state === "idle");
  const vertical = peek?.edge === "left" || peek?.edge === "right";

  return (
    <>
      {peek && (
        <button
          type="button"
          aria-label={t("app.kodaAvatar.restore")}
          className="fixed z-40 grid place-items-center overflow-hidden focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-violet-500"
          style={{
            [peek.edge]: 0,
            ...(vertical
              ? { top: peek.position, transform: "translateY(-50%)", width: 44, height: size }
              : { left: peek.position, transform: "translateX(-50%)", width: size, height: 44 }),
          }}
          onClick={(event) => {
            restore();
            if (event.detail === 0) requestAnimationFrame(() => dragProps.ref.current?.focus());
          }}
        >
          <span className="absolute" style={{ [peek.edge]: -size / 2, width: size, height: size }}>
            <MyKodaFace size={size} />
          </span>
        </button>
      )}
      <motion.button
        {...dragProps}
        type="button"
        style={{ ...dragProps.style, visibility: peek ? "hidden" : "visible" }}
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
        {plainView ? (
          <MyKodaFace size={size} />
        ) : (
          <AnimatedBuddy state={state} size={size} centreX={centreX} centreY={centreY} />
        )}
      </motion.button>
    </>
  );
};
