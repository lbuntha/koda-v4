import { useEffect, useState, type ReactNode } from "react";

/** Long enough to read two or three words. */
const FLASH_MS = 2600;

/**
 * A round glass icon button that says its name for a moment, when it appears and
 * whenever it changes, then folds to the icon so the world stays in view. The
 * name is always there for a screen reader.
 */
export function GlassFlashButton({ icon, label, pressed, onClick }: { icon: ReactNode; label: string; pressed?: boolean; onClick(): void }) {
  const [said, setSaid] = useState<string | null>(null);
  useEffect(() => {
    const timer = setTimeout(() => setSaid(label), FLASH_MS);
    return () => clearTimeout(timer);
  }, [label]);
  const open = said !== label;
  return (
    <button type="button" aria-label={label} title={label} aria-pressed={pressed} onClick={onClick}
      className="koda-glass koda-press inline-flex h-12 min-w-12 items-center justify-center rounded-full px-3 text-sm font-bold text-slate-900 focus-visible:outline-2 focus-visible:outline-violet-600">
      <span aria-hidden className="grid place-items-center [&>svg]:size-5">{icon}</span>
      <span aria-hidden data-open={open} className={`grid overflow-hidden whitespace-nowrap transition-[grid-template-columns,opacity,margin] duration-500 ease-out motion-reduce:transition-none ${open ? "ml-2 grid-cols-[1fr] opacity-100" : "ml-0 grid-cols-[0fr] opacity-0"}`}>
        <span className="min-w-0 overflow-hidden">{label}</span>
      </span>
    </button>
  );
}
