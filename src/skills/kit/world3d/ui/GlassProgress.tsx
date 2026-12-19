/**
 * How far along something is, on glass: a slim violet bar and a short label
 * ("1/7 done"). The label is what a screen reader hears; the bar is for the eye.
 */
export function GlassProgress({ done, total, label }: { done: number; total: number; label: string }) {
  const share = total > 0 ? Math.min(1, Math.max(0, done / total)) : 0;
  return (
    <div className="flex items-center gap-2.5 px-1">
      <div aria-hidden className="h-1.5 flex-1 overflow-hidden rounded-full bg-white/60">
        <div className="h-full rounded-full bg-gradient-to-r from-violet-500 to-indigo-500 transition-[width] duration-500"
          style={{ width: `${Math.round(share * 100)}%` }} />
      </div>
      <p className="shrink-0 text-xs font-bold text-slate-600">{label}</p>
    </div>
  );
}
