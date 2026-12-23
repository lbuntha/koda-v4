import { bubbleRoom } from "./glass";
import { X } from "lucide-react";
import React, { useEffect, type ReactNode } from "react";
import { GLASS_CLOSE } from "./glass";

export interface BubbleChoice<I extends string = string> {
  id: I;
  label: string;
  /** A dot of colour beside the name (e.g. the building's roof). */
  color?: string;
  /** A small second line (e.g. "Opening soon"). */
  note?: string;
  /** Greyed (still tappable: the page decides what happens). */
  muted?: boolean;
}

/**
 * Koda is thinking: a frosted-glass thought bubble over Koda's head with
 * choices inside as chips, little circles trailing down to Koda. Chips arrive
 * one after another; `leaving` plays it out (see usePresence). Escape closes.
 */
export function ChoiceBubble<I extends string>({ title, choices, current, onPick, onClose, closeLabel, footer, leaving = false, columns = 3, bottom }: {
  title: string;
  choices: readonly BubbleChoice<I>[];
  current?: I | null;
  onPick(id: I): void;
  onClose(): void;
  closeLabel: string;
  footer?: ReactNode;
  leaving?: boolean;
  columns?: 2 | 3;
  /** Instead of under the top bar: how far up from the stage's bottom the trail ends (just over Koda's head). */
  bottom?: string;
}) {
  useEffect(() => {
    const close = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", close);
    return () => window.removeEventListener("keydown", close);
  }, [onClose]);
  const pop = leaving ? "koda-pop-out" : "koda-thought";
  return (
    <div aria-hidden={leaving || undefined} className="pointer-events-none koda-bubble-frame absolute inset-x-0 z-20 flex flex-col items-center px-3" style={bottom ? { bottom, maxHeight: bubbleRoom(bottom) } : { top: "calc(3.75rem + env(safe-area-inset-top))" }}>
      <section data-world-hud role="dialog" aria-label={title} className={`${pop} koda-glass pointer-events-auto relative w-full max-w-md rounded-[1.75rem] p-2.5`}>
        <div className="mb-2 flex items-center justify-between gap-2 pl-1">
          <h2 className="text-base font-black text-ink">{title}</h2>
          <button type="button" aria-label={closeLabel} onClick={onClose} className={GLASS_CLOSE}>
            <X className="size-5" aria-hidden />
          </button>
        </div>
        <ul role="menu" aria-label={title} className={`grid max-h-[36vh] gap-1 overflow-y-auto ${columns === 3 ? "grid-cols-3" : "grid-cols-2"}`}>
          {choices.map((choice, i) => (
            <li key={choice.id} role="none" className="koda-item-in" style={{ "--i": i } as React.CSSProperties}>
              <button type="button" role="menuitem" onClick={() => onPick(choice.id)}
                className={`koda-press flex min-h-11 w-full items-center gap-1.5 rounded-2xl px-2 py-1 text-left text-[13px] font-bold leading-tight ${current === choice.id ? "bg-violet-700 text-white" : choice.muted ? "koda-glass-chip text-slate-500" : "koda-glass-chip text-slate-900 active:bg-white/80"}`}>
                {choice.color && <span aria-hidden className="size-2.5 shrink-0 rounded-full" style={{ background: choice.muted ? "#cbd5e1" : choice.color }} />}
                <span className="min-w-0">
                  {choice.label}
                  {choice.note && <span className="block text-[10px] font-semibold">{choice.note}</span>}
                </span>
              </button>
            </li>
          ))}
        </ul>
        {footer}
      </section>
      <span aria-hidden className={`${pop} koda-glass mt-1.5 block size-4 rounded-full`} style={{ animationDelay: "60ms" }} />
      <span aria-hidden className={`${pop} koda-glass mt-1 block size-2.5 rounded-full`} style={{ animationDelay: "120ms" }} />
    </div>
  );
}
