import type { ReactNode } from "react";
import { useT } from "../../lib/i18n";
import { GLASS_NOTE, glassTile } from "../../skills/kit/world3d/ui/glass";
import { GlassButton } from "../../skills/kit/world3d/ui/GlassButton";

/**
 * The toy box: the furniture put away (and, with the Shop, bought and not yet
 * placed). Tap one and the room's Move furniture opens with it chosen, the
 * places it fits glowing. Any place with a box can use it: the place gives the
 * names and what a tap does.
 */
export function BoxPanel({ stored, onTake, shopLabel, onShop }: { stored: readonly { id: string; label: string; picture?: ReactNode }[]; onTake(id: string): void; shopLabel?: string; onShop?(): void }) {
  const { t } = useT();
  const shop = shopLabel && onShop ? <GlassButton wide onClick={onShop}>{shopLabel}</GlassButton> : null;
  if (!stored.length) return <div className="space-y-2"><p className={`${GLASS_NOTE} text-center`}>{t("world.home.box.empty")}</p>{shop}</div>;
  return (
    <div className="space-y-2">
      <p className="px-1 text-sm font-semibold text-slate-700">{t("world.home.box.hint")}</p>
      <ul className="grid grid-cols-2 gap-2">
        {stored.map((item) => (
          <li key={item.id}>
            <button type="button" onClick={() => onTake(item.id)} className={`${glassTile()} flex min-h-14 w-full flex-col items-center justify-center gap-1 px-3 py-2 text-sm font-bold text-slate-900`}>
              {item.picture ? <span className="grid h-16 w-16 place-items-center" aria-hidden="true">{item.picture}</span> : null}
              {item.label}
            </button>
          </li>
        ))}
      </ul>
      {shop}
    </div>
  );
}
