import type { ButtonHTMLAttributes, ReactNode } from "react";
import { GLASS_PRIMARY, GLASS_QUIET, GLASS_SECONDARY } from "./glass";

/**
 * A button for glass pop-ups in the 3D world: `primary` is the violet pill with
 * a shine, the rest are see-through, and `quiet` is text only (a choice that
 * should not compete with the main one). Use it inside GlassPanel, bubbles and bars.
 */
export function GlassButton({ primary = false, quiet = false, icon, wide = false, big = false, className = "", children, ...rest }: ButtonHTMLAttributes<HTMLButtonElement> & {
  primary?: boolean;
  /** Text only, no glass pill. */
  quiet?: boolean;
  icon?: ReactNode;
  /** Fill the width. */
  wide?: boolean;
  /** Taller, larger text (the one big action of a pop-up). */
  big?: boolean;
}) {
  return (
    <button type="button" {...rest} className={`${primary ? GLASS_PRIMARY : quiet ? GLASS_QUIET : GLASS_SECONDARY} ${wide ? "w-full" : ""} ${big ? "min-h-12 text-base font-black" : ""} ${className}`}>
      {primary && <span aria-hidden className="pointer-events-none absolute inset-x-3 top-0 h-1/2 rounded-full bg-gradient-to-b from-white/35 to-transparent" />}
      {icon && <span aria-hidden className={`relative grid place-items-center [&>svg]:size-4 ${primary ? "size-7 rounded-full bg-white/25" : ""}`}>{icon}</span>}
      <span className="relative min-w-0 [overflow-wrap:anywhere]">{children}</span>
    </button>
  );
}
