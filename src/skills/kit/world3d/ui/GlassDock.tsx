import { useEffect, useRef, type ReactNode } from "react";
import { X } from "lucide-react";
import { GLASS_CLOSE } from "./glass";

/**
 * The glass card that stays at the foot of a 3D place and changes with what the
 * child is doing (the main choices, a room, a colour). Unlike GlassPanel it is
 * part of the place, not a pop-up over it; with `onClose` it gets a title bar
 * and a cross. `onCover` tells the scene how much of the stage's foot the card
 * hides (0 to 1), so a camera can keep what matters above it.
 */
export function GlassDock({ label, title, onClose, closeLabel, onCover, children }: {
  /** What the card is, for a screen reader (the title when there is one). */
  label: string;
  title?: ReactNode;
  onClose?(): void;
  closeLabel?: string;
  onCover?(part: number): void;
  children: ReactNode;
}) {
  const card = useRef<HTMLElement>(null);
  const tell = useRef(onCover);
  tell.current = onCover;
  useEffect(() => {
    const el = card.current;
    if (!el) return;
    const measure = () => {
      const stage = el.offsetParent?.clientHeight ?? 0;
      if (stage) tell.current?.(Math.max(0, stage - el.offsetTop) / stage);
    };
    measure();
    if (typeof ResizeObserver === "undefined") return;
    const watch = new ResizeObserver(measure);
    watch.observe(el);
    if (el.offsetParent) watch.observe(el.offsetParent);
    return () => watch.disconnect();
  }, []);
  useEffect(() => {
    if (!onClose) return;
    const close = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", close);
    return () => window.removeEventListener("keydown", close);
  }, [onClose]);
  return (
    <section ref={card} data-world-hud aria-label={label}
      className="koda-glass-strong absolute inset-x-3 z-10 mx-auto max-h-[58%] max-w-md overflow-y-auto rounded-[1.75rem] p-3"
      style={{ bottom: "calc(0.75rem + env(safe-area-inset-bottom))" }}>
      {(title || onClose) && (
        <div className="mb-2 flex min-h-9 items-center justify-between gap-2 pl-1">
          <h2 className="min-w-0 text-lg font-black leading-tight text-ink">{title}</h2>
          {onClose && (
            <button type="button" aria-label={closeLabel} onClick={onClose} className={GLASS_CLOSE}><X className="size-5" aria-hidden /></button>
          )}
        </div>
      )}
      {children}
    </section>
  );
}
