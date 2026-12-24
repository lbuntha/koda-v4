import { useEffect, useRef, useState, type ReactNode } from "react";
import { ChevronDown, X } from "lucide-react";
import { GLASS_CLOSE } from "./glass";
import { FloatingButton } from "./GlassMenu";

/** Lets a child fold the card to one round button, and open it again. */
export interface DockFold {
  /** Remembered on this device under this name. */
  id: string;
  icon: ReactNode;
  /** Read out for the round button ("Show the menu") and the fold button ("Hide the menu"). */
  openLabel: string;
  foldLabel: string;
  /** A rose dot on the round button: something new is waiting inside. */
  dot?: boolean;
}

const foldKey = (id: string) => `koda.dock.${id}`;
const wasFolded = (id?: string) => {
  try {
    return Boolean(id && localStorage.getItem(foldKey(id)) === "folded");
  } catch {
    return false;
  }
};

/**
 * The glass card that stays at the foot of a 3D place and changes with what the
 * child is doing (the main choices, a room, a colour). Unlike GlassPanel it is
 * part of the place, not a pop-up over it; with `onClose` it gets a title bar
 * and a cross. `onCover` tells the scene how much of the stage's foot the card
 * hides (0 to 1), so a camera can keep what matters above it. `fold`: the child
 * can shrink it to a round button in the corner; the choice is kept. `above`: a
 * small button that stands on top of the card, or of the round button.
 */
export function GlassDock({ label, title, onClose, closeLabel, onCover, fold, above, children }: {
  /** What the card is, for a screen reader (the title when there is one). */
  label: string;
  title?: ReactNode;
  onClose?(): void;
  closeLabel?: string;
  onCover?(part: number): void;
  fold?: DockFold;
  above?: ReactNode;
  children: ReactNode;
}) {
  const card = useRef<HTMLElement>(null);
  const foldId = fold?.id;
  const [shut, setShut] = useState(() => wasFolded(foldId));
  const folded = Boolean(fold) && shut;
  /** Tapped just now: the other button takes the keyboard's place. */
  const moved = useRef(false);
  const setFolded = (next: boolean) => {
    moved.current = true;
    setShut(next);
    try {
      localStorage.setItem(foldKey(foldId!), next ? "folded" : "open");
    } catch {
      /* Not kept: it still folds now. */
    }
  };
  const corner = useRef<HTMLDivElement>(null);
  const [tall, setTall] = useState(0);
  useEffect(() => {
    if (!moved.current) return;
    moved.current = false;
    (folded ? corner.current?.querySelector("button") : card.current?.querySelector<HTMLElement>("[data-fold]"))?.focus({ preventScroll: true });
  }, [folded]);
  const tell = useRef(onCover);
  tell.current = onCover;
  useEffect(() => {
    /* Folded, the picture has nearly the whole stage. */
    if (folded) return tell.current?.(0.12);
    const el = card.current;
    if (!el) return;
    const measure = () => {
      setTall(el.offsetHeight);
      const stage = el.offsetParent?.clientHeight ?? 0;
      if (stage) tell.current?.(Math.max(0, stage - el.offsetTop) / stage);
    };
    measure();
    if (typeof ResizeObserver === "undefined") return;
    const watch = new ResizeObserver(measure);
    watch.observe(el);
    if (el.offsetParent) watch.observe(el.offsetParent);
    return () => watch.disconnect();
  }, [folded]);
  useEffect(() => {
    if (!onClose) return;
    const close = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", close);
    return () => window.removeEventListener("keydown", close);
  }, [onClose]);
  const onTop = above && (
    <div data-world-hud className={`pointer-events-none absolute inset-x-3 z-10 mx-auto flex justify-end ${folded ? "" : "max-w-md"}`} style={{ bottom: `calc(${folded ? "4.75rem" : `${tall}px + 1.25rem`} + env(safe-area-inset-bottom))` }}>
      <span className="pointer-events-auto">{above}</span>
    </div>
  );
  if (folded && fold) {
    return (
      <>{onTop}
      <div ref={corner} data-world-hud className="koda-thought absolute right-3 z-10" style={{ bottom: "calc(0.75rem + env(safe-area-inset-bottom))" }}>
        <FloatingButton glass label={fold.openLabel} icon={fold.icon} open={false} onClick={() => setFolded(false)} />
        {fold.dot && <span aria-hidden className="pointer-events-none absolute right-0 top-0 size-4 rounded-full bg-rose-500 ring-2 ring-white" />}
      </div>
      </>
    );
  }
  return (
    <>{onTop}
    <section ref={card} data-world-hud aria-label={label}
      className="koda-thought koda-glass absolute inset-x-3 z-10 mx-auto max-h-[58%] max-w-md overflow-y-auto rounded-[1.75rem] p-2.5 sm:p-3"
      style={{ bottom: "calc(0.75rem + env(safe-area-inset-bottom))" }}>
      {(title || onClose) && (
        <div className="mb-2 flex min-h-9 items-center justify-between gap-2 pl-1">
          <h2 className="min-w-0 text-lg font-black leading-tight text-ink">{title}</h2>
          {onClose && (
            <button type="button" aria-label={closeLabel} onClick={onClose} className={GLASS_CLOSE}><X className="size-5" aria-hidden /></button>
          )}
        </div>
      )}
      {fold && (
        <button type="button" data-fold aria-label={fold.foldLabel} title={fold.foldLabel} onClick={() => setFolded(true)} className={`${GLASS_CLOSE} koda-glass-chip absolute right-2.5 top-2.5 z-10 !size-11`}>
          <ChevronDown className="size-5" aria-hidden />
        </button>
      )}
      {children}
    </section>
    </>
  );
}
