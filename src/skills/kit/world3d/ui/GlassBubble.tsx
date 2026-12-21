import { bubbleRoom } from "./glass";
import type { ReactNode } from "react";
import { GlassButton } from "./GlassButton";

export interface BubbleAction {
  label: string;
  onClick(): void;
  /** The main choice (filled); others are plain. */
  primary?: boolean;
  disabled?: boolean;
}

/**
 * Koda says something over its head, in a frosted-glass speech bubble with a
 * little trail down to Koda: "Go into Koda School?" with buttons. Nothing
 * covers the scene; the world shows through. Pops in; `leaving` plays it out
 * (see usePresence). Needs the `koda-glass` / `koda-thought` styles.
 */
export function GlassBubble({ title, actions = [], children, leaving = false, top = "14%", bottom }: {
  title: ReactNode;
  actions?: BubbleAction[];
  children?: ReactNode;
  leaving?: boolean;
  /** How far down the stage the bubble sits (Koda stands below it). */
  top?: string;
  /** Instead of `top`: how far up from the stage's bottom the trail ends (just over Koda's head). */
  bottom?: string;
}) {
  const pop = leaving ? "koda-pop-out" : "koda-thought";
  return (
    <div aria-hidden={leaving || undefined} className="pointer-events-none koda-bubble-frame absolute inset-x-0 z-20 flex flex-col items-center px-6" style={bottom ? { bottom, maxHeight: bubbleRoom(bottom) } : { top, maxHeight: `calc(100% - ${top} - env(safe-area-inset-bottom))` }}>
      <section role="dialog" aria-label={typeof title === "string" ? title : undefined} className={`${pop} koda-glass pointer-events-auto w-full max-w-xs rounded-[2rem] px-4 py-3 text-center`}>
        <h2 className="text-lg font-black leading-snug text-ink">{title}</h2>
        {children}
        {actions.length > 0 && (
          <div className="mt-3 flex flex-wrap justify-center gap-2">
            {actions.map((action) => (
              <GlassButton key={action.label} primary={action.primary} disabled={action.disabled} onClick={action.onClick}>
                {action.label}
              </GlassButton>
            ))}
          </div>
        )}
      </section>
      <BubbleTrail leaving={leaving} />
    </div>
  );
}

/** The two little glass dots from a bubble down to Koda's head, shared by every bubble. */
export function BubbleTrail({ leaving = false }: { leaving?: boolean }) {
  const pop = leaving ? "koda-pop-out" : "koda-thought";
  return (
    <>
      <span aria-hidden className={`${pop} koda-glass mt-1.5 block size-4 rounded-full`} style={{ animationDelay: "40ms" }} />
      <span aria-hidden className={`${pop} koda-glass mt-1 block size-2.5 rounded-full`} style={{ animationDelay: "80ms" }} />
    </>
  );
}
