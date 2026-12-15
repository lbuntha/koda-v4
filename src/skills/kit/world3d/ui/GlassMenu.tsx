import React, { useEffect, useState, type ReactNode } from "react";
import { X } from "lucide-react";
import { usePresence } from "./usePresence";

const corner = { bottom: "calc(0.75rem + env(safe-area-inset-bottom))" };

/** A big round button in the scene's bottom-right corner (shows a close cross while its menu is open). */
export function FloatingButton({ label, icon, open, onClick }: { label: string; icon: ReactNode; open: boolean; onClick(): void }) {
  return (
    <button type="button" aria-expanded={open} aria-label={label} onClick={onClick}
      className="grid size-14 place-items-center rounded-full bg-gradient-to-br from-violet-600 via-violet-700 to-indigo-600 text-white shadow-[0_8px_20px_rgba(109,40,217,0.4)] ring-4 ring-white/60 koda-press">
      {open ? <X className="size-6" aria-hidden /> : icon}
    </button>
  );
}

/** One group of a menu, with an optional small heading. */
export interface GlassMenuSection<I extends string> {
  title?: string;
  items: readonly { id: I; label: string }[];
}

/**
 * A round button that opens a small frosted-glass menu above it, so the scene
 * keeps the whole screen. Items arrive one after another and the menu glides
 * away when closed. Escape closes. Sections (each with a small heading) for a
 * longer menu, which scrolls rather than leave the screen.
 */
export function GlassMenu<I extends string>({ label, icon, items = [], sections, onPick }: {
  label: string;
  icon: ReactNode;
  items?: readonly { id: I; label: string }[];
  sections?: readonly GlassMenuSection<I>[];
  onPick(id: I): void;
}) {
  const [open, setOpen] = useState(false);
  const menu = usePresence(open);
  useEffect(() => {
    if (!open) return;
    const close = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    window.addEventListener("keydown", close);
    return () => window.removeEventListener("keydown", close);
  }, [open]);
  const groups = sections ?? [{ items }];
  let n = 0;
  return (
    <div className="absolute right-3 z-20" style={corner}>
      {menu.mounted && (
        <div aria-hidden={menu.leaving || undefined} className={`${menu.leaving ? "koda-pop-out" : "koda-thought"} koda-glass absolute bottom-16 right-0 w-52 origin-bottom-right overflow-y-auto overscroll-contain rounded-3xl p-1.5`}
          style={{ maxHeight: "calc(100dvh - 9rem - env(safe-area-inset-top) - env(safe-area-inset-bottom))" }}>
          {groups.map((group, g) => (
            <ul key={g} role="menu" aria-label={group.title ?? label} className={g ? "mt-1 border-t border-white/50 pt-1" : undefined}>
              {group.title && (
                <li role="none" className="px-3 pb-0.5 pt-1.5 text-[11px] font-black uppercase tracking-wide text-violet-900/60">{group.title}</li>
              )}
              {group.items.map((item) => (
                <li key={item.id} role="none" className="koda-item-in" style={{ "--i": n++ } as React.CSSProperties}>
                  <button type="button" role="menuitem" onClick={() => { setOpen(false); onPick(item.id); }}
                    className="koda-press flex min-h-11 w-full items-center rounded-2xl px-3 text-left text-sm font-bold text-slate-900 hover:bg-white/60 active:bg-white/80">
                    {item.label}
                  </button>
                </li>
              ))}
            </ul>
          ))}
        </div>
      )}
      <FloatingButton label={label} icon={icon} open={open} onClick={() => setOpen((o) => !o)} />
    </div>
  );
}

/** + / − buttons in the bottom-left corner, for children who do not pinch. */
export function ZoomButtons({ onZoom, inLabel, outLabel, children }: { children?: ReactNode; onZoom(factor: number): void; inLabel: string; outLabel: string }) {
  return (
    <div className="absolute left-3 z-20 flex flex-col items-start gap-2" style={corner}>
      {children}
      <button type="button" aria-label={inLabel} onClick={() => onZoom(1.4)} className="koda-glass grid size-11 place-items-center rounded-full text-xl font-black text-violet-800 koda-press">+</button>
      <button type="button" aria-label={outLabel} onClick={() => onZoom(1 / 1.4)} className="koda-glass grid size-11 place-items-center rounded-full text-xl font-black text-violet-800 koda-press">−</button>
    </div>
  );
}
