/**
 * The bar at the foot of the scene while a child arranges a room: what to do
 * next ("Tap a piece", "Now tap a glowing place"), the things put away (tap
 * one to bring it back), "Put away" for the chosen piece when it may go, and
 * Done. Frosted glass, small, so Koda and the room stay in view. Labels come
 * from the page (any language).
 */
export function ArrangeBar({ hint, stored = [], storedLabel, chosen = null, onChoose, putAwayLabel, onPutAway, doneLabel, onDone, leaving = false }: {
  hint: string;
  /** Things the child has that are not in the room. */
  stored?: readonly { id: string; label: string }[];
  storedLabel: string;
  /** The piece chosen now (stored or in the room). */
  chosen?: string | null;
  onChoose(id: string): void;
  putAwayLabel: string;
  /** Given: the chosen piece may be put away. */
  onPutAway?: () => void;
  doneLabel: string;
  onDone(): void;
  leaving?: boolean;
}) {
  return (
    <section aria-hidden={leaving || undefined} aria-label={hint} className={`${leaving ? "koda-pop-out" : "koda-thought"} koda-glass absolute inset-x-3 z-20 mx-auto max-w-md rounded-[1.75rem] p-3`}
      style={{ bottom: "calc(0.75rem + env(safe-area-inset-bottom))" }}>
      <p role="status" className="px-1 text-center text-base font-black leading-snug text-ink">{hint}</p>
      {stored.length > 0 && (
        <div className="mt-2">
          <p className="px-1 text-xs font-bold text-slate-700">{storedLabel}</p>
          <div className="mt-1 flex gap-1.5 overflow-x-auto pb-0.5">
            {stored.map((item) => (
              <button key={item.id} type="button" aria-pressed={chosen === item.id} onClick={() => onChoose(item.id)}
                className={`min-h-11 shrink-0 rounded-full px-4 text-sm font-bold koda-press ${chosen === item.id ? "bg-violet-700 text-white shadow-md" : "koda-glass-chip text-slate-800"}`}>
                {item.label}
              </button>
            ))}
          </div>
        </div>
      )}
      <div className="mt-2.5 flex justify-center gap-2">
        {onPutAway && (
          <button type="button" onClick={onPutAway} className="koda-glass-chip min-h-11 rounded-full px-5 text-sm font-bold text-slate-800 koda-press">{putAwayLabel}</button>
        )}
        <button type="button" onClick={onDone} className="min-h-11 rounded-full bg-violet-700 px-6 text-sm font-bold text-white shadow-md koda-press">{doneLabel}</button>
      </div>
    </section>
  );
}
