import { translate as t } from "../../../lib/i18n";
import type { CityCard } from "./cityCards";

/** SC12a · The labels a place card uses, in a given app language (the child's, or the Studio preview's). */
export const placeCardLabels = (lang?: string) => ({
  tryAgain: t("world.city.card.tryAgain", undefined, lang),
  right: t("world.city.card.right", undefined, lang),
  answerIs: (choice: string) => t("world.city.card.answerIs", { choice }, lang),
});

/** "Did you know?", "Question", "Try this". */
export const placeCardBadge = (card: Pick<CityCard, "kind">, lang?: string) => t(`world.city.card.badge.${card.kind}`, undefined, lang);
