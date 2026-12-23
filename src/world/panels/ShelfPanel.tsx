import { Sparkles } from "lucide-react";
import { GlassEmpty } from "../../skills/kit/world3d/ui/GlassEmpty";
import { useT } from "../../lib/i18n";
import { CoinLedger } from "../../lib/coinLedger";
import { KINDS, useShopItems, useShopTick, wearItem, wornItem } from "../../lib/shop";
import { isWearable } from "../../lib/wardrobe";
import { useSession } from "../../lib/sync";
import { useItemName } from "../../components/shop/itemName";
import { ShopItemPicture } from "../../components/shop/ShopPage";
import { GLASS_PRIMARY, GLASS_SECONDARY, glassTile } from "../../skills/kit/world3d/ui/glass";

/**
 * The collection shelf: every kept thing the child owns that is not clothing
 * (frames, banners, pictures). Frames and banners can be put up from here; the
 * rest (sharing, profile pictures) stays in the Shop's My things.
 */
export function ShelfPanel({ learner }: { learner: string }) {
  const { t } = useT();
  useShopTick();
  const session = useSession();
  const name = useItemName();
  const owned = CoinLedger.ownedIds(learner);
  const things = useShopItems().filter((item) => KINDS[item.kind].keep && !isWearable(item.kind) && owned.has(item.id));

  if (!things.length) return <GlassEmpty icon={<Sparkles />} tint="pink" text={t("world.home.shelf.empty")} />;
  return (
    <ul className="grid grid-cols-3 gap-2">
      {things.map((item) => {
        const slot = KINDS[item.kind].slot;
        const canHang = slot === "frame" || slot === "banner";
        const up = canHang && wornItem(learner, slot)?.id === item.id;
        return (
          <li key={item.id} className={`flex flex-col gap-1 p-1.5 ${glassTile(up)} ${item.kind === "banner" ? "col-span-full" : ""}`}>
            <ShopItemPicture item={item} avatarSeed={session?.avatarSeed} name={name(item)} />
            <span className="truncate px-0.5 text-xs font-semibold text-ink">{name(item)}</span>
            {canHang && (
              <button type="button" aria-pressed={up} onClick={() => wearItem(learner, slot, up ? null : item)}
                className={`${up ? GLASS_PRIMARY : GLASS_SECONDARY} !px-2 text-xs`}>
                {up ? t("shop.takeOff") : t("shop.wear")}
              </button>
            )}
          </li>
        );
      })}
    </ul>
  );
}
