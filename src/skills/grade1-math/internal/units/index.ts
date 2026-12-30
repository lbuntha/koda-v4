import type { Unit } from "../question";
import { DATA, REASONING } from "./data";
import { ADDING, EQUALITY, TAKING, TEENS_ADD, TEENS_TAKE } from "./facts";
import { MEASURING, MONEY, TIME } from "./measuring";
import { COMPARING, COUNTING, TWO_DIGIT } from "./numbers";
import { GEOMETRY, PATTERN_FIXES, PATTERNS, SHARES } from "./shapes";
import { STORIES } from "./stories";

/** Every kind of question, by the lesson that teaches it. */
export const MAKERS: Unit = {
  ...COUNTING, ...COMPARING, ...ADDING, ...TAKING, ...TEENS_ADD, ...TEENS_TAKE, ...EQUALITY, ...STORIES, ...TWO_DIGIT,
  ...MEASURING, ...TIME, ...MONEY, ...GEOMETRY, ...SHARES, ...PATTERNS, ...DATA, ...REASONING,
};

/** Koda's own work with a mistake in it. The third question of a lesson, once the child has seen it done right and made two. */
export const FIXES: Unit = { ...PATTERN_FIXES };
/** The lessons that end with one. A lesson whose kind is not here ends with a harder question of its own. */
export const ENDS_WITH: Record<string, keyof typeof FIXES> = { "repeating-part": "fix-pattern", "what-comes-next": "fix-pattern", "mend-pattern": "fix-pattern" };
