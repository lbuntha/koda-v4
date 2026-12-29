import type { Unit } from "../question";
import { DATA, REASONING } from "./data";
import { ADDING, EQUALITY, TAKING, TEENS_ADD, TEENS_TAKE } from "./facts";
import { MEASURING, MONEY, TIME } from "./measuring";
import { COMPARING, COUNTING, TWO_DIGIT } from "./numbers";
import { GEOMETRY, PATTERNS, SHARES } from "./shapes";
import { STORIES } from "./stories";

/** Every kind of question, by the lesson that teaches it. */
export const MAKERS: Unit = {
  ...COUNTING, ...COMPARING, ...ADDING, ...TAKING, ...TEENS_ADD, ...TEENS_TAKE, ...EQUALITY, ...STORIES, ...TWO_DIGIT,
  ...MEASURING, ...TIME, ...MONEY, ...GEOMETRY, ...SHARES, ...PATTERNS, ...DATA, ...REASONING,
};
