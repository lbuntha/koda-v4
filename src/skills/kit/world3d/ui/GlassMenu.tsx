import React, { useEffect, useState, type ReactNode } from "react";
import { MoreHorizontal, X } from "lucide-react";
import { MusicButton } from "./MusicButton";
import { usePresence } from "./usePresence";
import { GLASS_CLOSE, GLASS_TINT, type GlassTint } from "./glass";

export type { GlassTint };

const corner = { bottom: "calc(0.75rem + env(safe-area-inset-bottom))" };

/** A big round button in the scene's bottom-right corner (shows a close cross while its menu is open). `glass`: see-through instead of violet. */
export function FloatingButton({ label, icon, open, onClick, glass = false }: { glass?: boolean; label: string; icon: ReactNode; open: boolean; onClick(): void }) {
  return (
    <button type="button" aria-expanded={open} aria-label={label} onClick={onClick}
      className={`grid size-14 place-items-center rounded-full koda-press ${glass ? "koda-glass text-violet-700" : "bg-gradient-to-br from-violet-600 via-violet-700 to-indigo-600 text-white shadow-[0_8px_20px_rgba(109,40,217,0.4)] ring-4 ring-white/60"}`}>
      {open ? <X className="size-6" aria-hidden /> : icon}
    </button>
  );
}

/** One thing the menu offers. Only `id` and `label` are needed; the rest is how it looks. */
export interface GlassMenuItem<I extends string> {
  id: I;
  label: string;
  icon?: ReactNode;
  tint?: GlassTint;
  /** A second, smaller line: "1 of 8 done", "Spend your coins". */
  sub?: string;
  /** A small rose dot: something new is waiting here. */
  dot?: boolean;
  /** 0–1, drawn as a bar (the `lead` look). */
  progress?: number;
  /** Pictures shown before the label (the `row` look): a peek at what is inside. */
  peek?: ReactNode;
}

/**
 * How a section is drawn:
 * - `lead`: one big violet card, the main thing to do (Today's plan).
 * - `tiles`: picture tiles, three across.
 * - `row`: a wide row with a peek and an arrow, opening something bigger.
 * - `buttons`: two or three wide glass buttons side by side.
 * - `chips`: small pills; with `show`, the first few and a "+n" chip for the rest.
 * - `list`: plain rows (the default).
 */
export type GlassMenuLook = "lead" | "tiles" | "row" | "buttons" | "chips" | "list";

/** One group of a menu, with an optional small heading. */
export interface GlassMenuSection<I extends string> {
  title?: string;
  items: readonly GlassMenuItem<I>[];
  look?: GlassMenuLook;
  /** Chips: how many show before the "+n" chip. */
  show?: number;
}

/** Tiles go three across; a last row of one or two fills the width, so there is never a gap. */
const tileSpan = (i: number, n: number) => (i < n - (n % 3) ? "col-span-2" : n % 3 === 2 ? "col-span-3" : "col-span-6");

const HEADING = "px-1 text-xs font-black uppercase tracking-wide text-violet-900/70";

/**
 * A round button that opens the scene's menu. On a phone it slides up from the
 * bottom as a sheet; from a tablet up it is a glass side panel, so the scene
 * stays in view. Sections pick their own look (a big lead card, picture
 * tiles, chips…), so one menu holds a lot without becoming a long list.
 * Escape closes; with `shortcut`, that key opens and closes it too.
 */
export function GlassMenu<I extends string>({ label, title, icon, sections, onPick, closeLabel, moreLabel, shortcut }: {
  label: string;
  /** The heading inside the menu (defaults to `label`). */
  title?: string;
  icon: ReactNode;
  sections: readonly GlassMenuSection<I>[];
  onPick(id: I): void;
  closeLabel: string;
  /** Read out for a "+n" chip: "Show 3 more". Receives n. */
  moreLabel(n: number): string;
  shortcut?: string;
}) {
  const [open, setOpen] = useState(false);
  const [expanded, setExpanded] = useState<Record<number, boolean>>({});
  const menu = usePresence(open);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") return setOpen(false);
      const el = e.target as HTMLElement | null;
      const typing = el && (el.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName));
      if (shortcut && !typing && !e.metaKey && !e.ctrlKey && !e.altKey && e.key.toLowerCase() === shortcut) setOpen((o) => !o);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [shortcut]);
  useEffect(() => {
    if (!open) setExpanded({});
  }, [open]);
  const pick = (id: I) => {
    setOpen(false);
    onPick(id);
  };
  let n = 0;
  const stagger = () => ({ "--i": n++ }) as React.CSSProperties;
  const iconBox = (item: GlassMenuItem<I>, size = "size-11") =>
    item.icon ? <span className={`grid ${size} shrink-0 place-items-center rounded-2xl ${GLASS_TINT[item.tint ?? "violet"]}`}>{item.icon}</span> : null;
  const dot = <span aria-hidden className="inline-block size-2 shrink-0 rounded-full bg-rose-500" />;

  const section = (group: GlassMenuSection<I>, g: number) => {
    const look = group.look ?? "list";
    const items = look === "chips" && group.show && !expanded[g] && group.items.length > group.show + 1 ? group.items.slice(0, group.show) : group.items;
    const hidden = group.items.length - items.length;
    const cell = (item: GlassMenuItem<I>) => {
      switch (look) {
        case "lead":
          return (
            <button type="button" role="menuitem" onClick={() => pick(item.id)}
              className="koda-press flex w-full items-center gap-3 rounded-[1.4rem] bg-gradient-to-br from-violet-600 via-violet-700 to-indigo-600 p-4 text-left text-white shadow-[0_8px_20px_rgba(109,40,217,0.35)]">
              <span className="flex min-w-0 flex-1 flex-col gap-1.5">
                <span className="text-lg font-extrabold leading-tight">{item.label}</span>
                {item.sub && <span className="text-sm font-semibold text-violet-100">{item.sub}</span>}
                {item.progress !== undefined && (
                  <span className="block h-1.5 overflow-hidden rounded-full bg-white/25">
                    <span className="block h-full rounded-full bg-white" style={{ width: `${Math.round(Math.min(1, Math.max(0, item.progress)) * 100)}%` }} />
                  </span>
                )}
              </span>
              {item.icon && <span className="grid size-12 shrink-0 place-items-center rounded-full bg-white text-violet-700">{item.icon}</span>}
            </button>
          );
        case "tiles":
          return (
            <button type="button" role="menuitem" onClick={() => pick(item.id)}
              className="koda-press koda-glass-chip relative flex min-h-[5.5rem] w-full flex-col items-center justify-center gap-1.5 rounded-[1.25rem] px-1 py-2 text-center hover:bg-white/70 active:bg-white/80">
              {iconBox(item)}
              <span className="text-[13px] font-bold leading-tight text-slate-900">{item.label}</span>
              {item.dot && <span className="absolute right-2 top-2">{dot}</span>}
            </button>
          );
        case "row":
          return (
            <button type="button" role="menuitem" onClick={() => pick(item.id)}
              className="koda-press koda-glass-chip flex min-h-16 w-full items-center gap-3 rounded-[1.25rem] px-3 py-2 text-left hover:bg-white/70 active:bg-white/80">
              {item.peek ?? iconBox(item)}
              <span className="flex min-w-0 flex-1 flex-col">
                <span className="flex items-center gap-1.5 text-[15px] font-extrabold text-slate-900">{item.label}{item.dot && dot}</span>
                {item.sub && <span className="truncate text-xs font-semibold text-slate-600">{item.sub}</span>}
              </span>
              <span aria-hidden className="text-xl font-black text-violet-600">›</span>
            </button>
          );
        case "buttons":
          return (
            <button type="button" role="menuitem" onClick={() => pick(item.id)}
              className="koda-press koda-glass-chip flex min-h-[3.25rem] w-full items-center gap-2.5 rounded-2xl px-3 text-left hover:bg-white/70 active:bg-white/80">
              {item.icon && <span className="shrink-0 text-violet-700">{item.icon}</span>}
              <span className="flex min-w-0 flex-col">
                <span className="text-sm font-extrabold leading-tight text-violet-950">{item.label}</span>
                {item.sub && <span className="truncate text-[11px] font-semibold text-slate-600">{item.sub}</span>}
              </span>
            </button>
          );
        case "chips":
          return (
            <button type="button" role="menuitem" onClick={() => pick(item.id)}
              className="koda-press koda-glass-chip inline-flex min-h-10 items-center gap-1.5 rounded-full px-3.5 text-[13px] font-bold text-slate-900 hover:bg-white/70 active:bg-white/80">
              {item.icon && <span aria-hidden className="-ml-1.5 grid size-6 place-items-center">{item.icon}</span>}{item.label}{item.dot && dot}
            </button>
          );
        default:
          return (
            <button type="button" role="menuitem" onClick={() => pick(item.id)}
              className="koda-press flex min-h-11 w-full items-center gap-2 rounded-2xl px-3 text-left text-sm font-bold text-slate-900 hover:bg-white/60 active:bg-white/80">
              {item.label}{item.dot && dot}
            </button>
          );
      }
    };
    const list =
      look === "tiles" ? "grid grid-cols-6 gap-2" :
      look === "buttons" ? "grid grid-flow-col auto-cols-fr gap-2" :
      look === "chips" ? "flex flex-wrap gap-2" : "flex flex-col gap-1";
    return (
      <section key={g} className="flex flex-col gap-2.5">
        {group.title && <h3 className={HEADING}>{group.title}</h3>}
        <ul role="menu" aria-label={group.title ?? label} className={list}>
          {items.map((item, i) => (
            <li key={item.id} role="none" className={`koda-item-in ${look === "tiles" ? tileSpan(i, items.length) : ""}`} style={stagger()}>{cell(item)}</li>
          ))}
          {hidden > 0 && (
            <li role="none" className="koda-item-in" style={stagger()}>
              <button type="button" aria-label={moreLabel(hidden)} aria-expanded={false} onClick={() => setExpanded((e) => ({ ...e, [g]: true }))}
                className="koda-press koda-glass-chip inline-flex min-h-10 items-center gap-1 rounded-full px-3.5 text-[13px] font-bold text-violet-800 hover:bg-white/70">
                <MoreHorizontal className="size-4" aria-hidden />+{hidden}
              </button>
            </li>
          )}
        </ul>
      </section>
    );
  };

  return (
    <>
      {menu.mounted && (
        <>
          {/* On a phone the sheet covers the bottom: a tap above it closes it. */}
          <button type="button" tabIndex={-1} aria-label={closeLabel} onClick={() => setOpen(false)} className="absolute inset-0 z-30 cursor-default sm:hidden" />
          <div role="dialog" aria-label={title ?? label} aria-hidden={menu.leaving || undefined}
            className={`${menu.leaving ? "koda-pop-out" : "koda-sheet-in"} koda-glass-strong absolute inset-x-0 bottom-0 z-40 flex max-h-[88%] flex-col gap-4 overflow-y-auto overscroll-contain rounded-t-[1.75rem] px-4 pt-2.5 sm:inset-x-auto sm:bottom-4 sm:right-4 sm:top-[4.25rem] sm:max-h-none sm:w-[26rem] sm:rounded-[1.75rem] sm:p-5`}
            style={{ paddingBottom: "calc(1.25rem + env(safe-area-inset-bottom))" }}>
            <span aria-hidden className="mx-auto h-1.5 w-10 shrink-0 rounded-full bg-violet-900/15 sm:hidden" />
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-xl font-extrabold text-slate-900">{title ?? label}</h2>
              <button type="button" aria-label={closeLabel} onClick={() => setOpen(false)} className={`${GLASS_CLOSE} koda-glass-chip size-11`}>
                <X className="size-5" aria-hidden />
              </button>
            </div>
            {sections.filter((s) => s.items.length).map(section)}
          </div>
        </>
      )}
      <div className={`absolute right-3 z-20 ${open ? "invisible" : ""}`} style={corner}>
        <FloatingButton label={label} icon={icon} open={open} onClick={() => setOpen((o) => !o)} />
      </div>
    </>
  );
}

/** The music switch and + / − buttons in the bottom-left corner, for children who do not pinch. `above`: the part of the stage a card covers (0–1); they stand on top of it. */
export function ZoomButtons({ onZoom, inLabel, outLabel, above = 0, aside = false, children }: { children?: ReactNode; above?: number; /** Something else needs this corner on a phone just now. */ aside?: boolean; onZoom(factor: number): void; inLabel: string; outLabel: string }) {
  return (
    <div data-world-hud className={`absolute left-3 z-20 flex flex-col items-start gap-2 ${aside ? "max-sm:hidden" : ""}`} style={above ? { bottom: `calc(${above * 100}% + 0.5rem)` } : corner}>
      <MusicButton />
      {children}
      <button type="button" aria-label={inLabel} onClick={() => onZoom(1.4)} className="koda-glass grid size-11 place-items-center rounded-full text-xl font-black text-violet-800 koda-press">+</button>
      <button type="button" aria-label={outLabel} onClick={() => onZoom(1 / 1.4)} className="koda-glass grid size-11 place-items-center rounded-full text-xl font-black text-violet-800 koda-press">−</button>
    </div>
  );
}
