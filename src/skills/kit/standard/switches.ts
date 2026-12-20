import { SkillStoreAPI } from "../../../lib/skillStore";

/**
 * Standard switches the app honours outside a round, on every skill's behalf.
 *
 * Kept in the kit (not in the page that asks) so the skill contract can see the
 * switch is read, and so each one is answered in one place.
 */

/** Whether the skill page may offer "Find your start" for this skill. */
export const findYourStartOn = (skillId: string): boolean =>
  SkillStoreAPI.isFeatureEnabled(skillId, "find_your_start", true);
