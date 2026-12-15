import { useT } from "../../lib/i18n";
import { GLASS_NOTE, glassTile } from "../../skills/kit/world3d/ui/glass";

/**
 * The toy box: the furniture put away (and, with the Shop, bought and not yet
 * placed). Tap one and the room's Move furniture opens with it chosen, the
 * places it fits glowing. Any place with a box can use it: the place gives the
 * names and what a tap does.
 */
export function BoxPanel({ stored, onTake }: { stored: readonly { id: string; label: string }[]; onTake(id: string): void }) {
  const { t } = useT();
  if (!stored.length) return <p className={`${GLASS_NOTE} text-center`}>{t("world.home.box.empty")}</p>;
  return (
    <div className="space-y-2">
      <p className="px-1 text-sm font-semibold text-slate-700">{t("world.home.box.hint")}</p>
      <ul className="grid grid-cols-2 gap-2">
        {stored.map((item) => (
          <li key={item.id}>
            <button type="button" onClick={() => onTake(item.id)} className={`${glassTile()} flex min-h-14 w-full items-center justify-center px-3 py-2 text-sm font-bold text-slate-900`}>
              {item.label}
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}
