import React, { useId } from "react";

/**
 * The three reward marks — XP, streak, coins — drawn as one set.
 *
 * Same 24×24 grid, same light: a top-to-bottom gradient, a darker rim so the
 * shape reads on any background, and a white shine at the top left. Only the
 * colours differ, so the three sit side by side in the toolbar as a family.
 * Crisp at 16px (unlike the art library's drawn flame, which smudges there).
 *
 * The coin is the only gold in Koda: gold is yellow, which reads badly as text
 * or on light fills, so it is used here alone, with a dark rim.
 */

export type RewardKind = "xp" | "streak" | "coins";

const PALETTE: Record<RewardKind, { top: string; bottom: string; rim: string }> = {
  xp: { top: "#A78BFA", bottom: "#4F46E5", rim: "#3730A3" },
  streak: { top: "#FB923C", bottom: "#E11D48", rim: "#9F1239" },
  coins: { top: "#FCD34D", bottom: "#D97706", rim: "#92400E" },
};

export interface UIRewardIconProps {
  kind: RewardKind;
  /** Pixels; defaults to 16 (the toolbar chip). */
  size?: number;
  className?: string;
}

export const UIRewardIcon: React.FC<UIRewardIconProps> = ({ kind, size = 16, className = "" }) => {
  const id = useId().replace(/:/g, "");
  const p = PALETTE[kind];
  const fill = `url(#rw-${id})`;
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" className={className} aria-hidden="true" focusable="false" data-reward={kind}>
      <defs>
        <linearGradient id={`rw-${id}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={p.top} />
          <stop offset="1" stopColor={p.bottom} />
        </linearGradient>
      </defs>
      {kind === "coins" && (
        <>
          <circle cx="12" cy="12" r="10" fill={fill} stroke={p.rim} strokeWidth="1.6" />
          <circle cx="12" cy="12" r="6.6" fill="none" stroke={p.rim} strokeWidth="1.2" opacity="0.55" />
          <path d="M12 8.2 13.2 10.8 16 11.1 13.9 13 14.5 15.8 12 14.4 9.5 15.8 10.1 13 8 11.1 10.8 10.8Z" fill={p.rim} opacity="0.7" />
          <path d="M6.2 8.6A7.2 7.2 0 0 1 10 5.3" fill="none" stroke="#fff" strokeWidth="1.6" strokeLinecap="round" opacity="0.75" />
        </>
      )}
      {kind === "streak" && (
        <>
          <path
            d="M12 2.2c.6 3 3 4.6 4.6 6.6A8 8 0 0 1 12 21.8 7.6 7.6 0 0 1 4.6 14c0-2.6 1.2-4.6 2.8-6 .2 1.8 1 3 2.2 3.6C9.4 8 10.4 4.6 12 2.2Z"
            fill={fill}
            stroke={p.rim}
            strokeWidth="1.5"
            strokeLinejoin="round"
          />
          <path d="M12 12.4c1.6 1.4 2.6 2.6 2.6 4.2a2.6 2.6 0 0 1-5.2 0c0-1.6 1.2-2.8 2.6-4.2Z" fill="#fff" opacity="0.55" />
          <path d="M8 9.6c-.8 1-1.3 2.1-1.4 3.3" fill="none" stroke="#fff" strokeWidth="1.4" strokeLinecap="round" opacity="0.7" />
        </>
      )}
      {kind === "xp" && (
        <>
          <path d="M13.6 1.8 4.2 13.4h6.4l-1.4 8.8 9.6-12h-6.6l1.4-8.4Z" fill={fill} stroke={p.rim} strokeWidth="1.5" strokeLinejoin="round" />
          <path d="M12.2 4.8 7.6 10.6" fill="none" stroke="#fff" strokeWidth="1.4" strokeLinecap="round" opacity="0.7" />
        </>
      )}
    </svg>
  );
};
