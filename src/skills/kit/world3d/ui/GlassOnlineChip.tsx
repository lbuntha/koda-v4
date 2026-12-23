/** "3 online" with a green dot: who else is here. A tap lists them. `live` false = not connected (no dot). */
export function GlassOnlineChip({ text, label, live = true, expanded, onClick, testId }: {
  text: string;
  /** The full words for a screen reader, when `text` is short. */
  label?: string;
  live?: boolean;
  expanded?: boolean;
  onClick(): void;
  testId?: string;
}) {
  return (
    <button type="button" data-testid={testId} aria-label={label} aria-expanded={expanded} onClick={onClick}
      className="koda-glass koda-press inline-flex min-h-10 items-center gap-1.5 rounded-full px-3 py-1 text-left text-[13px] font-bold text-slate-900">
      <span aria-hidden className={`size-2.5 shrink-0 rounded-full ring-2 ring-white ${live ? "bg-emerald-500" : "bg-slate-400"}`} />
      {text}
    </button>
  );
}
