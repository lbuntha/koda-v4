import type { Unit } from "../../../kit/board";
import { DATA } from "./chance";
import { FRACTIONS } from "./fractions";
import { MEASURES } from "./measures";
import { NUMBERS } from "./numbers";
import { RIEL } from "./riel";
import { SHAPES } from "./shapes";
import { STORIES } from "./stories";
import { SUMS } from "./sums";
import { TIMES } from "./times";

/** The lesson each unit's challenge draws on: its hint and its praise are used. */
const CHALLENGES: Readonly<Record<string, string>> = { m01: "03", m02: "04", m03: "03", m04: "03", m05: "03", m06: "03", m07: "04", m08: "01", m10: "04", m11: "03", m12: "04", m13: "04", m14: "04", m15: "04", m16: "05", m17: "03", m18: "04", m19: "01", m20: "02", m21: "03", m22: "01" };
export const lessonOf = (mode: string): string => (mode.endsWith("challenge") ? `${mode.slice(0, 3)}-${CHALLENGES[mode.slice(0, 3)]}` : mode);

/** Every kind of question on the work board, by the lesson that teaches it. Dividing (M09) has a board of its own. */
export const BOARD_MAKERS: Unit = { ...NUMBERS, ...SUMS, ...RIEL, ...TIMES, ...STORIES, ...FRACTIONS, ...MEASURES, ...SHAPES, ...DATA };
