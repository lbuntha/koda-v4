import { useT } from "../../lib/i18n";
import { bonusFor, useRoomRewards } from "../../lib/roomRewards";
import { ShopAPI, buyItem } from "../../lib/shop";
import { playSound } from "../../utils/audio";
import type { ShopPiece } from "../panels/FurnitureShopPanel";
import { HOME_PIECE_BY_ID } from "./homeFurniture";
import { FURNITURE_SETS } from "./homeStyles";
import { PieceThumb } from "./PieceThumb";

/**
 * The furniture Shop at home, for the room and the house alike: every piece for
 * sale (`<itemId>|<pieceId>`) with its picture and price, and how to buy one.
 */
export function useFurnitureShop(learner: string) {
  const { t } = useT();
  const rewards = useRoomRewards(learner);
  /* A styled piece goes by its set's look: "Khmer bed", "Space toy box". */
  const pieceName = (id: string) => {
    const piece = t(HOME_PIECE_BY_ID.get(id)?.label ?? id);
    const style = id.split(":")[1];
    return style ? t(`shop.furniture.${style}`, { piece: piece.toLowerCase() }) : piece;
  };
  const pieces = (): ShopPiece[] => ShopAPI.current().items
    .filter((it) => it.kind === "furniture" && (!it.hidden || rewards.owned.has(it.id)) && HOME_PIECE_BY_ID.has(it.value))
    .map((it) => ({
      id: `${it.id}|${it.value}`,
      itemId: it.id,
      bonus: bonusFor(it.id),
      canSave: Boolean(rewards.available(it.id)),
      set: it.value.split(":")[1] ?? "",
      label: pieceName(it.value),
      picture: (size: number) => <PieceThumb id={it.value} size={size} />,
      price: it.price,
      owned: rewards.owned.has(it.id),
    }));
  /** Buy a piece: null when bought, else what to tell the child. */
  const buy = async (id: string): Promise<string | null> => {
    const item = ShopAPI.item(id.split("|")[0]);
    if (!item) return t("shop.refused.free");
    const refused = await buyItem(learner, item);
    if (refused) return t(`shop.refused.${refused}`);
    playSound("pop");
    return null;
  };
  return {
    on: ShopAPI.current().enabled,
    pieceName, pieces, buy,
    /** For the Shop's panel, the same everywhere. */
    panel: {
      goalId: rewards.goal?.id,
      onGoal: rewards.choose,
      sets: FURNITURE_SETS.map((set) => ({ id: set, label: t(`world.home.sets.${set}`) })),
      balance: rewards.balance,
    },
    goal: rewards.goal,
    balance: rewards.balance,
  };
}
