import React from "react";
import { ChevronDown } from "lucide-react";

/**
 * A card that opens on a tap: the heading always says enough to decide whether
 * to open it. Native `<details>`, so the keyboard and screen readers know it.
 * `lazy` leaves the body out until the first opening, for a body that loads data.
 */
export const UIDisclosure: React.FC<{
  heading: React.ReactNode;
  children: React.ReactNode;
  lazy?: boolean;
  defaultOpen?: boolean;
  className?: string;
}> = ({ heading, children, lazy = false, defaultOpen = false, className = "" }) => {
  const [opened, setOpened] = React.useState(!lazy || defaultOpen);
  // Opened once by hand: a controlled `open` would fight the reader's own taps.
  const started = React.useRef(false);
  return (
    <details
      ref={(el) => { if (el && defaultOpen && !started.current) { started.current = true; el.open = true; } }}
      className={`group/fold rounded-2xl border border-line bg-surface ${className}`}
      onToggle={(event) => event.currentTarget.open && setOpened(true)}
    >
      <summary className="flex min-h-12 cursor-pointer list-none items-center gap-3 rounded-2xl p-3 transition hover:bg-surface-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 [&::-webkit-details-marker]:hidden">
        <span className="min-w-0 flex-1">{heading}</span>
        <ChevronDown aria-hidden className="h-5 w-5 shrink-0 text-muted transition-transform group-open/fold:rotate-180 motion-reduce:transition-none" />
      </summary>
      {opened && children}
    </details>
  );
};
