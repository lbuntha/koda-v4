/**
 * One switch with a few sides (the floors of a building): all in one track, so
 * it reads as "where am I", not as more buttons to choose from.
 */
export function GlassSwitch<I extends string | number>({ label, items, value, onPick }: {
  label: string;
  items: readonly { id: I; label: string }[];
  value: I;
  onPick(id: I): void;
}) {
  return (
    <div role="group" aria-label={label} className="flex min-w-0 flex-1 rounded-full bg-slate-900/10 p-0.5">
      {items.map((x) => (
        <button key={x.id} type="button" aria-pressed={value === x.id} onClick={() => value !== x.id && onPick(x.id)}
          className={`koda-press min-h-10 min-w-0 flex-1 rounded-full px-1 text-[13px] font-bold leading-tight transition ${value === x.id ? "bg-violet-600 text-white shadow-[0_3px_10px_rgba(109,40,217,0.3)]" : "text-slate-800 active:bg-white/50"}`}>
          {x.label}
        </button>
      ))}
    </div>
  );
}
