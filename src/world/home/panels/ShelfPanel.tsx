import { useT } from "../../../lib/i18n";
import { CoinLedger } from "../../../lib/coinLedger";
import { KINDS, useShopItems, useShopTick, wearItem, wornItem } from "../../../lib/shop";
import { isWearable } from "../../../lib/wardrobe";
import { useSession } from "../../../lib/sync";
import { useItemName } from "../../../components/shop/itemName";
import { ShopItemPicture } from "../../../components/shop/ShopPage";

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

  if (!things.length) return <p className="text-center text-sm text-ink">{t("world.home.shelf.empty")}</p>;
  return (
    <ul className="grid grid-cols-3 gap-2">
      {things.map((item) => {
        const slot = KINDS[item.kind].slot;
        const canHang = slot === "frame" || slot === "banner";
        const up = canHang && wornItem(learner, slot)?.id === item.id;
        return (
          <li key={item.id} className={`flex flex-col gap-1 rounded-2xl border-2 bg-surface p-1.5 ${up ? "border-violet-500" : "border-line"} ${item.kind === "banner" ? "col-span-full" : ""}`}>
            <ShopItemPicture item={item} avatarSeed={session?.avatarSeed} name={name(item)} />
            <span className="truncate px-0.5 text-xs font-semibold text-ink">{name(item)}</span>
            {canHang && (
              <button type="button" aria-pressed={up} onClick={() => wearItem(learner, slot, up ? null : item)}
                className={`min-h-11 rounded-xl text-xs font-bold ${up ? "bg-violet-700 text-white" : "bg-violet-50 text-violet-800"}`}>
                {up ? t("shop.takeOff") : t("shop.wear")}
              </button>
            )}
          </li>
        );
      })}
    </ul>
  );
}
