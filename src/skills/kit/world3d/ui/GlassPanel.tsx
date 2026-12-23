import { X } from "lucide-react";
import { useEffect, useId, useRef, type ReactNode } from "react";
import { GLASS_CLOSE } from "./glass";
import type { Verdict } from "./GlassVerdict";

/* Right: a happy hop. Wrong: a small, soft shake (never a buzz). Done: a bigger hop. */
const MOVES: Record<Verdict["mood"], { frames: Keyframe[]; ms: number }> = {
  right: { ms: 520, frames: [{ transform: "none" }, { transform: "translateY(-10px) scale(1.02)" }, { transform: "translateY(2px) scale(0.995)" }, { transform: "none" }] },
  wrong: { ms: 460, frames: [0, -7, 6, -4, 2, 0].map((x) => ({ transform: `translateX(${x}px)` })) },
  done: { ms: 700, frames: [{ transform: "none" }, { transform: "translateY(-16px) scale(1.04)" }, { transform: "translateY(3px) scale(0.99)" }, { transform: "translateY(-5px)" }, { transform: "none" }] },
};

/**
 * A frosted-glass pop-up over the 3D world, near the foot of the scene: a
 * title, a close button and anything inside (a plan, a wardrobe, a timer).
 * Never a full-width sheet: the world and Koda stay in view round it. Pops in;
 * `leaving` plays it out (see usePresence). Escape closes. `verdict`: the card
 * hops or shakes with the last answer (see GlassVerdict), still for reduced motion.
 */
export function GlassPanel({ title, closeLabel, onClose, leaving = false, verdict, children }: {
  title: ReactNode;
  closeLabel: string;
  onClose(): void;
  leaving?: boolean;
  verdict?: Verdict | null;
  children?: ReactNode;
}) {
  const id = useId();
  const card = useRef<HTMLElement>(null);
  const mood = verdict?.mood, turn = verdict?.n;
  useEffect(() => {
    if (!mood || window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return;
    const { frames, ms } = MOVES[mood];
    const move = card.current?.animate?.(frames, { duration: ms, easing: "ease-out" });
    return () => move?.cancel();
  }, [mood, turn]);
  useEffect(() => {
    if (leaving) return;
    const close = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", close);
    return () => window.removeEventListener("keydown", close);
  }, [onClose, leaving]);
  return (
    <section ref={card} data-world-hud aria-hidden={leaving || undefined} aria-labelledby={id}
      className={`${leaving ? "koda-pop-out" : "koda-thought"} koda-glass koda-screen-panel absolute inset-x-3 z-10 mx-auto max-h-[58%] max-w-md overflow-y-auto rounded-[1.75rem] p-3.5 outline-4 transition-[outline-color] duration-300 md:max-w-lg ${mood === "wrong" ? "outline-violet-400/80" : mood ? "outline-emerald-400/80" : "outline-transparent"}`}
      style={{ bottom: "calc(0.75rem + env(safe-area-inset-bottom))" }}>
      <div className="mb-2.5 flex items-center justify-between gap-2 pl-1">
        <h2 id={id} className="text-base font-black text-ink">{title}</h2>
        <button type="button" aria-label={closeLabel} onClick={onClose} className={GLASS_CLOSE}>
          <X className="size-5" aria-hidden />
        </button>
      </div>
      {children}
    </section>
  );
}
