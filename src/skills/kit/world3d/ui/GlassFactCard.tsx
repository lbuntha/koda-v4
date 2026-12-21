import { bubbleRoom } from "./glass";
import type { ReactNode } from "react";
import { BubbleTrail } from "./GlassBubble";
import { GlassButton } from "./GlassButton";
import { GlassProgress } from "./GlassProgress";

/**
 * A fact Koda found, on frosted glass over Koda's head: a picture in a glass
 * frame, the fact in big words, the same fact in the other language, a small
 * badge ("New fact!") and how many of the set have been found. One button
 * closes it. Any place in the world can show one (a sign, a poster, a
 * collection); the page only brings the data. Needs the `koda-glass` styles.
 */
export function GlassFactCard({ picture, fact, other, otherLang, badge, found, onClose, closeLabel, leaving = false, bottom, top = "14%" }: {
  /** The fact's art (an SvgAsset), drawn in the frame. */
  picture: ReactNode;
  /** The fact, in the child's language. */
  fact: string;
  /** The same fact in the other language, quieter. */
  other?: string;
  otherLang?: string;
  /** A short highlight, such as "New fact!"; left out when the fact was seen before. */
  badge?: string;
  /** How many of the set the child has found. */
  found?: { done: number; total: number; label: string };
  onClose(): void;
  closeLabel: string;
  leaving?: boolean;
  /** How far up from the stage's bottom the trail ends (just over Koda's head). */
  bottom?: string;
  top?: string;
}) {
  const pop = leaving ? "koda-pop-out" : "koda-thought";
  return (
    <div aria-hidden={leaving || undefined} className="pointer-events-none koda-bubble-frame absolute inset-x-0 z-20 flex flex-col items-center px-6" style={bottom ? { bottom, maxHeight: bubbleRoom(bottom) } : { top, maxHeight: `calc(100% - ${top} - env(safe-area-inset-bottom))` }}>
      <section role="dialog" aria-label={fact} className={`${pop} koda-glass pointer-events-auto relative w-full max-w-xs rounded-[2rem] p-3`}>
        {badge && (
          <span className="mb-1 inline-block rounded-full bg-gradient-to-r from-violet-600 to-indigo-600 px-2.5 py-0.5 text-[11px] font-black uppercase tracking-wide text-white shadow-[0_4px_12px_rgba(109,40,217,0.35)] ring-1 ring-white/50">
            {badge}
          </span>
        )}
        <div className="flex items-center gap-3">
          <div className="grid size-20 shrink-0 place-items-center rounded-[1.4rem] bg-gradient-to-br from-white/90 to-violet-100/70 shadow-[inset_0_1px_0_rgba(255,255,255,0.9),0_4px_14px_rgba(76,29,149,0.14)] ring-1 ring-white/80">
            {picture}
          </div>
          <div className="min-w-0 flex-1 text-left">
            <h2 className="text-base font-black leading-snug text-ink">{fact}</h2>
            {other && (
              <p lang={otherLang} className="mt-0.5 text-sm font-semibold leading-snug text-slate-600">
                {other}
              </p>
            )}
          </div>
        </div>
        <div className="mt-3 flex items-center gap-2">
          <div className="min-w-0 flex-1">{found && <GlassProgress done={found.done} total={found.total} label={found.label} />}</div>
          <GlassButton primary onClick={onClose}>{closeLabel}</GlassButton>
        </div>
      </section>
      <BubbleTrail leaving={leaving} />
    </div>
  );
}
