import { Check } from "lucide-react";

export interface Swatch<I extends string = string> { id: I; label: string; color: string }

/** Colour dots to choose from, big enough for a small finger. The chosen one is ringed and ticked. */
export function GlassSwatches<I extends string>({ label, colors, value, onPick }: {
  label: string;
  colors: readonly Swatch<I>[];
  value?: I | null;
  onPick(id: I): void;
}) {
  return (
    <div role="group" aria-label={label} className="flex flex-wrap justify-between gap-1.5 px-1">
      {colors.map((c) => (
        <button key={c.id} type="button" aria-label={c.label} title={c.label} aria-pressed={value === c.id} onClick={() => onPick(c.id)}
          className={`koda-press grid size-11 place-items-center rounded-full text-white shadow-[inset_0_2px_4px_rgba(255,255,255,0.45),0_3px_8px_rgba(30,20,80,0.2)] ring-offset-2 ${value === c.id ? "ring-[3px] ring-violet-600" : "ring-1 ring-white"}`}
          style={{ background: c.color }}>
          {value === c.id && <Check aria-hidden className="size-5" strokeWidth={3} />}
        </button>
      ))}
    </div>
  );
}
