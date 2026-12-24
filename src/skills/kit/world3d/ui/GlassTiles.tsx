import { useEffect, useRef, type ReactNode } from "react";
import { Check, Lock } from "lucide-react";
import { glassTile } from "./glass";

/** One picture tile. `state`: done (a tick) or locked (greyed with a lock, still tappable to learn why). */
export interface GlassTile<I extends string = string> {
  id: I;
  label: string;
  picture: ReactNode;
  /** A small second line: a price, "Yours". */
  note?: ReactNode;
  state?: "done" | "locked";
  /** A rose dot: something new to do here. */
  dot?: boolean;
}

/**
 * Picture tiles in one row a child slides sideways: rooms, house styles,
 * departments. `chosen` rings one and keeps it in view; leave it out when each
 * tile is an action. `fit`: five or fewer, all in view at once on any phone.
 */
export function GlassTiles<I extends string>({ label, tiles, chosen, onPick, disabled, fit = false }: {
  label: string;
  tiles: readonly GlassTile<I>[];
  chosen?: I | null;
  onPick(id: I): void;
  disabled?: boolean;
  fit?: boolean;
}) {
  const row = useRef<HTMLUListElement>(null);
  useEffect(() => {
    row.current?.querySelector('[aria-pressed="true"]')?.scrollIntoView?.({ block: "nearest", inline: "center" });
  }, [chosen]);
  return (
    <ul ref={row} aria-label={label} className={`-mx-1 flex snap-x ${fit ? "gap-1.5" : "gap-2"} overflow-x-auto px-1 py-1 [scrollbar-width:none]`}>
      {tiles.map((x) => (
        <li key={x.id} className={`flex-1 snap-start ${fit ? "min-w-0 basis-0" : "min-w-[4.75rem]"}`}>
          <button type="button" disabled={disabled} aria-pressed={chosen === undefined ? undefined : chosen === x.id} onClick={() => onPick(x.id)}
            className={`${glassTile(chosen === x.id)} relative flex h-full w-full flex-col items-center justify-center px-1 ${fit ? "min-h-16 gap-0.5 py-1.5 sm:min-h-20 sm:gap-1 sm:py-2" : "min-h-20 gap-1 py-2"}`}>
            <span aria-hidden className={`grid place-items-center ${fit ? "size-7 sm:size-10 [&>svg]:size-6 sm:[&>svg]:size-8" : "size-10 [&>svg]:size-8"} ${x.state === "locked" ? "opacity-45 grayscale" : ""}`}>{x.picture}</span>
            <span className={`text-center font-bold leading-tight text-ink ${fit ? "text-[11px] sm:text-xs" : "text-[13px]"}`}>{x.label}</span>
            {x.note && <span className="flex items-center gap-1 text-xs font-black tabular-nums text-slate-700">{x.note}</span>}
            {x.state && (
              <span aria-hidden className={`absolute right-1.5 top-1.5 grid size-5 place-items-center rounded-full text-white ${x.state === "done" ? "bg-emerald-600" : "bg-slate-500"}`}>
                {x.state === "done" ? <Check className="size-3.5" strokeWidth={3} /> : <Lock className="size-3" strokeWidth={3} />}
              </span>
            )}
            {x.dot && <span aria-hidden className="absolute right-2 top-2 size-2.5 rounded-full bg-rose-500" />}
          </button>
        </li>
      ))}
    </ul>
  );
}
