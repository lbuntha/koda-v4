import type { ReactNode } from "react";

/**
 * The one line for small status chips under a place's header: who is online on
 * the left, the time of day or a holiday on the right. The two sides share the
 * width, so a long line wraps in its own half and never covers the other. Leave
 * it out while Koda speaks in a bubble at the top: the bubble needs the room.
 */
export function GlassStatusRow({ left, right }: { left?: ReactNode; right?: ReactNode }) {
  if (!left && !right) return null;
  return (
    <div className="pointer-events-none absolute inset-x-3 z-20 flex items-start justify-between gap-2"
      style={{ top: "calc(4rem + env(safe-area-inset-top))" }}>
      <div data-world-hud className="pointer-events-auto max-w-[55%] shrink-0 empty:hidden">{left}</div>
      <div data-world-hud className="pointer-events-auto ml-auto flex min-w-0 flex-col items-end gap-2 empty:hidden">{right}</div>
    </div>
  );
}
