import { X } from "lucide-react";
import { useEffect, useId, type ReactNode } from "react";
import { GLASS_CLOSE } from "./glass";

/**
 * A frosted-glass pop-up over the 3D world, near the foot of the scene: a
 * title, a close button and anything inside (a plan, a wardrobe, a timer).
 * Never a full-width sheet: the world and Koda stay in view round it. Pops in;
 * `leaving` plays it out (see usePresence). Escape closes.
 */
export function GlassPanel({ title, closeLabel, onClose, leaving = false, children }: {
  title: ReactNode;
  closeLabel: string;
  onClose(): void;
  leaving?: boolean;
  children?: ReactNode;
}) {
  const id = useId();
  useEffect(() => {
    if (leaving) return;
    const close = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", close);
    return () => window.removeEventListener("keydown", close);
  }, [onClose, leaving]);
  return (
    <section aria-hidden={leaving || undefined} aria-labelledby={id}
      className={`${leaving ? "koda-pop-out" : "koda-thought"} koda-glass koda-screen-panel absolute inset-x-3 z-10 mx-auto max-h-[58%] max-w-md overflow-y-auto rounded-[1.75rem] p-3.5 md:max-w-lg`}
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
