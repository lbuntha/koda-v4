import { useWornItem } from "../lib/shop";
import type { Outfit } from "../lib/wardrobe";
import { AVATAR_CLOTHES } from "../skills/kit/world3d/avatar/clothes";

/** What Koda wears in Koda World: the child's clothes over the animal's own. */
export function useOutfit(learner: string, avatar: keyof typeof AVATAR_CLOTHES): Outfit {
  const base = AVATAR_CLOTHES[avatar];
  return {
    hat: useWornItem(learner, "hat")?.value,
    glasses: useWornItem(learner, "glasses")?.value,
    top: useWornItem(learner, "top")?.value,
    pants: useWornItem(learner, "pants")?.value ?? base.suit,
    shoes: useWornItem(learner, "shoes")?.value ?? base.shoe,
  };
}
