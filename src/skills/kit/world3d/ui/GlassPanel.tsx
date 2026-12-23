import { X } from "lucide-react";
import { useEffect, useId, useRef, type ReactNode } from "react";
import { GLASS_CLOSE, GLASS_TINT, type GlassTint } from "./glass";
import { useReactionMove, type AnswerResult } from "../../../../components/ui/UIAnswerReaction";

/**
 * A frosted-glass pop-up over the 3D world, near the foot of the scene: a
 * title, a close button and anything inside (a plan, a wardrobe, a timer).
 * Never a full-width sheet: the world and Koda stay in view round it. Pops in;
 * `leaving` plays it out (see usePresence). Escape closes. `reaction`: the card
 * hops or shakes with the last answer (see useAnswerReaction). `badge`: a
 * picture of what it is beside the title, on the menu's stronger glass, for a
 * short message or a few big choices.
 */
export function GlassPanel({ title, closeLabel, onClose, leaving = false, reaction, badge, children }: {
  title: ReactNode;
  closeLabel: string;
  onClose(): void;
  leaving?: boolean;
  reaction?: AnswerResult | null;
  badge?: { icon: ReactNode; tint: GlassTint };
  children?: ReactNode;
}) {
  const id = useId();
  const card = useRef<HTMLElement>(null);
  const edge = useReactionMove(card, reaction);
  useEffect(() => {
    if (leaving) return;
    const close = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", close);
    return () => window.removeEventListener("keydown", close);
  }, [onClose, leaving]);
  return (
    <section ref={card} data-world-hud aria-hidden={leaving || undefined} aria-labelledby={id}
      className={`${leaving ? "koda-pop-out" : "koda-thought"} koda-screen-panel absolute inset-x-3 z-10 mx-auto max-h-[58%] max-w-md overflow-y-auto rounded-[1.75rem] ${badge ? "koda-glass-strong p-4" : "koda-glass p-3.5"} outline-4 transition-[outline-color] duration-300 md:max-w-lg ${edge}`}
      style={{ bottom: "calc(0.75rem + env(safe-area-inset-bottom))" }}>
      <div className={`flex items-center justify-between gap-2 ${badge ? "mb-3" : "mb-2.5 pl-1"}`}>
        <div className="flex min-w-0 items-center gap-3">
          {badge && <span aria-hidden className={`grid size-11 shrink-0 place-items-center rounded-2xl ${GLASS_TINT[badge.tint]}`}>{badge.icon}</span>}
          <h2 id={id} className={`min-w-0 font-black text-ink ${badge ? "text-lg leading-tight" : "text-base"}`}>{title}</h2>
        </div>
        <button type="button" aria-label={closeLabel} onClick={onClose} className={GLASS_CLOSE}>
          <X className="size-5" aria-hidden />
        </button>
      </div>
      {children}
    </section>
  );
}
