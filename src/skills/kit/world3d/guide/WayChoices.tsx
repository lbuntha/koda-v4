import type { ReactNode } from "react";
import { ArrowUp, Compass } from "lucide-react";
import type { WayOffer } from "./useWayOffer";
import { formatNumber, useT } from "../../../../lib/i18n";

export interface WayChoice<I extends string = string> {
  id: I;
  label: string;
  picture: ReactNode;
  /** Which way it lies, from `wayArrow`. */
  arrow: number;
}

/** A picture that stays inside its box, whatever its own size. */
const PICTURE = "flex items-center justify-center overflow-hidden [&>img]:h-full [&>img]:max-w-full [&>img]:object-contain [&>svg]:h-4/5 [&>svg]:w-auto [&>svg]:max-w-full";

/** What to offer: today's lesson, when it lies somewhere else, and a few more places. */
export interface WayPlaces<I extends string = string> {
  first?: WayChoice<I> & { note: string; done: number; total: number };
  choices: readonly WayChoice<I>[];
}

/** The offer as it stands now: the pictures, the small button that brings them back, or nothing. */
export function WayOfferView<I extends string>({ offer, title, onPick }: { offer: WayOffer<WayPlaces<I>>; title: string; onPick(id: I): void }) {
  if (offer.shown) return <WayChoices title={title} {...offer.shown} onPick={onPick} />;
  if (!offer.small) return null;
  return (
    <button type="button" data-world-hud aria-label={title} onClick={offer.open}
      className="koda-way-small koda-item-in koda-press koda-glass absolute z-20 grid size-14 place-items-center rounded-full text-violet-700">
      <Compass aria-hidden className="size-7" />
    </button>
  );
}

/**
 * "Where shall we go?" in pictures: a few places with an arrow to where each
 * one really is. `first` is today's lesson: bigger, glowing, with a dot for
 * every step of the day. One tap and Koda goes; no reading needed.
 */
function WayChoices<I extends string>({ title, first, choices, onPick }: WayPlaces<I> & { title: string; onPick(id: I): void }) {
  const { language } = useT();
  const arrow = (c: WayChoice<I>, big = false) => <ArrowUp aria-hidden strokeWidth={3.5} className={`shrink-0 text-violet-700 ${big ? "size-9" : "size-6"}`} style={{ rotate: `${c.arrow}deg` }} />;
  return (
    <div className="koda-way-choices pointer-events-none absolute z-20 flex flex-col items-center gap-2">
      <h2 className="koda-glass rounded-full px-4 py-1.5 text-center text-base font-black text-ink sm:text-lg">{title}</h2>
      <div data-world-hud role="group" aria-label={title} className="pointer-events-auto grid w-full items-end gap-2 [grid-auto-columns:minmax(0,1fr)] [grid-auto-flow:column]" style={first ? { gridTemplateColumns: "minmax(0,1.7fr)" } : undefined}>
        {first && (
          <button type="button" data-first onClick={() => onPick(first.id)}
            className="koda-item-in koda-press rounded-3xl bg-white p-2 text-ink shadow-[0_0_22px_4px_rgba(139,92,246,0.55)] ring-4 ring-violet-600">
            <span className="flex flex-wrap items-center justify-center gap-x-2 gap-y-1 text-xs font-black text-violet-700">
              {first.note}
              <span role="img" aria-label={`${formatNumber(first.done, language)}/${formatNumber(first.total, language)}`} className="flex flex-wrap justify-center gap-0.5">
                {Array.from({ length: first.total }, (_, i) => <i key={i} className={`size-2 rounded-full border-2 border-violet-600 ${i < first.done ? "bg-violet-600" : ""}`} />)}
              </span>
            </span>
            <span className="flex items-center justify-center gap-1">
              {arrow(first, true)}
              <span aria-hidden className={`${PICTURE} h-16 min-w-0 flex-1 sm:h-20`}>{first.picture}</span>
            </span>
            <span className="block text-center text-base font-black leading-tight sm:text-lg">{first.label}</span>
          </button>
        )}
        {choices.map((c, i) => (
          <button key={c.id} type="button" onClick={() => onPick(c.id)} style={{ "--i": i + 1 } as React.CSSProperties}
            className="koda-item-in koda-press koda-glass flex min-w-0 flex-col items-center gap-0.5 rounded-3xl px-1 py-2 text-ink">
            {arrow(c)}
            <span aria-hidden className={`${PICTURE} h-11 w-full sm:h-14`}>{c.picture}</span>
            <span className="text-center text-[13px] font-black leading-tight sm:text-sm">{c.label}</span>
          </button>
        ))}
      </div>
    </div>
  );
}
