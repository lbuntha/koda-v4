import type { ReactNode } from "react";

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
export function GlassBubble({ title, actions = [], children, leaving = false, top = "14%" }: {
  title: ReactNode;
  actions?: BubbleAction[];
  children?: ReactNode;
  leaving?: boolean;
  /** How far down the stage the bubble sits (Koda stands below it). */
  top?: string;
}) {
  const pop = leaving ? "koda-pop-out" : "koda-thought";
  return (
    <div aria-hidden={leaving || undefined} className="pointer-events-none absolute inset-x-0 z-20 flex flex-col items-center px-6" style={{ top }}>
      <section role="dialog" aria-label={typeof title === "string" ? title : undefined} className={`${pop} koda-glass pointer-events-auto w-full max-w-xs rounded-[2rem] px-4 py-3 text-center`}>
        <h2 className="text-lg font-black leading-snug text-ink">{title}</h2>
        {children}
        {actions.length > 0 && (
          <div className="mt-3 flex justify-center gap-2">
            {actions.map((action) => (
              <button key={action.label} type="button" disabled={action.disabled} onClick={action.onClick}
                className={`min-h-11 rounded-full px-5 text-sm font-bold transition active:scale-95 disabled:opacity-50 ${action.primary ? "bg-violet-700 text-white shadow-md" : "koda-glass-chip text-slate-800"}`}>
                {action.label}
              </button>
            ))}
          </div>
        )}
      </section>
      <span aria-hidden className={`${pop} koda-glass mt-1.5 block size-4 rounded-full`} style={{ animationDelay: "40ms" }} />
      <span aria-hidden className={`${pop} koda-glass mt-1 block size-2.5 rounded-full`} style={{ animationDelay: "80ms" }} />
    </div>
  );
}
