import { useMemo } from "react";
import { KODA_PORTRAITS } from "../../assets/models/kodaAvatars";
import { useT } from "../../lib/i18n";
import { kodaAvatarId } from "../../lib/kodaAvatarIds";
import { listed, useShop } from "../../lib/shop";
import { STORE_DEFAULTS } from "../../lib/storeDesign";
import type { Poster } from "../city/wallPosters";
import type { Goods } from "./goodsPiece";
import { standsOf } from "./departments";

const DAY = 86_400_000;

/** For the mall's walls: its name, then a poster for each department, every day with another of its goods. */
export function useShopPosters(): Poster[] {
  const { t } = useT();
  const shop = useShop();
  return useMemo(() => {
    const today = Math.floor(Date.now() / DAY);
    const goods = standsOf(shop.store ?? STORE_DEFAULTS).flatMap(({ id, colour }): Poster[] => {
      const its = shop.items.filter((item) => item.kind === id && item.price > 0 && listed(item, shop.wardrobeCollections));
      const item = its[today % its.length];
      if (!item) return [];
      const name = t(`shop.kinds.${id}`);
      return [id === "companion" ? { name, colour, src: KODA_PORTRAITS[kodaAvatarId(item.value)] } : { name, colour, goods: { kind: id, value: item.value, style: item.style } satisfies Goods }];
    });
    return [{ name: t("world.city.mall"), colour: "#6d28d9", sign: true }, ...goods];
  }, [shop, t]);
}
