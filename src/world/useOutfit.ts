import { useWornItem } from "../lib/shop";
import { outfitFromItems, type Outfit } from "../lib/wardrobe";
import { AVATAR_CLOTHES } from "../skills/kit/world3d/avatar/clothes";

/** What Koda wears in Koda World: the child's clothes over the animal's own. */
export function useOutfit(learner: string | null, avatar: keyof typeof AVATAR_CLOTHES): Outfit {
  const base = AVATAR_CLOTHES[avatar];
  const worn = outfitFromItems([
    useWornItem(learner, "hat"), useWornItem(learner, "hair"), useWornItem(learner, "bag"), useWornItem(learner, "glasses"), useWornItem(learner, "top"),
    useWornItem(learner, "pants"), useWornItem(learner, "shoes"), useWornItem(learner, "pet"),
  ]);
  return { pants: base.suit, shoes: base.shoe, ...worn };
}
