import { wornItem } from "../shop";
import { currentAvatar } from "../useKodaAvatar";
import { WEARABLES } from "../wardrobe";
import type { CityAppearance } from "./types";

/** How this child looks to a buddy: their character and what it wears. */
export const myAppearance = (learner: string): CityAppearance => ({
  avatar: currentAvatar(),
  items: WEARABLES.flatMap((slot) => {
    const item = wornItem(learner, slot);
    return item ? [item.id] : [];
  }),
});
