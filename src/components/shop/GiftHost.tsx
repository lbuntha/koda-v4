import { artAvatarSeed } from "../../lib/avatar";
import { useT } from "../../lib/i18n";
import { artName, useShop, useShopItems } from "../../lib/shop";
import { GiftInbox, useNextGift } from "../../lib/shopShares";
import { useSession } from "../../lib/sync";
import { SvgAsset } from "../../assets/svg";
import { UIAvatar, UIGiftReveal } from "../ui";

/**
 * Shows a finished collection's gift box once, whenever the server has paid
 * one (a buy that finished the set, or a claim when the Shop opened). Mounted
 * once beside the level-up moment; light, so the Shop page stays lazy.
 */
export function GiftHost() {
  const { language } = useT();
  const learner = useSession()?.learnerId ?? null;
  const gift = useNextGift(learner);
  const shop = useShop();
  const items = useShopItems();
  if (!learner || !gift) return null;

  const col = shop.collections.find((c) => c.id === gift.collection);
  const title = col ? (language === "km" ? col.names?.km || col.names?.en : col.names?.en || col.names?.km) || artName(col.category) : "";
  const set = items.filter((it) => it.collection === gift.collection);
  const pictures = set
    .slice(0, 12)
    .map((it) =>
      it.kind === "avatar" ? (
        <UIAvatar key={it.id} name="" seed={artAvatarSeed(it.value)} size="fill" decorative />
      ) : (
        <SvgAsset key={it.id} id={it.value} size="100%" cover untitled />
      ),
    );
  return <UIGiftReveal isOpen coins={gift.coins} title={title} pictures={pictures} total={set.length} onDone={() => GiftInbox.seen(learner, gift.collection)} />;
}
