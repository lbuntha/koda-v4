import { useState, type ReactNode } from "react";
import { MoreHorizontal } from "lucide-react";
import { glassChip } from "./glass";

/**
 * Small glass pills for things a child needs less often (the app's other
 * places), under the main choices of a card. `show`: the first few, and a "+n"
 * pill that opens the rest in place, as the room's menu does.
 */
export function GlassChips<I extends string>({ title, items, show = items.length, moreLabel, onPick }: {
  title: string;
  items: readonly { id: I; label: string; icon?: ReactNode }[];
  show?: number;
  /** Read out for the "+n" pill: "Show 3 more". */
  moreLabel(n: number): string;
  onPick(id: I): void;
}) {
  const [all, setAll] = useState(false);
  const shown = all || items.length <= show + 1 ? items : items.slice(0, show);
  const hidden = items.length - shown.length;
  return (
    <div role="group" aria-label={title} className="flex flex-wrap items-center gap-1.5 px-0.5">
      <span aria-hidden className="mr-1 text-xs font-black uppercase tracking-wide text-violet-900/70">{title}</span>
      {shown.map((x) => <button key={x.id} type="button" onClick={() => onPick(x.id)} className={glassChip()}>{x.icon && <span aria-hidden className="-ml-1.5 grid size-6 place-items-center">{x.icon}</span>}{x.label}</button>)}
      {hidden > 0 && (
        <button type="button" aria-expanded={false} aria-label={moreLabel(hidden)} onClick={() => setAll(true)} className={`${glassChip()} !text-violet-800`}>
          <MoreHorizontal className="size-4" aria-hidden />+{hidden}
        </button>
      )}
    </div>
  );
}
