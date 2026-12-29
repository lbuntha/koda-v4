import React from "react";
import { motion } from "motion/react";
import { Check } from "lucide-react";
import { SPRING, useMotionOK } from "../../kit";
import { tx } from "../internal/i18n";

interface PressProps {
  /** Its `data-early` name, so the hand can find it. */
  name: string;
  label?: string;
  /** For a button that stays on. */
  pressed?: boolean;
  onClick(): void;
  disabled?: boolean;
  shaking?: string | null;
  className?: string;
  children: React.ReactNode;
}

/** A big button that gives under the finger and shakes when it was wrong. */
export const Press: React.FC<PressProps> = ({ name, label, pressed, onClick, disabled, shaking, className = "", children }) => {
  const motionOK = useMotionOK();
  const shakes = shaking === name && motionOK;
  return (
    <motion.button type="button" data-early={name} aria-label={label} aria-pressed={pressed} onClick={onClick} disabled={disabled}
      whileTap={{ scale: 0.94 }} animate={shakes ? { rotate: [0, -4, 4, -3, 3, 0] } : { rotate: 0 }} transition={shakes ? { duration: 0.5 } : SPRING.settle}
      className={`min-h-12 touch-manipulation rounded-2xl focus:outline-none focus-visible:ring-4 focus-visible:ring-violet-600 ${className}`}>
      {children}
    </motion.button>
  );
};

export const QUIET = "border-2 border-line bg-surface text-ink disabled:opacity-40";

export const CheckButton: React.FC<Pick<PressProps, "onClick" | "disabled" | "shaking">> = (props) => (
  <Press name="check" {...props} className="flex min-h-14 flex-1 items-center justify-center gap-2 bg-emerald-700 px-5 text-lg font-bold text-white disabled:opacity-40">
    <Check size={26} strokeWidth={3.5} aria-hidden="true" />{tx("check")}
  </Press>
);
