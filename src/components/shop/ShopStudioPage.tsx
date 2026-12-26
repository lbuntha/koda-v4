import { Shirt, ShoppingBag, Sofa, Store } from "lucide-react";

import { formatNumber, useT } from "../../lib/i18n";
import { isSingleItem, listed, onAStand, useShop, type ShopItem } from "../../lib/shop";
import { themeSystem } from "../../lib/themeSystem";
import { UISectionHeader, UIStatGrid, UIStatTile } from "../ui";
import { ShopAdminPanel } from "../account/ShopAdminPanel";

/**
 * Shop Studio: the owner's own page for the coin shop.
 *
 * Its own menu row (not an Admin tab) because it grows:
 * clothes, characters, furniture, the 3D shop and parent rewards. Four numbers on top say what is on sale; the work happens below, one job per
 * page (clothes, 3D shop, room, single items, settings).
 */
export function ShopStudioPage() {
  const { t } = useT();
  const s = (key: string, vars?: Record<string, string | number>) => t(`shopStudio.${key}`, vars);
  const shop = useShop();
  const onSale = (is: (item: ShopItem) => boolean) => formatNumber(shop.items.filter((it) => is(it) && listed(it, shop.wardrobeCollections)).length);

  return (
    <div className={`${themeSystem.spacing.section} mx-auto w-full max-w-5xl px-3 pb-24 sm:px-6`} data-testid="shop-studio">
      <UISectionHeader icon={<Store />} title={s("title")} subtitle={s("subtitle")} />
      <UIStatGrid>
        <UIStatTile icon={<Store />} value={shop.enabled ? s("open") : s("closed")} label={s("shop")} tone={shop.enabled ? "success" : "danger"} />
        <UIStatTile icon={<Shirt />} value={onSale((it) => onAStand(it.kind))} label={s("clothesOnSale")} tone="success" />
        <UIStatTile icon={<Sofa />} value={onSale((it) => it.kind === "furniture")} label={s("furnitureOnSale")} />
        <UIStatTile icon={<ShoppingBag />} value={onSale(isSingleItem)} label={s("itemsOnSale")} />
      </UIStatGrid>
      <ShopAdminPanel />
    </div>
  );
}
