import React from "react";
import { motion } from "motion/react";
import { SPRING, idleFloat } from "../../kit";
import { UIArtIcon } from "../../../components/ui/UIArtIcon";
import type { SvgAssetId } from "../../../assets/svg/ids";
import { itemArt, type ItemId } from "../internal/items";
import { money, type Currency } from "../internal/money";

/**
 * The pieces every Market Day screen is built from: a note, an item with its
 * price tag, the stall scene. Drawn in code so notes stay crisp at any size and
 * their amounts are real text a screen reader can read.
 */

/** One colour per riel note; dollars are greens, as real dollars are. No yellow. */
const RIEL: Record<number, string> = {
  1: "bg-sky-600",
  5: "bg-orange-600",
  10: "bg-indigo-600",
  20: "bg-[#8A5A3B]",
  50: "bg-teal-700",
  100: "bg-pink-700",
};
const DOLLAR: Record<number, string> = {
  1: "bg-emerald-600",
  5: "bg-emerald-700",
  10: "bg-teal-600",
  20: "bg-green-700",
  50: "bg-emerald-800",
  100: "bg-teal-800",
};

export const noteColour = (steps: number, c: Currency): string => (c === "KHR" ? RIEL : DOLLAR)[steps] ?? "bg-slate-600";

const SIZE = {
  sm: "h-7 min-w-14 px-1.5 text-[11px]",
  md: "h-10 min-w-[4.5rem] px-2 text-sm",
  lg: "h-14 min-w-24 px-3 text-lg",
} as const;

/** A banknote: a colour block, a white inset frame, the amount large. Not a real note's design. */
export const NoteFace: React.FC<{ steps: number; currency: Currency; size?: keyof typeof SIZE; className?: string }> = ({
  steps,
  currency,
  size = "md",
  className = "",
}) => (
  <span
    className={`relative inline-flex select-none items-center justify-center rounded-lg font-black tabular-nums text-white shadow-sm ring-2 ring-inset ring-white/60 ${noteColour(steps, currency)} ${SIZE[size]} ${className}`}
  >
    <span aria-hidden="true" className="pointer-events-none absolute inset-1 rounded-md border border-white/25" />
    <span className="relative">{money(steps, currency)}</span>
  </span>
);

/** A market item drawn from the skill's art, floating gently when allowed. */
export const ItemPicture: React.FC<{ item: ItemId; size?: number; float?: boolean; index?: number }> = ({
  item,
  size = 72,
  float = false,
  index = 0,
}) => (
  <motion.span className="inline-flex" style={{ width: size, height: size }} {...idleFloat(index, float)}>
    <UIArtIcon id={itemArt(item) as SvgAssetId} className="h-full w-full" />
  </motion.span>
);

/** A price tag on a string. */
export const PriceTag: React.FC<{ text: string; className?: string }> = ({ text, className = "" }) => (
  <span className={`inline-flex items-center rounded-full bg-slate-900 px-2.5 py-0.5 text-sm font-black tabular-nums text-white dark:bg-white dark:text-slate-900 ${className}`}>
    {text}
  </span>
);

/** The stall: a striped awning over a sky-to-grass card. Only the play area — the kit draws the rest. */
export const Stall: React.FC<{ children: React.ReactNode; motionOK: boolean; className?: string }> = ({ children, motionOK, className = "" }) => (
  <div className={`relative w-full overflow-hidden rounded-3xl border border-line bg-gradient-to-b from-sky-50 to-emerald-50 dark:from-slate-900 dark:to-emerald-950/40 ${className}`}>
    <motion.div
      aria-hidden="true"
      initial={motionOK ? { y: -18, opacity: 0 } : false}
      animate={{ y: 0, opacity: 1 }}
      transition={SPRING.enter}
      className="h-4 w-full bg-[repeating-linear-gradient(90deg,#f43f5e_0_24px,#ffffff_24px_48px)] dark:bg-[repeating-linear-gradient(90deg,#be123c_0_24px,#1e293b_24px_48px)]"
      style={{ maskImage: "radial-gradient(circle at 12px 100%, transparent 6px, black 6.5px)", maskSize: "24px 100%", WebkitMaskImage: "radial-gradient(circle at 12px 100%, transparent 6px, black 6.5px)", WebkitMaskSize: "24px 100%" }}
    />
    <div className="flex flex-col items-center gap-3 px-3 pb-4 pt-3">{children}</div>
  </div>
);
