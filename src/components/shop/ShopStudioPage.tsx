import { Images, Layers, ShoppingBag, Store } from "lucide-react";

import { formatNumber, useT } from "../../lib/i18n";
import { collectionItems, isSingleItem, useShop } from "../../lib/shop";
import { useArtLibrary } from "../../assets/svg";
import { themeSystem } from "../../lib/themeSystem";
import { UISectionHeader, UIStatGrid, UIStatTile } from "../ui";
import { ShopAdminPanel } from "../account/ShopAdminPanel";

/**
 * Shop Studio: the owner's own page for the coin shop.
 *
 * Its own menu row (not an Admin tab) because it grows with the owner's art:
 * collections of hundreds of pictures, single items, and later parent rewards.
 * Four numbers on top say what is on sale; the work happens below, one job per
 * page (list, new collection, one collection, new item).
 */
export function ShopStudioPage() {
  const { t } = useT();
  const s = (key: string, vars?: Record<string, string | number>) => t(`shopStudio.${key}`, vars);
  const shop = useShop();
  const library = useArtLibrary();
  const onSale = shop.collections.filter((c) => !c.hidden);
  const pictures = onSale.reduce((n, c) => n + collectionItems(c, library).filter((it) => !it.hidden).length, 0);
  const items = shop.items.filter((it) => isSingleItem(it) && !it.hidden).length;

  return (
    <div className={`${themeSystem.spacing.section} mx-auto w-full max-w-5xl px-3 pb-24 sm:px-6`} data-testid="shop-studio">
      <UISectionHeader icon={<Store />} title={s("title")} subtitle={s("subtitle")} />
      <UIStatGrid>
        <UIStatTile icon={<Store />} value={shop.enabled ? s("open") : s("closed")} label={s("shop")} tone={shop.enabled ? "success" : "danger"} />
        <UIStatTile icon={<Layers />} value={formatNumber(onSale.length)} label={s("collectionsOnSale")} />
        <UIStatTile icon={<Images />} value={formatNumber(pictures)} label={s("picturesOnSale")} tone="success" />
        <UIStatTile icon={<ShoppingBag />} value={formatNumber(items)} label={s("itemsOnSale")} />
      </UIStatGrid>
      <ShopAdminPanel />
    </div>
  );
}
