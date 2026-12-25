import type { Interest } from "../../../../lib/interests";
import { skillArtId } from "../../../../assets/svg/skillArt";
import { ts } from "../i18n";

const art = (name: string) => skillArtId("subtraction", name);

export interface Countable {
  id: string;
  /** Plural, in the language on screen. */
  readonly name: string;
  /** Singular, in the language on screen. */
  readonly one: string;
  interests: readonly Interest[];
  shape: "round" | "angular" | "tall" | "long" | "radial" | "peaked";
}

/** Names come from the catalog (`objects.*`), so each language writes its own. */
function countable(key: string, shape: Countable["shape"], ...interests: Interest[]): Countable {
  return {
    id: art(key),
    get name() {
      return ts(`objects.${key}.many`);
    },
    get one() {
      return ts(`objects.${key}.one`);
    },
    interests,
    shape,
  };
}

/** Equal-weight, distinct silhouettes so object choice never changes difficulty. */
export const COUNTABLES: Countable[] = [
  countable("cookie", "round", "food"),
  countable("gem", "angular", "shapes"),
  countable("kite", "tall", "drawing"),
  countable("fish", "long", "animals"),
  countable("flower", "radial", "nature"),
  countable("crown", "peaked", "shapes"),
];
