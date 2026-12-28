/**
 * The frosted-glass look of the 3D world, in one place: every glass pop-up,
 * bubble and bar takes its buttons and tiles from here, so they all match.
 * Needs the `koda-glass`, `koda-glass-chip` and `koda-press` styles (index.css).
 */

/** The main choice: a violet pill with a soft shine and glow. */
export const GLASS_PRIMARY =
  "koda-press relative inline-flex min-h-11 items-center justify-center gap-2 overflow-hidden rounded-full bg-gradient-to-r from-violet-600 via-violet-700 to-indigo-600 px-5 text-sm font-bold text-white shadow-[0_6px_16px_rgba(109,40,217,0.35)] ring-1 ring-white/40 disabled:opacity-50";

/** Any other choice: a see-through pill. */
export const GLASS_SECONDARY =
  "koda-press koda-glass-chip inline-flex min-h-11 items-center justify-center gap-2 rounded-full px-5 text-sm font-bold text-slate-800 active:bg-white/80 disabled:opacity-50";

/** A choice that should not compete with the main one (Later, Choose another): text only. */
export const GLASS_QUIET =
  "koda-press inline-flex min-h-11 items-center justify-center gap-2 rounded-full px-3 text-sm font-bold text-slate-600 hover:bg-white/50 active:bg-white/70 disabled:opacity-50";

/** The round close (X) button at a pop-up's corner. */
export const GLASS_CLOSE = "koda-press grid size-9 shrink-0 place-items-center rounded-full text-slate-700 hover:bg-white/60";

/** A tile or row the child can pick (an outfit, a plan step); `on` = chosen / next. */
export const glassTile = (on = false) =>
  `koda-press rounded-[1.25rem] transition ${on ? "bg-gradient-to-r from-violet-200/90 via-violet-100/80 to-white/60 shadow-[0_6px_18px_rgba(124,58,237,0.25)] ring-2 ring-violet-400/80" : "koda-glass-chip active:bg-white/80"}`;

/** The frame a picture stands in beside the words of a bubble or a card. */
export const GLASS_PICTURE =
  "grid size-20 shrink-0 place-items-center rounded-[1.4rem] bg-gradient-to-br from-white/90 to-violet-100/70 shadow-[inset_0_1px_0_rgba(255,255,255,0.9),0_4px_14px_rgba(76,29,149,0.14)] ring-1 ring-white/80";

/** A quiet glass note (a status line, an empty shelf). */
export const GLASS_NOTE = "rounded-2xl bg-white/45 px-3 py-2.5 text-sm font-semibold text-slate-700";

/** The soft colour behind an icon. Never yellow: it is hard to read. */
export type GlassTint = "violet" | "sky" | "pink" | "emerald";
export const GLASS_TINT: Record<GlassTint, string> = {
  violet: "bg-violet-100 text-violet-700",
  sky: "bg-sky-100 text-sky-700",
  pink: "bg-pink-100 text-pink-700",
  emerald: "bg-emerald-100 text-emerald-700",
};

/** The one plain line that tells the child what a pop-up is for. */
export const GLASS_TEXT = "text-[15px] font-semibold leading-snug text-slate-800";

/** A filter pill (a kind, a set, a tab); `on` = the one shown. */
export const glassChip = (on = false) =>
  `koda-press inline-flex min-h-10 shrink-0 items-center gap-1.5 rounded-full px-3.5 text-[13px] font-bold transition ${on ? "bg-violet-600 text-white shadow-[0_4px_12px_rgba(109,40,217,0.3)]" : "koda-glass-chip text-slate-900 active:bg-white/80"}`;

// Reserve the world header above a bubble anchored to Koda's head.
export function bubbleRoom(bottom: string) {
  return `calc(100% - (${bottom}) - 4rem - env(safe-area-inset-top))`;
}
