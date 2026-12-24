/** A shop item's name for a child, in their language. Small on purpose: the coins screen loads it without the shop page. */
import { artName, ShopAPI, type ShopItem } from "../../lib/shop";
import { useT } from "../../lib/i18n";
import { bannerThemeImage } from "../learn/ChildHomeHero";

const SHIPPED_NAMES = new Set([
  "streak-freeze",
  "frame-violet",
  "frame-sky",
  "frame-rose",
  "frame-emerald",
  "frame-rainbow",
]);

export function useItemName(): (item: ShopItem) => string {
  const { t, language } = useT();
  return (item) => {
    const own = language === "km" ? item.names?.km || item.names?.en : item.names?.en || item.names?.km;
    if (own) return own;
    if (item.collection) {
      const col = ShopAPI.current().collections.find((c) => c.id === item.collection);
      return artName(item.value, col?.category);
    }
    if (item.kind === "house") return t(`world.house.room.${item.value}`);
    // Room furniture: the piece's name in its set's look ("Khmer bed").
    if (item.kind === "furniture") {
      const [shape, style] = item.value.split(":");
      const piece = t(`world.home.piece.${shape}`).toLowerCase();
      return style ? t(`shop.furniture.${style}`, { piece }) : piece;
    }
    // A shipped banner theme goes by the name Home already gives it.
    if (item.kind === "banner" && bannerThemeImage(item.value)) return t(`childLearning.banner.themes.${item.value}`);
    return SHIPPED_NAMES.has(item.id) ? t(`shop.items.${item.id}`) : item.id;
  };
}
