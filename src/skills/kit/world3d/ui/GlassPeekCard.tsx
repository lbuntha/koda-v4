import type { ReactNode } from "react";
import { ChevronRight } from "lucide-react";

/** Cards in one row a child slides sideways; a few fill it. Each child is a GlassPeekCard. */
export const PEEK_ROW = "-mx-1 flex snap-x gap-2 overflow-x-auto px-1 pb-1 [scrollbar-width:none]";
export const PEEK_ITEM = "min-w-[10.5rem] flex-1 snap-start";

/** One part of a building as a card to tap: a peek at what is there, its own colour, its name, a small line and an arrow. */
export function GlassPeekCard({ colour, picture, name, note, onClick }: { colour: string; picture: ReactNode; name: string; note?: string; onClick(): void }) {
  return (
    <button type="button" onClick={onClick} className="koda-press flex h-full min-h-16 w-full items-center gap-2 rounded-2xl border-2 bg-white/90 p-1.5 text-left shadow-[0_4px_12px_rgba(30,27,75,0.18)] active:bg-white" style={{ borderColor: colour }}>
      <span aria-hidden className="flex shrink-0">{picture}</span>
      <span className="min-w-0 flex-1">
        <span className="line-clamp-2 break-words text-[13px] font-black leading-tight text-ink">{name}</span>
        <span className="mt-0.5 flex items-center justify-between text-xs font-bold text-slate-600">{note}<ChevronRight aria-hidden className="ml-auto size-4 shrink-0 text-violet-700" strokeWidth={3} /></span>
      </span>
    </button>
  );
}
