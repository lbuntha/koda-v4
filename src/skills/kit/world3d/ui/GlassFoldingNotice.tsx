import { useEffect, useState, type ReactNode } from "react";

/** Shown in words this long, then only its picture stays. */
export const FOLD_AFTER = 7000;
/** Said in words again after this long. */
const SAY_AGAIN = 10 * 60_000;
const saidAt = new Map<string, number>();

/**
 * A quiet line that makes room for the scene: it says its words for a few
 * seconds, then folds to a small round picture. A tap says it again. `id` lets
 * a panel cover it and close again, or the child walk from Home to the City,
 * without the same words starting over each time.
 */
export function GlassFoldingNotice({ id, icon, text }: { id: string; icon: ReactNode; text: string }) {
  const [open, setOpen] = useState(() => Date.now() - (saidAt.get(id) ?? -Infinity) > SAY_AGAIN);
  useEffect(() => {
    if (!open) return;
    const timer = setTimeout(() => {
      saidAt.set(id, Date.now());
      setOpen(false);
    }, FOLD_AFTER);
    return () => clearTimeout(timer);
  }, [open, id]);
  return (
    <button type="button" aria-label={text} aria-expanded={open} onClick={() => setOpen(!open)}
      className={`koda-glass koda-press flex min-h-10 min-w-10 items-center justify-center gap-1.5 text-left text-[13px] font-semibold text-slate-800 [overflow-wrap:anywhere] ${open ? "koda-thought rounded-2xl px-3 py-1.5" : "rounded-full"}`}>
      <span aria-hidden className="grid shrink-0 place-items-center text-violet-700 [&>svg]:size-4">{icon}</span>
      {open && <span className="min-w-0">{text}</span>}
    </button>
  );
}
