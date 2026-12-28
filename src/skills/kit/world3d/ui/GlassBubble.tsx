import { X } from "lucide-react";
import { bubbleRoom, GLASS_CLOSE, GLASS_PICTURE } from "./glass";
import type { ReactNode } from "react";
import { GlassButton } from "./GlassButton";

export interface BubbleAction {
  label: string;
  onClick(): void;
  /** The main choice (filled); others are plain. */
  primary?: boolean;
  /** The one thing this bubble is about: larger, and takes the width that is left. */
  big?: boolean;
  icon?: ReactNode;
  disabled?: boolean;
}

/**
 * Koda says something over its head, in a frosted-glass speech bubble with a
 * little trail down to Koda: "Go into Koda School?" with buttons. Nothing
 * covers the scene; the world shows through. Pops in; `leaving` plays it out
 * (see usePresence). `close` puts "Not now" in the corner as an X, so the real
 * choices stand alone; `beside` holds a different kind of way on, next to them. Needs the `koda-glass` / `koda-thought` styles.
 */
export function GlassBubble({ title, picture, actions = [], close, beside, children, leaving = false, top = "14%", bottom }: {
  title: ReactNode;
  /** What Koda is talking about, beside the words: for a child who cannot read yet. */
  picture?: ReactNode;
  actions?: BubbleAction[];
  close?: { label: string; onClick(): void };
  beside?: ReactNode;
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
      <section data-world-hud role="dialog" aria-label={typeof title === "string" ? title : undefined} className={`${pop} koda-glass pointer-events-auto relative w-full max-w-xs rounded-[2rem] px-4 py-3 text-center`}>
        {/* Room on both sides of the X, so the title stays in the middle. */}
        <div className={picture ? "flex items-center gap-3 text-left" : undefined}>
          {picture && <span aria-hidden className={`${GLASS_PICTURE} overflow-hidden [&_img]:max-h-full [&_img]:object-contain [&>svg]:size-10`}>{picture}</span>}
          <h2 className={`text-lg font-black leading-snug text-ink ${close ? (picture ? "pr-8" : "px-8") : ""} ${picture ? "min-w-0 flex-1" : ""}`}>{title}</h2>
        </div>
        {close && (
          <button type="button" aria-label={close.label} onClick={close.onClick} className={`${GLASS_CLOSE} absolute right-2 top-2`}>
            <X className="size-5" aria-hidden />
          </button>
        )}
        {children}
        {(actions.length > 0 || beside) && (
          <div className="mt-3 flex flex-wrap justify-center gap-2">
            {actions.map((action) => (
              <GlassButton key={action.label} primary={action.primary} big={action.big} className={action.big ? "flex-1" : ""} icon={action.icon} disabled={action.disabled} onClick={action.onClick}>
                {action.label}
              </GlassButton>
            ))}
            {beside}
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
