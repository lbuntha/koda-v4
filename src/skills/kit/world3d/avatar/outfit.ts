import { outfitFromItems, WEARABLES, type Outfit } from "../../../../lib/wardrobe";
import { currentLearnerId } from "../../../../lib/learnerProgress";
import { wornItem } from "../../../../lib/shop";

/** Resolve once when entering a place. All five characters share the learner's wardrobe. */
export function currentOutfit(learner = currentLearnerId()): Outfit {
  return outfitFromItems(WEARABLES.map(slot => wornItem(learner, slot)));
}
