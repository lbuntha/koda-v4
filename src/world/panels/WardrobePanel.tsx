import { Store } from "lucide-react";
import { useT } from "../../lib/i18n";
import { CoinLedger } from "../../lib/coinLedger";
import { KINDS, useShopItems, useShopTick, wearItem, wornItem, type ShopItem } from "../../lib/shop";
import { WEARABLES, isWearable } from "../../lib/wardrobe";
import { useItemName } from "../../components/shop/itemName";
import { WearableIcon } from "../../components/shop/OutfitPreview";
import { GlassButton } from "../../skills/kit/world3d/ui/GlassButton";
import { GLASS_NOTE, glassTile } from "../../skills/kit/world3d/ui/glass";

/** Put on or take off the clothes the child owns. Tapping a piece wears it on Koda in the room at once. */
export function WardrobePanel({ learner, onShop }: { learner: string; onShop(): void }) {
  const { t } = useT();
  useShopTick();
  const name = useItemName();
  const owned = CoinLedger.ownedIds(learner);
  const clothes = useShopItems().filter((item) => isWearable(item.kind) && owned.has(item.id));

  if (!clothes.length) {
    return (
      <div className="space-y-3 text-center">
        <p className={GLASS_NOTE}>{t("world.home.wardrobe.empty")}</p>
        <GlassButton primary icon={<Store />} onClick={onShop}>{t("world.home.goShop")}</GlassButton>
      </div>
    );
  }
  const toggle = (item: ShopItem, worn: boolean) => {
    const slot = KINDS[item.kind].slot;
    if (slot) wearItem(learner, slot, worn ? null : item);
  };
  return (
    <div className="space-y-3">
      {WEARABLES.map((slot) => {
        const items = clothes.filter((item) => item.kind === slot);
        if (!items.length) return null;
        const worn = wornItem(learner, slot);
        return (
          <section key={slot} className="space-y-1.5">
            <h3 className="px-1 text-sm font-bold text-slate-700">{t(`shop.kinds.${slot}`)}</h3>
            <ul className="grid grid-cols-4 gap-2">
              {items.map((item) => {
                const on = worn?.id === item.id;
                return (
                  <li key={item.id}>
                    <button type="button" aria-pressed={on} onClick={() => toggle(item, on)} title={on ? t("shop.takeOff") : t("shop.wear")}
                      className={`w-full p-1 ${glassTile(on)}`}>
                      <WearableIcon kind={slot} color={item.value} style={item.style} />
                      <span className="mt-1 block truncate text-xs font-semibold text-ink">{name(item)}</span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </section>
        );
      })}
    </div>
  );
}
